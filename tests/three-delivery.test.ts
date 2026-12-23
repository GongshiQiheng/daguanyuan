import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {Texture,TextureLoader} from 'three';
import {DRACOLoader,GLTFLoader,type GLTF} from 'three-stdlib';
import {useGLTF} from '@react-three/drei';
import {configureModelLoader} from '../src/loading/threeDelivery';

function model(path:string) {
  return new Uint8Array(readFileSync('public/models/'+path+'.glb')).buffer;
}

// Keep the library's real parse, pool, dispatch and release logic. The small
// worker stand-in supplies deterministic replies instead of using a browser.
class DecodeWorker extends EventTarget {
  static mode:'ok'|'error'|'crash'='ok';
  onmessage!:(event:{data:object})=>void;
  terminate=vi.fn();
  postMessage({type,id}:{type:string;id:number}){
    if(type!=='decode')return;
    const mode=DecodeWorker.mode;
    queueMicrotask(()=>{
      if(mode==='crash')this.dispatchEvent(new Event('error'));
      else if(mode==='error')this.onmessage({data:{id,type:'error',error:'bad mesh'}});
      else this.onmessage({data:{id,type,geometry:{attributes:[
        {name:'position',array:new Float32Array(9),itemSize:3},
      ]}}});
    });
  }
}
function setup(){
  const decoder=new DRACOLoader().setWorkerLimit(1);
  const loader=new GLTFLoader().setDRACOLoader(decoder);
  configureModelLoader(loader);
  const load=vi.fn(async(path:string)=>path.endsWith('.wasm')?new ArrayBuffer(8):'');
  Object.assign(decoder,{_loadLibrary:load});
  const internal=decoder as typeof decoder & {
    workerPool:DecodeWorker[];decoderPending:Promise<void>|null;workerSourceURL:string;
  };
  return {loader,load,internal};
}

beforeEach(()=>{
  DecodeWorker.mode='ok';
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('Worker',DecodeWorker);
});
afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('registers with the real memoized Drei loader before the first URL is requested',async()=>{
  const request=vi.fn();
  let result!:Promise<GLTF>;
  useGLTF.preload('memory://probe',false,true,loader=>{
    vi.spyOn(loader,'load').mockImplementationOnce((_url,ok)=>{
      request();
      result=loader.parseAsync(JSON.stringify({asset:{version:'2.0'},scenes:[{}]}),'');
      void result.then(ok);
    });
  });
  useGLTF.clear('memory://probe');
  expect(request).toHaveBeenCalledOnce();
  const model=await result;
  expect(model.parser.plugins.GardenDelivery).toBeDefined();
});

it('rejects every parser on a failed cold decoder and shares a single successful retry',async()=>{
  const {loader,load,internal}=setup();
  const gate=model('playhouses/gate');
  load.mockRejectedValueOnce(new Error('offline'));
  const plain=JSON.stringify({asset:{version:'2.0'},scenes:[{}]});
  const first=await Promise.allSettled([loader.parseAsync(gate,''),loader.parseAsync(gate,''),loader.parseAsync(plain,'')]);
  expect(first.map(r=>r.status)).toEqual(['rejected','rejected','fulfilled']);
  expect(load).toHaveBeenCalledTimes(2);
  expect(internal.decoderPending).toBeNull();
  const [a,b]=await Promise.all([loader.parseAsync(gate,''),loader.parseAsync(gate,'')]);
  expect(a.scene.children.length).toBeGreaterThan(0);
  expect(b.scene.children.length).toEqual(a.scene.children.length);
  expect(load).toHaveBeenCalledTimes(4);
  internal.dispose();URL.revokeObjectURL(internal.workerSourceURL);
});

it('rejects bad tasks without retiring a healthy pool, and replaces a crashed worker',async()=>{
  const {loader,load,internal}=setup();
  const gate=model('playhouses/gate');
  DecodeWorker.mode='error';
  await expect(loader.parseAsync(gate,'')).rejects.toThrow('bad mesh');
  const healthy=internal.workerPool[0];
  DecodeWorker.mode='ok';
  await loader.parseAsync(gate,'');
  expect(internal.workerPool[0]).toBe(healthy);
  DecodeWorker.mode='crash';
  await expect(loader.parseAsync(gate,'')).rejects.toThrow('工作线程');
  expect(healthy.terminate).toHaveBeenCalledOnce();
  expect(internal.workerPool).toHaveLength(0);
  DecodeWorker.mode='ok';
  await loader.parseAsync(gate,'');
  expect(internal.workerPool[0]).not.toBe(healthy);
  expect(load).toHaveBeenCalledTimes(2);
  internal.dispose();URL.revokeObjectURL(internal.workerSourceURL);
});

it('rejects an incomplete actor and successfully retries the same required external cloth map',async()=>{
  const {loader}=setup();
  const actor=model('characters-stream/baoyu-low');
  const length=new DataView(actor).getUint32(12,true);
  const {images,textures}=JSON.parse(new TextDecoder().decode(new Uint8Array(actor,20,length)));
  const input=JSON.stringify({asset:{version:'2.0'},scenes:[{}],images,textures});
  loader.register(parser=>({name:'UseMaps',beforeRoot:async()=>{await parser.getDependencies('texture');}}));
  vi.spyOn(console,'error').mockImplementation(()=>{});
  let online=false;
  vi.spyOn(TextureLoader.prototype,'load').mockImplementation((_url,done,_progress,fail)=>{
    const texture=new Texture();
    if(!online)fail?.(new Error('offline'));else done?.(texture);
    return texture;
  });
  await expect(loader.parseAsync(input,'')).rejects.toThrow('人物贴图未载入');
  online=true;
  const retried=await loader.parseAsync(input,'');
  const maps=await retried.parser.getDependencies('texture');
  expect(maps.length).toBeGreaterThan(0);
  expect(maps.every(texture=>texture?.isTexture)).toBe(true);
});
