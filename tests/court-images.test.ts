import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {LoadingManager,Mesh,Texture} from 'three';
import {WebGLProperties} from 'three/src/renderers/webgl/WebGLProperties.js';
import {WebGLTextures} from 'three/src/renderers/webgl/WebGLTextures.js';
import {GLTFLoader,type GLTF} from 'three-stdlib';
import {useGLTF} from '@react-three/drei';
import manifest from '../public/scene-manifest.json';
import {detailModel} from '../src/loading/assetDelivery';
import {configureBaseLoader,deliveryLoader} from '../src/loading/modelDelivery';
import {releaseCourtImages} from '../src/loading/courtImages';
import {DetailResources} from '../src/scene/detailResources';
import {finishMaterials} from '../src/scene/materials';

const high='/models/places/',low='/models/places-low/';
const origin='https://garden.test';
const common='../../textures/shared/'+'a'.repeat(64)+'.jpg';
class Bitmap{
  width=128;height=128;close=vi.fn();
}
const pixels:Bitmap[]=[];
const decode=()=>{
  const image=new Bitmap();
  pixels.push(image);
  return image;
};
beforeEach(()=>{
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('ImageBitmap',Bitmap);
  vi.stubGlobal('createImageBitmap',vi.fn(async()=>decode()));
  vi.stubGlobal('ProgressEvent',class extends Event{});
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('image')));
});
afterEach(()=>{
  pixels.length=0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function gate(){
  let resume!:()=>void;
  const wait=new Promise<void>(resolve=>{resume=resolve});
  return {wait,resume};
}

// Retain the original material graphs, including secondary UV transforms.
// Empty primitives let the real loader run without decoding any geometry.
function graph<T extends {materials:unknown[]}>(doc:T){
  return JSON.stringify({...doc,asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:doc.materials.map((_,material)=>({attributes:{},material}))}]});
}
function court(name:string){
  const file=readFileSync('public'+name+'.glb');
  const {images,textures,samplers,materials,extensionsUsed}=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
  return graph({images,textures,samplers,materials,
    extensionsUsed:extensionsUsed.filter((s:string)=>s!=='KHR_draco_mesh_compression')});
}
function sample(...refs:(string|null)[]){
  const doc={
    buffers:[{uri:'data:application/octet-stream;base64,AQID',byteLength:3}],
    bufferViews:[{buffer:0,byteLength:3}],
    images:refs.map(uri=>uri?{uri}:{bufferView:0,mimeType:'image/jpeg'}),
    textures:refs.map((_,source)=>({source})),
    materials:refs.map((_,index)=>({pbrMetallicRoughness:{baseColorTexture:{index}}})),
  };
  return graph(doc);
}
function parser(manager=new LoadingManager()){
  const loader=new GLTFLoader(manager);
  configureBaseLoader(loader);
  return loader;
}
function maps(model:GLTF){
  const found=new Set<Texture>();
  model.scene.traverse(m=>{
    if(m instanceof Mesh)for(const value of Object.values(m.material))if(value instanceof Texture)found.add(value);
  });
  return [...found];
}
// WebGLTextures itself manages the per-renderer upload and usage counters.
function renderer(){
  const gl={createTexture:()=>({}),deleteTexture:vi.fn(),pixelStorei(){},generateMipmap(){},texParameteri(){},TEXTURE_2D:3553,TEXTURE0:33984};
  const state={bindTexture(){},activeTexture(){},texStorage2D(){},texSubImage2D:vi.fn()};
  const info={memory:{textures:0}};
  const args=[gl,{has:()=>false},state,new WebGLProperties(),{maxTextureSize:4096},{convert:(x:number)=>x},info];
  const api=new WebGLTextures(...args as ConstructorParameters<typeof WebGLTextures>);
  return {draw(model:GLTF){for(const map of maps(model))api.setTexture2D(map,0)},
    memory:info.memory,uploaded:state.texSubImage2D,deleted:gl.deleteTexture};
}

