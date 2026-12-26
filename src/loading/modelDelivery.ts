import {useGLTF} from '@react-three/drei';
import type {DRACOLoader, GLTFLoader, GLTFParser} from 'three-stdlib';
import {DefaultLoadingManager,type BufferGeometry} from 'three';
import {versionAsset} from './assetDelivery';
import {courtImages,courtLoads} from './courtImages';
import {setCourtImageMode} from './courtTextures';

// three-stdlib 2.36.1 passes a sixth failure callback from GLTFLoader, but
// its bundled Draco adapter ignores it. Keep the native worker pool, task
// cache, attribute conversion and file loader. Only adapt this Drei instance.
type DecoderWorker = Worker & {_taskLoad:number;_callbacks:Record<number,{reject:(reason:Error)=>void}>};
type Decoder = DRACOLoader & {
  decoderPending:Promise<void>|null;
  _initDecoder:()=>Promise<void>;
  workerLimit:number;
  workerPool:DecoderWorker[];
  _getWorker:(id:number,cost:number)=>Promise<DecoderWorker>;
  _releaseTask:(worker:DecoderWorker,id:number)=>void;
  decodeGeometry:(data:ArrayBuffer,task:object)=>Promise<BufferGeometry>;
  decodeDracoFile:(data:ArrayBuffer,done:(g:BufferGeometry)=>void,ids:object,types:object,
    colorSpace:string,fail:(error:Error)=>void)=>void;
};
const adapted = new WeakSet<DRACOLoader>();
function recoverDecoder(source:DRACOLoader){
  if(adapted.has(source))return;
  adapted.add(source);
  const decoder=source as Decoder;
  // Each decoder worker owns a private WASM heap. Keep the library's
  // parallelism on desktop and honour any smaller limit the caller set.
  const memory=(globalThis.navigator as Navigator&{deviceMemory?:number})?.deviceMemory;
  if(memory&&memory<=4&&decoder.workerLimit>2)decoder.setWorkerLimit(2);
  const init=decoder._initDecoder.bind(decoder);
  decoder._initDecoder=()=>{
    if(decoder.decoderPending)return decoder.decoderPending;
    const pending=init();
    // preload() ignores the promise. Observe its failure without replacing
    // the rejection needed by every decode waiting on this generation.
    void pending.catch(()=>{
      if(decoder.decoderPending===pending)decoder.decoderPending=null;
    });
    return pending;
  };
  const acquire=decoder._getWorker.bind(decoder);
  const watched=new WeakSet<DecoderWorker>();
  const release=decoder._releaseTask.bind(decoder);
  let idle:ReturnType<typeof setTimeout>|undefined;
  function quiet(){
    return decoder.workerPool.length>0&&decoder.workerPool.every(w=>
      w._taskLoad===0&&!Object.keys(w._callbacks).length);
  }
  decoder._releaseTask=(worker,id)=>{
    release(worker,id);
    if(idle!==undefined||!quiet())return;
    // Reading or performing for a long time may need no more meshes.
    // Drop the heaps only after the last task. The loaded decoder and
    // worker source stay valid so the next view needs no new download.
    idle=setTimeout(()=>{
      idle=undefined;
      if(quiet())for(const w of decoder.workerPool.splice(0))w.terminate();
    },90000);
  };
  decoder._getWorker=async(id,cost)=>{
    if(idle!==undefined){clearTimeout(idle);idle=undefined;}
    const worker=await acquire(id,cost);
    if(!watched.has(worker)){
      watched.add(worker);
      const retire=(event:Event)=>{
        event.preventDefault();
        const index=decoder.workerPool.indexOf(worker);
        if(index<0)return;
        decoder.workerPool.splice(index,1);
        worker.terminate();
        for(const task of Object.values(worker._callbacks))task.reject(new Error('Draco 工作线程已中断'));
      };
      worker.addEventListener('error',retire);
      worker.addEventListener('messageerror',retire);
    }
    return worker;
  };
  decoder.decodeDracoFile=(data,done,attributeIDs,attributeTypes,_colorSpace,fail)=>{
    decoder.decodeGeometry(data,{attributeIDs,attributeTypes,useUniqueIDs:true}).then(done)
      .catch(error=>fail(error instanceof Error?error:new Error(error?.error||'Draco 解码失败')));
  };
}

const configured=new WeakSet<GLTFLoader>();
type Setup=(parser:GLTFParser)=>void;
const extensions=new WeakMap<GLTFLoader,Setup>();
export function configureBaseLoader(loader:GLTFLoader,setup?:Setup){
  if(setup)extensions.set(loader,setup);
  if(configured.has(loader))return;
  configured.add(loader);
  loader.register(parser=>{
    // Safari's TextureLoader uses <img> rather than fetch. Let the actual
    // parser choose, so we never download both transport formats there.
    setCourtImageMode('isImageBitmapLoader' in parser.textureLoader);
    // Plugins run after Drei supplies its decoder and before Draco preload.
    const decoder=loader.dracoLoader as Decoder|null;
    if(decoder)recoverDecoder(decoder);
    extensions.get(loader)?.(parser);
    const court=/(?:^|\/)models\/(?:places(?:-low)?(?:\/fast)?|sunwen-fast)\/$/.test(parser.options.path);
    const pixels=court?courtImages(parser):undefined;
    // The parser normally downgrades texture failures to a successful model
    // with an unpainted surface. Keep the overview and allow a real retry
    // for the court instead of accepting a model without its authored maps.
    const load=parser.loadTextureImage.bind(parser);
    parser.loadTextureImage=(index,source,imageLoader)=>{
      const pending=load(index,source,imageLoader);
      const uri=parser.json.images[source].uri;
      const actor=uri?.includes('textures/characters-shared/');
      if(!court&&!actor)return pending;
      return pending.then(texture=>{
        if(!texture)throw new Error((court?'院落':'人物')+'贴图未载入 '+(uri??source));
        pixels?.(texture.image);
        return texture;
      });
    };
    // A fast 404 can reject preload before any buffer views are decoded.
    // Bind this parse to that same attempt rather than starting another one.
    return {name:'GardenDelivery',beforeRoot:()=>
      parser.json.extensionsUsed?.includes('KHR_draco_mesh_compression') ? decoder?.decoderPending??null : null};
  });
}

// R3F memoizes the loader before iterating its inputs. An empty list registers
// the plugin once in the lazy 3D bundle, without fetching a GLB or decoder.
let sharedLoader:GLTFLoader;
useGLTF.setDecoderPath(import.meta.env.BASE_URL+'draco/');
DefaultLoadingManager.setURLModifier(versionAsset);
// Empty input never identifies a scene. Clear the probe key before a
// re-registration so an earlier HMR evaluation cannot suppress the callback.
useGLTF.clear([]);
useGLTF.preload([],import.meta.env.BASE_URL+'draco/',true,loader=>{
  sharedLoader=loader;
  // A CJS Drei loader may have its own copy of Three's default manager.
  if(loader.manager!==DefaultLoadingManager)loader.manager.setURLModifier(versionAsset);
  configureBaseLoader(loader);
  courtLoads.track(loader);
});
export function deliveryLoader(){return sharedLoader}

/** Start the local worker bootstrap alongside the GLB. */
export function prepareDecoder(){
  const decoder=sharedLoader?.dracoLoader as Decoder|null;
  if(!decoder)return;
  recoverDecoder(decoder);
  decoder.preload();
}
