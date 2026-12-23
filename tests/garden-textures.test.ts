import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {Cache,LoadingManager,Mesh,Texture,TextureLoader} from 'three';
import {GLTFLoader,type GLTF} from 'three-stdlib';
import {configureBaseLoader,deliveryLoader} from '../src/loading/modelDelivery';
import {versionAsset} from '../src/loading/assetDelivery';
import {DetailResources} from '../src/scene/detailResources';

const folder='./models/places/',url=folder+'yihongyuan.glb';
class Bitmap {
  close=vi.fn();
}
const images:Bitmap[]=[];
beforeEach(()=>{
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('ImageBitmap',Bitmap);
  vi.stubGlobal('createImageBitmap',async()=>{
    const image=new Bitmap();
    images.push(image);
    return image;
  });
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('image')));
});
afterEach(()=>{
  images.length=0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Keep the actual texture, sampler and material references while omitting
// mesh decoding. Each material is then installed on a disposable test mesh.
function setup() {
  const glb=readFileSync('public/models/places/yihongyuan.glb');
  const {images,textures,samplers,materials}=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  const input=JSON.stringify({asset:{version:'2.0'},scenes:[{}],images,textures,samplers,materials});
  const loader=new GLTFLoader(new LoadingManager());
  configureBaseLoader(loader);
  loader.register(parser=>({
    name:'CourtMaps',
    beforeRoot:async()=>{await parser.getDependencies('material')},
    afterRoot:async({scene}:GLTF)=>{
      for(const m of await parser.getDependencies('material'))scene.add(new Mesh(undefined,m));
    },
  }));
  return ()=>loader.parseAsync(input,folder);
}

it('initializes versioned assets and local Draco without loading the actor module or requesting a model',async()=>{
  vi.stubGlobal('location',{href:'https://garden.test/'});
  const loader=deliveryLoader();
  expect(loader.manager.resolveURL(url)).toBe(versionAsset(url));
  expect(loader.dracoLoader).toMatchObject({decoderPath:import.meta.env.BASE_URL+'draco/'});
  const scene=await loader.parseAsync('{"asset":{"version":"2.0"},"scenes":[{}]}','');
  expect(scene.parser.plugins.GardenDelivery).toBeDefined();
  expect(fetch).not.toHaveBeenCalled();
});

it('rejects a missing courtyard paint texture instead of caching an incomplete GLB and can retry',async()=>{
  const read=setup();
  vi.spyOn(console,'error').mockImplementation(()=>{});
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  await expect(read()).rejects.toThrow('院落贴图未载入');
  const retry=await read();
  expect((await retry.parser.getDependencies('texture')).every(texture=>texture?.isTexture)).toBe(true);
});

it('reports the same issue with the image element path used on Safari',async()=>{
  const read=setup();
  vi.stubGlobal('createImageBitmap',undefined);
  vi.spyOn(console,'error').mockImplementation(()=>{});
  vi.spyOn(TextureLoader.prototype,'load').mockImplementation((_url,_success,_progress,fail)=>{
    fail?.(new Error('offline'));
    return new Texture();
  });
  await expect(read()).rejects.toThrow('院落贴图未载入');
});

it('releases private courtyard bitmaps exactly once at final eviction, never during a live visit',async()=>{
  expect(Cache.enabled).toBe(false);
  const result=await setup()();
  expect(images.length).toBeGreaterThan(10);
  const cache=new DetailResources(()=>{});
  const release=cache.retain(url,result.scene),other=cache.retain(url,result.scene);
  release();cache.resize(0);
  for(const bitmap of images)expect(bitmap.close).not.toHaveBeenCalled();
  other();await Promise.resolve();
  for(const bitmap of images)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('releases late decodes from a failed court without closing pixels used by its retry',async()=>{
  const read=setup(),cache=new DetailResources(()=>{});
  vi.spyOn(console,'error').mockImplementation(()=>{});
  let fail!:(reason:Error)=>void,finish!:(r:Response)=>void;
  vi.mocked(fetch)
    .mockReturnValueOnce(new Promise((_resolve,reject)=>{fail=reject}))
    .mockReturnValueOnce(new Promise(resolve=>{finish=resolve}));
  const first=read();
  await vi.waitFor(()=>expect(images.length).toBeGreaterThan(5));
  const early=images.slice();
  fail(new Error('offline'));
  await expect(first).rejects.toThrow('院落贴图未载入');
  for(const image of early)expect(image.close).toHaveBeenCalledOnce();
  const retry=await read(),fresh=images.slice(early.length);
  const release=cache.retain(url,retry.scene,0);
  finish(new Response('late'));
  await vi.waitFor(()=>expect(images.length).toBe(early.length+fresh.length+1));
  expect(images.at(-1)!.close).toHaveBeenCalledOnce();
  for(const image of fresh)expect(image.close).not.toHaveBeenCalled();
  release();await Promise.resolve();
  for(const image of images)expect(image.close).toHaveBeenCalledOnce();
});

it('does not close a shared Three cache image still usable by another reader',async()=>{
  const read=setup(),before=Cache.enabled;
  try{
    Cache.enabled=true;
    const model=await read();
    const cache=new DetailResources(()=>{});
    cache.retain(url,model.scene,0)();
    await Promise.resolve();
    const count=images.length;
    expect(count).toBeGreaterThan(0);
    await read();
    expect(images).toHaveLength(count);
    for(const image of images)expect(image.close).not.toHaveBeenCalled();
  }finally{Cache.clear();Cache.enabled=before}
});