it('shares actual court images across three residents without sharing their material views',async()=>{
  const names=['yihongyuan','qiushuangzhai','hengwuyuan'].map(id=>high+id);
  const loader=parser(),gl=renderer(),cache=new DetailResources(()=>{});
  const rooms=await Promise.all(names.map(name=>loader.parseAsync(court(name),high)));
  for(const room of rooms)finishMaterials(room.scene);
  const exit=rooms.map((m,i)=>cache.retain(names[i]+'.glb',m.scene,3));
  const views=rooms.flatMap(maps);
  expect(views).toHaveLength(110);
  expect(new Set(views).size).toBe(110);
  expect(new Set(views.map(v=>v.source)).size).toBe(60);
  const a=maps(rooms[0])[0],b=maps(rooms[1]).find(m=>m.source===a.source)!;
  const before=b.offset.x;
  a.offset.x+=.34;
  expect(b.offset.x).toBe(before);
  for(const room of rooms)gl.draw(room);
  expect(pixels).toHaveLength(60);
  expect(gl.memory.textures).toBe(60);
  expect(gl.uploaded).toHaveBeenCalledTimes(60);
  exit[0]();cache.resize(2);await Promise.resolve();
  const live=rooms.slice(1).flatMap(maps);
  expect(gl.memory.textures).toBe(new Set(live.map(m=>m.source)).size);
  for(const map of live)expect(map.image.close).not.toHaveBeenCalled();
  for(const room of rooms.slice(1))gl.draw(room);
  expect(gl.uploaded).toHaveBeenCalledTimes(60);
  exit[1]();exit[2]();cache.resize(0);await Promise.resolve();
  expect(gl.memory.textures).toBe(0);
  expect(gl.deleted).toHaveBeenCalledTimes(60);
  for(const image of pixels)expect(image.close).toHaveBeenCalledOnce();
});

it.each([high,low])('bounds all external maps on repeated visits to %s',async folder=>{
  const loader=parser(),cache=new DetailResources(()=>{}),retained=new Map<string,GLTF>();
  const limit=folder===high?3:2;
  const paths=manifest.places.map(p=>folder+p.id).filter(n=>!detailModel(n.slice(1)+'.glb').includes('/fast/'));
  expect(paths).toHaveLength(13);
  for(const name of [...paths,...paths]){
    const room=await loader.parseAsync(court(name),folder);
    finishMaterials(room.scene);
    retained.set(name,room);
    cache.retain(name+'.glb',room.scene,limit)();
    await Promise.resolve();
    const snapshot=cache.snapshot();
    for(const key of retained.keys())if(!snapshot.urls.includes(key+'.glb'))retained.delete(key);
    expect(retained.size).toBeLessThanOrEqual(limit);
    const active=new Set([...retained.values()].flatMap(maps).map(t=>t.image));
    expect(new Set(pixels.filter(p=>!p.close.mock.calls.length))).toEqual(active);
  }
  cache.resize(0);
  for(const image of pixels)expect(image.close).toHaveBeenCalledOnce();
});

it('shares high and low only under one manager and base, excluding unreviewed paths and request headers',async()=>{
  const manager=new LoadingManager(),loader=parser(manager),input=sample(common);
  const first=await loader.parseAsync(input,high),second=await parser(manager).parseAsync(input,low);
  expect(maps(first)[0].source).toBe(maps(second)[0].source);
  const other=await parser().parseAsync(input,high);
  const nested=await loader.parseAsync(input,'/archive'+high);
  const packed=await loader.parseAsync(input,high+'fast/');
  loader.setRequestHeader({'X-Test':'isolated'});
  const header=await loader.parseAsync(input,high);
  const models=[first,second,other,nested,packed,header];
  expect(new Set(models.flatMap(maps).map(t=>t.source)).size).toBe(5);
  for(const model of models)releaseCourtImages(model.scene);
  for(const image of pixels)expect(image.close).toHaveBeenCalledOnce();
});

