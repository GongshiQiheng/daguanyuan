import {readFileSync,readdirSync} from 'node:fs';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {LoadingManager, Material, Mesh, Texture, TextureLoader} from 'three';
import {WebGLProperties} from 'three/src/renderers/webgl/WebGLProperties.js';
import {WebGLTextures} from 'three/src/renderers/webgl/WebGLTextures.js';
import {GLTFLoader, type GLTF} from 'three-stdlib';
import {configureModelLoader} from '../src/loading/threeDelivery';
import {ActorLoads,releaseActorImages} from '../src/loading/actorImages';
import {installAssetDelivery} from '../src/loading/assetDelivery';
import {createActorCache,reserveCharacter,stageCacheSnapshot} from '../src/repertory/resources';

const folder='/models/characters-stream/';

// Use the delivered images, samplers, UV transforms and real glTF material
// parser. No geometry decoder or WebGL context is needed for these checks.
function outfit(name:string) {
  const glb=readFileSync('public'+folder+name+'.glb');
  const doc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  const {images,textures,samplers,materials}=doc;
  const extensionsUsed=doc.extensionsUsed.filter((s:string)=>s!=='KHR_draco_mesh_compression');
  return JSON.stringify({asset:{version:'2.0'},scenes:[{}],images,textures,samplers,materials,extensionsUsed});
}
function setup(shared=true,manager=new LoadingManager()){
  const loader=new GLTFLoader(manager);
  if(shared)configureModelLoader(loader);
  loader.register(parser=>({
    name:'ActorMaterialTest',
    beforeRoot:async()=>{await parser.getDependencies('material')},
    afterRoot:async({scene}:GLTF)=>{
      for(const material of await parser.getDependencies('material'))scene.add(new Mesh(undefined,material));
    },
  }));
  return {loader,manager,read:(name:string)=>loader.parseAsync(outfit(name),folder)};
}
function views(model:GLTF){
  const found=new Set<Texture>();
  for(const item of model.parser.associations.keys())if(item instanceof Material){
    for(const view of Object.values(item))if(view instanceof Texture)found.add(view);
  }
  return [...found];
}

// Exercise Three's actual renderer-local Source lookup, usedTimes counters,
// upload and dispose handlers. Only the platform GL calls are stubs.
function renderer(){
  const gl={createTexture:vi.fn(()=>({})),deleteTexture:vi.fn(),pixelStorei(){},generateMipmap(){},texParameteri(){},TEXTURE_2D:3553,TEXTURE0:33984};
  const state={bindTexture(){},activeTexture(){},texStorage2D(){},texSubImage2D:vi.fn()};
  const info={memory:{textures:0}};
  const args=[gl,{has:()=>false},state,new WebGLProperties(),{maxTextureSize:4096},{convert:(x:number)=>x},info];
  const api=new WebGLTextures(...args as ConstructorParameters<typeof WebGLTextures>);
  return {
    draw(...models:GLTF[]){for(const model of models)for(const map of views(model))api.setTexture2D(map,0)},
    memory:info.memory,uploaded:state.texSubImage2D,created:gl.createTexture,deleted:gl.deleteTexture,
  };
}

const bitmaps:{close:ReturnType<typeof vi.fn>}[]=[];
const fetchImage=vi.fn(async(url:string,options:RequestInit)=>{
  expect(options.signal).toBeInstanceOf(AbortSignal);
  return new Response(url);
});
beforeEach(()=>{
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('Image',class{
    height=1;
    onload!:()=>void;
    set src(_url:string){queueMicrotask(()=>this.onload())}
  });
  vi.stubGlobal('createImageBitmap',async()=>{
    const result={width:128,height:128,close:vi.fn()};
    bitmaps.push(result);
    return result;
  });
  vi.stubGlobal('fetch',fetchImage);
});
afterEach(()=>{
  bitmaps.length=0;
  fetchImage.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shares the seven poetry-club actors’ two common images without sharing sampler or material state',async()=>{
  const original=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
  const scene=original.scenes.find((s:{id:string})=>s.id==='original80.037.poetry-club');
  const cast:string[]=scene.beats.find((b:{id:string})=>b.id==='gather').actors.map((a:{id:string})=>a.id+'-low');
  expect(cast).toHaveLength(7);
  for(const pooled of [false,true]){
    const {read,manager}=setup(pooled);
    const start=vi.spyOn(manager,'itemStart'),end=vi.spyOn(manager,'itemEnd');
    const models=await Promise.all(cast.map(read));
    const raw=models.flatMap(views);
    const expected=pooled?6:18;
    expect(raw).toHaveLength(18);
    expect(new Set(raw).size).toBe(18);
    expect(new Set(raw.map(v=>v.source)).size).toBe(expected);
    expect(start).toHaveBeenCalledTimes(expected);
    expect(end).toHaveBeenCalledTimes(expected);
    expect(fetchImage).toHaveBeenCalledTimes(expected);
    expect(bitmaps.length).toBe(expected);
    const silk=raw.filter(m=>m.name==='Authored woven silk');
    expect(silk).toHaveLength(7);
    silk[0].offset.x+=.4;
    expect(silk[0].offset.x).not.toBe(silk[1].offset.x);
    const gl=renderer();
    gl.draw(...models);gl.draw(...models);
    expect(gl.memory.textures).toBe(expected);
    expect(gl.uploaded).toHaveBeenCalledTimes(expected);
    const cache=createActorCache(()=>{});
    const exits=models.map((model,i)=>cache.retain(folder+cast[i]+'.glb',model.scene,3));
    exits.forEach(leave=>leave());
    await Promise.resolve();
    expect(cache.snapshot().size).toBe(3);
    expect(gl.memory.textures).toBe(pooled?4:8);
    cache.resize(0);
    await Promise.resolve();
    expect(gl.memory.textures).toBe(0);
    expect(gl.deleted).toHaveBeenCalledTimes(expected);
    if(pooled)for(const bitmap of bitmaps)expect(bitmap.close).toHaveBeenCalledOnce();
    bitmaps.length=0;
    fetchImage.mockClear();
  }
});