it('keeps embedded and private images separate even in a mixed model',async()=>{
  const loader=parser(),input=sample(common,null,'../../textures/shared/unversioned.jpg');
  const [a,b]=await Promise.all([loader.parseAsync(input,high),loader.parseAsync(input,high)]);
  expect(pixels).toHaveLength(5);
  const first=maps(a),other=maps(b);
  expect(first[0].source).toBe(other[0].source);
  releaseCourtImages(a.scene);
  for(const m of first.slice(1))expect(m.image.close).toHaveBeenCalledOnce();
  for(const m of other)expect(m.image.close).not.toHaveBeenCalled();
  releaseCourtImages(b.scene);
  for(const bitmap of pixels)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('releases only the failed court and lets the retry reuse the neighbouring texture',async()=>{
  const loader=parser(),live=await loader.parseAsync(sample(common),high);
  const input=sample(common,common.replace('aaaa','bbbb'));
  vi.spyOn(console,'error').mockImplementation(()=>{});
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  await expect(loader.parseAsync(input,high)).rejects.toThrow('院落贴图未载入');
  expect(maps(live)[0].image.close).not.toHaveBeenCalled();
  const retry=await loader.parseAsync(input,high);
  expect(pixels).toHaveLength(2);
  releaseCourtImages(live.scene);
  for(const m of maps(retry))expect(m.image.close).not.toHaveBeenCalled();
  releaseCourtImages(retry.scene);
  for(const bitmap of pixels)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('isolates late bitmap results after a manager abort',async()=>{
  const loader=parser(),input=sample(common),hold=gate(),started=gate();
  vi.mocked(createImageBitmap).mockImplementationOnce(async()=>{
    started.resume();await hold.wait;return decode() as unknown as ImageBitmap;
  });
  const stale=loader.parseAsync(input,high);
  await started.wait;
  loader.manager.abort();
  const next=await loader.parseAsync(input,high);
  hold.resume();await expect(stale).rejects.toThrow();
  expect(pixels).toHaveLength(2);
  expect(pixels[1].close).toHaveBeenCalledOnce();
  expect(maps(next)[0].image.close).not.toHaveBeenCalled();
  releaseCourtImages(next.scene);
  expect(pixels[0].close).toHaveBeenCalledOnce();
});

it('retires abandoned Drei loads without closing a replacement for the same URL',async()=>{
  const loader=deliveryLoader(),url=origin+high+'rapid.glb?v=one';
  const cache=new DetailResources(key=>useGLTF.clear(key));
  vi.mocked(fetch).mockImplementation(async input=>new Response(input instanceof Request?sample(common):'image'));
  const hold=gate(),reached=gate();
  let first=true;
  const plugin=()=>({name:'PendingCourt',afterRoot:()=>{
    if(!first)return null;
    first=false;reached.resume();return hold.wait;
  }});
  loader.register(plugin);
  try{
    const cancel=cache.reserve(url);
    const late=loader.loadAsync(url);
    await reached.wait;
    cancel();await Promise.resolve();
    const visit=cache.reserve(url);
    const next=await loader.loadAsync(url);
    const leave=cache.retain(url,next.scene,0);
    hold.resume();await late;
    expect(pixels).toHaveLength(1);
    visit();await Promise.resolve();
    expect(pixels[0].close).not.toHaveBeenCalled();
    leave();await Promise.resolve();
    expect(pixels[0].close).toHaveBeenCalledOnce();

    const stop=cache.reserve(url);
    useGLTF.preload(url);
    await vi.waitFor(()=>expect(pixels).toHaveLength(2));
    stop();await Promise.resolve();
    expect(cache.snapshot()).toMatchObject({pending:0,size:0});
    await vi.waitFor(()=>expect(pixels[1].close).toHaveBeenCalledOnce());
  }finally{
    hold.resume();loader.unregister(plugin);cache.invalidate(url);
  }
});