it('holds the same rig in two consumers and lets two renderers free their own texture handles',async()=>{
  const {read}=setup();
  const a=await read('daiyu-low');
  const garden=renderer(),stage=renderer();
  garden.draw(a);stage.draw(a);
  const b=await read('daiyu-winter-low');
  stage.draw(b);
  expect(fetchImage).toHaveBeenCalledTimes(4);
  expect(garden.uploaded).toHaveBeenCalledTimes(4);
  expect(stage.uploaded).toHaveBeenCalledTimes(4);
  const cache=createActorCache(()=>{});
  const leaveGarden=cache.retain('a',a.scene,0);
  const leaveStage=cache.retain('a',a.scene,0);
  const leaveWinter=cache.retain('b',b.scene,0);
  leaveStage();
  await Promise.resolve();
  expect(garden.memory.textures).toBe(4);
  expect(stage.memory.textures).toBe(4);
  leaveGarden();
  await Promise.resolve();
  expect(garden.memory.textures).toBe(0);
  expect(stage.memory.textures).toBe(4);
  stage.draw(b);
  expect(stage.uploaded).toHaveBeenCalledTimes(4);
  for(const bitmap of bitmaps)expect(bitmap.close).not.toHaveBeenCalled();
  leaveWinter();await Promise.resolve();await Promise.resolve();
  expect(stage.memory.textures).toBe(0);
  for(const bitmap of bitmaps)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('uploads each delivered image once as later costumes arrive, then evicts the whole cast',async()=>{
  const {read}=setup();
  const gl=renderer();
  const cache=createActorCache(()=>{});
  const models:GLTF[]=[];
  const exits:Array<()=>void>=[];
  const uris=new Set<string>();
  for(const file of readdirSync('public'+folder).filter(name=>name.endsWith('.glb'))){
    const model=await read(file.slice(0,-4));
    for(const image of model.parser.json.images)uris.add(image.uri);
    models.push(model);
    exits.push(cache.retain(folder+file,model.scene,6));
    gl.draw(model);
  }
  gl.draw(...models);
  expect(fetchImage).toHaveBeenCalledTimes(uris.size);
  expect(gl.uploaded).toHaveBeenCalledTimes(uris.size);
  expect(gl.memory.textures).toBe(uris.size);
  for(const exit of exits)exit();
  await Promise.resolve();
  expect(cache.snapshot().size).toBe(6);
  expect(cache.snapshot().urls.every(url=>url.endsWith('-low.glb'))).toBe(true);
  cache.resize(0);
  await Promise.resolve();
  expect(gl.memory.textures).toBe(0);
  expect(gl.deleted).toHaveBeenCalledTimes(uris.size);
  for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce();
});

it('does not resurrect a failed generation or close pixels owned by a retry',async()=>{
  vi.spyOn(console,'error').mockImplementation(()=>{});
  const {read,manager}=setup();
  const errors=vi.spyOn(manager,'itemError');
  let finish!:(r:Response)=>void;
  const late=new Promise<Response>(resolve=>{finish=resolve});
  fetchImage.mockRejectedValueOnce(new Error('offline')).mockReturnValueOnce(late);
  const first=await Promise.allSettled([read('baoyu-low'),read('xiangyun-low')]);
  expect(first.map(entry=>entry.status)).toEqual(['rejected','rejected']);
  expect(errors).toHaveBeenCalledOnce();
  expect(fetchImage).toHaveBeenCalledTimes(2);
  const fresh=await read('baoyu-low');
  expect(bitmaps).toHaveLength(2);
  finish(new Response('late'));
  await vi.waitFor(()=>expect(bitmaps[2].close).toHaveBeenCalledOnce());
  const other=await read('xiangyun-low');
  expect(fetchImage).toHaveBeenCalledTimes(4);
  releaseActorImages(other.scene);await Promise.resolve();
  expect(bitmaps[0].close).not.toHaveBeenCalled();
  expect(bitmaps[1].close).not.toHaveBeenCalled();
  releaseActorImages(fresh.scene);await Promise.resolve();
  for(const bitmap of bitmaps)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('isolates aborted loading managers, cooperates with their signals and accepts immediate retry',async()=>{
  vi.spyOn(console,'error').mockImplementation(()=>{});
  const {read,manager}=setup();
  const other=setup();
  const stall=(_url:string,options:RequestInit)=>new Promise<Response>((_,reject)=>{
    options.signal!.addEventListener('abort',()=>reject(options.signal!.reason),{once:true});
  });
  fetchImage.mockImplementationOnce(stall).mockImplementationOnce(stall);
  const waiting=read('baoyu-low');
  await vi.waitFor(()=>expect(fetchImage).toHaveBeenCalledTimes(2));
  const unaffected=await other.read('baoyu-low');
  manager.abort();
  const retry=read('baoyu-low');
  await expect(waiting).rejects.toThrow('人物贴图未载入');
  const success=await retry;
  expect(fetchImage).toHaveBeenCalledTimes(6);
  expect(views(success)[0].source).not.toBe(views(unaffected)[0].source);
  for(const item of [success,unaffected])releaseActorImages(item.scene);
  await Promise.resolve();
  for(const bitmap of bitmaps)expect(bitmap.close).toHaveBeenCalledOnce();
});

it('discards image decodes that finish after their fetch signal was cancelled',async()=>{
  const {read,loader,manager}=setup();
  configureModelLoader(loader); // Reapplying a Drei extension must be safe.
  const decode=globalThis.createImageBitmap;
  let finish!:()=>void;
  const stalled=new Promise<void>(resolve=>{finish=resolve});
  const delayed=vi.fn(async(blob:Blob)=>{await stalled;return decode(blob)});
  vi.stubGlobal('createImageBitmap',delayed);
  const pending=read('baoyu-low');
  await vi.waitFor(()=>expect(delayed).toHaveBeenCalledTimes(2));
  manager.abort();
  vi.stubGlobal('createImageBitmap',decode);
  const retry=await read('baoyu-low');
  finish();
  await expect(pending).rejects.toMatchObject({name:'AbortError'});
  expect(bitmaps.map(image=>image.close.mock.calls.length)).toEqual([0,0,1,1]);
  releaseActorImages(retry.scene);
  await Promise.resolve();
  for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce();
});

it('retains the HTML image fallback and scopes sharing to public actor images',async()=>{
  vi.stubGlobal('createImageBitmap',undefined);
  const request=vi.spyOn(TextureLoader.prototype,'load').mockImplementation((_url,done)=>{
    const texture=new Texture();
    texture.needsUpdate=true;
    done?.(texture);
    return texture;
  });
  const {read,loader}=setup();
  const models=await Promise.all([read('baoyu-low'),read('xiangyun-low')]);
  expect(request).toHaveBeenCalledTimes(2);
  expect(views(models[0])[0].source).toBe(views(models[1])[0].source);
  await loader.parseAsync(outfit('xiangyun-low'),'/models/other/');
  loader.setRequestHeader({'Authorization':'test'});
  await read('xiangyun-low');
  expect(request).toHaveBeenCalledTimes(6);
  for(const model of models)releaseActorImages(model.scene);
});

it('drops abandoned Suspense results before or after parsing without releasing a replacement',async()=>{
  const {loader,manager}=setup();
  const url='https://garden.test'+folder+'baoyu-low.glb?v=revision';
  // FileLoader receives a Request and ImageBitmapLoader passes a URL.
  vi.stubGlobal('ProgressEvent',class extends Event{});
  vi.stubGlobal('fetch',(input:Request|string,options:RequestInit)=>
    input instanceof Request?Promise.resolve(new Response(outfit('baoyu-low'))):fetchImage(input,options));
  const start=vi.spyOn(manager,'itemStart'),end=vi.spyOn(manager,'itemEnd');
  const pending=new ActorLoads();
  pending.track(loader);
  pending.track(loader);
  const cache=createActorCache(()=>{},pending);
  let commit!:()=>void;
  const gate=new Promise<void>(resolve=>{commit=resolve});
  let first=true;
  loader.register(()=>({
    name:'DeferFirst',
    afterRoot:()=>{if(!first)return null;first=false;return gate},
  }));
  const cancel=cache.reserve(url);
  const late=loader.loadAsync(url);
  await vi.waitFor(()=>expect(first).toBe(false));
  cancel();await Promise.resolve();

  cache.reserve(url)(); // Strict Mode cleanup followed by another reservation.
  const release=cache.reserve(url);
  const next=await loader.loadAsync(url);
  const exit=cache.retain(url,next.scene,0);
  commit();
  await late;
  release();await Promise.resolve();
  expect(bitmaps).toHaveLength(2);
  // Both GLTFLoader and its FileLoader report each GLB to this manager.
  expect(start.mock.calls.filter(([key])=>key!==url)).toHaveLength(2);
  expect(start.mock.calls.flat().sort()).toEqual(end.mock.calls.flat().sort());
  cache.invalidate(url);
  for(const image of bitmaps)expect(image.close).not.toHaveBeenCalled();
  exit();await Promise.resolve();await Promise.resolve();
  for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce();

  // A successful preload may also be evicted before any component commits.
  const stop=cache.reserve(url);
  await loader.loadAsync(url);
  stop();await Promise.resolve();await Promise.resolve();
  expect(cache.snapshot()).toMatchObject({size:0,pending:0});
  expect(bitmaps).toHaveLength(4);
  for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce();
});

it('reclaims a deferred portrait abandoned before commit through the real Drei preload cache',async()=>{
  const origin='https://garden.test';
  vi.stubGlobal('Request',class extends Request{
    constructor(url:string,options?:RequestInit){super(new URL(url,origin),options)}
  });
  vi.stubGlobal('ProgressEvent',class extends Event{});
  const pending:string[]=[];
  let resume!:()=>void;
  const blocked=new Promise<void>(resolve=>{resume=resolve});
  const low=folder+'daiyu-low.glb',high=folder+'daiyu.glb';
  vi.stubGlobal('fetch',async(input:Request|string,options:RequestInit)=>{
    if(!(input instanceof Request))return fetchImage(input,options);
    const path=new URL(input.url).pathname;
    pending.push(path);
    if(path===high)await blocked;
    const doc=JSON.parse(outfit(path===low?'daiyu-low':'daiyu'));
    doc.scenes=[{nodes:[0]}];
    doc.nodes=[{mesh:0}];
    doc.meshes=[{primitives:doc.materials.map((_:unknown,material:number)=>({attributes:{},material}))}];
    return new Response(JSON.stringify(doc));
  });
  const first=reserveCharacter('daiyu','low','low');
  await vi.waitFor(()=>expect(bitmaps).toHaveLength(4));
  expect(pending).toEqual([low]);
  first();
  const focused=reserveCharacter('daiyu','high','low');
  await vi.waitFor(()=>expect(pending).toEqual([low,high]));
  focused();
  const back=reserveCharacter('daiyu','low','low');
  await Promise.resolve();
  expect(stageCacheSnapshot().actors.pending).toBe(1);
  resume();
  await vi.waitFor(()=>expect(bitmaps.filter(image=>image.close.mock.calls.length)).toHaveLength(5));
  expect(bitmaps).toHaveLength(9);
  back();
  const again=reserveCharacter('daiyu','high','low');
  await vi.waitFor(()=>expect(bitmaps).toHaveLength(14));
  expect(pending).toEqual([low,high,high]);
  again();
  await vi.waitFor(()=>{for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce()});
  expect(stageCacheSnapshot().actors).toMatchObject({pending:0,size:0});
});

it('evicts only idle high rigs and reopens them from validated disk cache',async()=>{
  const origin='https://garden.test';
  const base=origin+folder+'daiyu';
  const high=base+'.glb?v=art',low=base+'-low.glb?v=art';
  const disk=new Map<string,Response>();
  const network=vi.fn(async(request:Request)=>new Response(readFileSync('public'+new URL(request.url).pathname)));
  vi.stubGlobal('ProgressEvent',class extends Event{});
  vi.stubGlobal('window',{fetch:network});
  vi.stubGlobal('location',{href:origin+'/'});
  vi.stubGlobal('navigator',{});
  vi.stubGlobal('caches',{keys:async()=>[],open:async()=>({
    keys:async()=>[],
    match:async(key:string)=>disk.get(key)?.clone(),
    put:async(key:string,value:Response)=>disk.set(key,value),
  })});
  installAssetDelivery();
  vi.stubGlobal('fetch',async(input:Request|string,options:RequestInit)=>{
    const response=await window.fetch(input,options);
    if(!(input instanceof Request))return response;
    // The full reviewed file passes through the normal version/hash checks.
    // Parse just its material graph here so no geometry worker is required.
    await response.arrayBuffer();
    return new Response(outfit(input.url===high?'daiyu':'daiyu-low'));
  });
  const {loader}=setup();
  const loads=new ActorLoads();
  loads.track(loader);
  const clear=vi.fn();
  const cache=createActorCache(clear,loads);
  const gl=renderer();
  const regular=await loader.loadAsync(low);
  cache.retain(low,regular.scene,1)();
  gl.draw(regular);
  for(let pass=1;pass<=3;pass++){
    const stop=cache.reserve(high);
    const portrait=await loader.loadAsync(high);
    const fromGarden=cache.retain(high,portrait.scene,1);
    const fromStudy=cache.retain(high,portrait.scene,1);
    gl.draw(portrait);
    expect(gl.memory.textures).toBe(9);
    fromStudy();stop();
    await Promise.resolve();
    expect(clear).toHaveBeenCalledTimes(pass-1);
    fromGarden();
    const remount=cache.retain(high,portrait.scene,1);
    await Promise.resolve();
    expect(gl.memory.textures).toBe(9);
    remount();await Promise.resolve();await Promise.resolve();
    expect(cache.snapshot().urls).toEqual([low]);
    expect(clear).toHaveBeenLastCalledWith(high);
    expect(gl.memory.textures).toBe(4);
    expect(bitmaps.filter(image=>image.close.mock.calls.length===0)).toHaveLength(4);
    await vi.waitFor(()=>expect(disk.size).toBe(11));
    // Only two GLBs and nine distinct static images reach the raw fetcher.
    expect(network).toHaveBeenCalledTimes(11);
  }
  cache.resize(0);
  await Promise.resolve();
  expect(gl.memory.textures).toBe(0);
  for(const image of bitmaps)expect(image.close).toHaveBeenCalledOnce();
});
