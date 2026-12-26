import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {GLTFLoader} from 'three-stdlib';
import {LoadingManager} from 'three';
import {configureBaseLoader} from '../src/loading/modelDelivery';
import {packCourtTextures} from '../scripts/courtTextures';
import delivery from '../config/runtime-delivery.json';
import type {CourtPack} from '../src/loading/courtTextures';

const origin='https://garden.test/';
const sha=(value:Buffer)=>createHash('sha256').update(value).digest('hex');
const source=(path:string)=>readFileSync('public/'+path);
const jpg=(hash:string)=>'textures/shared/'+hash+'.jpg';
const files=packCourtTextures(process.cwd(),delivery.entries);
const groups=files.map(f=>f.pack);
const suite='models/places/hengwuyuan.glb';
const group=groups.find(p=>p.courts.includes(suite)&&p.members.length>5)!;
const payload=(name:string)=>new Uint8Array(files.find(f=>f.pack.path===name)?.source??source(name));
const pathOf=(request:Request)=>new URL(request.url).pathname.slice(1);
function court(name:string){
  const glb=source(name);
  type Doc={images:{uri:string}[];textures:object[];samplers:object[];materials:object[];extensionsUsed:string[]};
  return JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString()) as Doc;
}
function gate(){
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  return {pending,release};
}
afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('packs only byte-identical original JPGs with the same full set of consumers and no duplicate payloads',()=>{
  const assigned=new Map<string,CourtPack>();
  let total=0;
  for(const {pack,source:body} of files){
    expect(pack.path).toBe('assets/court-'+sha(body).slice(0,20)+'.bin');
    expect(pack.sha256).toBe(sha(body));
    expect(pack.bytes).toBe(body.byteLength);
    expect(pack.members.length).toBeGreaterThan(1);
    let start=0;
    for(const hash of pack.members){
      const name=jpg(hash);
      expect(assigned.has(name)).toBe(false);
      assigned.set(name,pack);
      const end=start+source(name).length;
      expect(sha(body.subarray(start,end))).toBe(hash);
      start=end;
    }
    expect(start).toBe(pack.bytes);total+=start;
  }
  expect(total).toBeLessThan(750000);
  const courtNames=new Set(groups.flatMap(p=>p.courts));
  expect(courtNames.size).toBe(24);
  for(const folder of ['places','places-low']){
    expect(courtNames.has('models/'+folder+'/yihongyuan.glb')).toBe(false);
  }
  let before=0,after=0;
  for(const name of courtNames){
    const maps=new Set(court(name).images.map(t=>t.uri.slice(6)));
    const transfers=new Set<string>();
    for(const map of maps){
      const pack=assigned.get(map);
      transfers.add(pack?.path??map);
      if(pack)expect(pack.courts).toContain(name);
    }
    for(const pack of groups.filter(p=>p.courts.includes(name))){
      for(const hash of pack.members)expect(maps.has(jpg(hash))).toBe(true);
    }
    before+=maps.size;after+=transfers.size;
  }
  expect(after).toBeLessThan(before*.5);
});

it('refuses any changed GLB or unreviewed hash-named texture before emission',()=>{
  const index={...delivery.entries};
  const invalid={bytes:1,sha256:'stale'};
  expect(()=>packCourtTextures(process.cwd(),{...index,[suite]:invalid})).toThrow(suite);
  const map=jpg(group.members[0]);
  expect(()=>packCourtTextures(process.cwd(),{...index,[map]:invalid})).toThrow(map);
});

async function install({saving=false,bitmaps=true,cache}:{saving?:boolean;bitmaps?:boolean|null;cache?:Map<string,Response>}={}){
  const raw=vi.fn(async(r:Request)=>new Response(payload(pathOf(r))));
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('navigator',{userAgent:'Chrome',connection:{saveData:saving}});
  vi.stubGlobal('caches',cache&&{
    keys:async()=>[],open:async()=>({
      keys:async(url?:string)=>[...cache.keys()].filter(k=>!url||k===url).map(key=>new Request(key)),
      match:async(url:string)=>cache.get(url)?.clone(),
      put:async(url:string,value:Response)=>cache.set(url,value),
      delete:async(url:string)=>cache.delete(url),
    }),
  });
  const d=await import('../src/loading/assetDelivery');
  const {registerCourtTextures,setCourtImageMode}=await import('../src/loading/courtTextures');
  d.installAssetDelivery();
  registerCourtTextures(groups);
  if(bitmaps!==null)setCourtImageMode(bitmaps);
  vi.stubGlobal('fetch',window.fetch);
  return {raw,setCourtImageMode,...d};
}

it.each(['bitmap','image','depart','save'] as const)('keeps first-court preloading tied to the parser and the visit (%s)',async mode=>{
  const {raw,prioritizeAsset,setCourtImageMode}=await install({bitmaps:null,saving:mode==='save'});
  const held=gate();
  raw.mockImplementation(async r=>{
    if(pathOf(r)===suite)await held.pending;
    return new Response(payload(pathOf(r)));
  });
  prioritizeAsset(suite);
  const response=fetch(origin+suite).catch(e=>e);
  try{
    await vi.waitFor(()=>expect(raw).toHaveBeenCalledOnce());
    if(mode==='depart'){
      prioritizeAsset();
      await vi.waitFor(()=>expect(raw.mock.calls[0][0].signal.aborted).toBe(true));
    }
    setCourtImageMode(mode!=='image');
    setCourtImageMode(mode!=='image');
    if(mode==='bitmap'){
      const expected=groups.filter(g=>g.courts.includes(suite)).map(g=>g.path).sort();
      await vi.waitFor(()=>expect(raw.mock.calls.slice(1).map(([r])=>pathOf(r)).sort()).toEqual(expected));
    }
  }finally{
    held.release();
    await response;
    prioritizeAsset();
  }
  if(mode!=='bitmap')expect(raw).toHaveBeenCalledOnce();
});

it('delivers the actual Hengwu Court material graph via 16 binary and single file transfers instead of 36',async()=>{
  const {raw,versionAsset}=await install();
  const actual:string[]=[];
  class Bitmap{close(){}}
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('ImageBitmap',Bitmap);
  vi.stubGlobal('createImageBitmap',async(blob:Blob)=>{
    actual.push(sha(Buffer.from(await blob.arrayBuffer())));
    return new Bitmap();
  });
  const loader=new GLTFLoader(new LoadingManager().setURLModifier(versionAsset));
  configureBaseLoader(loader);
  const {images,textures,samplers,materials,extensionsUsed}=court(suite);
  const scene=JSON.stringify({
    asset:{version:'2.0'},images,textures,samplers,materials,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:materials.map((_,material)=>({attributes:{},material}))}],
    extensionsUsed:extensionsUsed.filter(e=>e!=='KHR_draco_mesh_compression'),
  });
  await loader.parseAsync(scene,origin+'models/places/');
  expect(actual.sort()).toEqual(images.map(i=>i.uri.slice(-68,-4)).sort());
  expect(images).toHaveLength(36);
  expect(raw).toHaveBeenCalledTimes(16);
});

it('starts only relevant packs while the selected building is downloading, and cancels queued and active extras on exit',async()=>{
  const {raw,prioritizeAsset}=await install();
  raw.mockImplementation(r=>new Promise<Response>((_,reject)=>{
    r.signal.addEventListener('abort',()=>reject(r.signal.reason),{once:true});
  }));
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  prioritizeAsset(suite);
  const early=expect(fetch(origin+suite)).rejects.toMatchObject({name:'AbortError'});
  await vi.waitFor(()=>expect(raw).toHaveBeenCalledTimes(3));
  const relevant=groups.filter(p=>p.courts.includes(suite)).map(p=>p.path);
  for(const [request] of raw.mock.calls.slice(1))expect(relevant).toContain(pathOf(request));
  prioritizeAsset('models/places/daoxiangcun.glb');
  await early;
  await vi.waitFor(()=>expect((window as any).__gardenDownloads()).toEqual({active:0,pending:[],running:[]}));
  for(const [request] of raw.mock.calls)expect(request.signal.aborted).toBe(true);
});

it('releases outstanding texture preloads when the building has already finished before leaving',async()=>{
  const {raw,prioritizeAsset}=await install();
  raw.mockImplementation(r=>pathOf(r)===suite?Promise.resolve(new Response(payload(suite))):new Promise<Response>((_,reject)=>{
    r.signal.addEventListener('abort',()=>reject(r.signal.reason),{once:true});
  }));
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  prioritizeAsset(suite);
  await fetch(origin+suite);
  await vi.waitFor(()=>expect(raw.mock.calls.length).toBeGreaterThan(1));
  prioritizeAsset('models/places/daoxiangcun.glb');
  await vi.waitFor(()=>expect((window as any).__gardenDownloads()).toEqual({active:0,pending:[],running:[]}));
  for(const [request] of raw.mock.calls.slice(1))expect(request.signal.aborted).toBe(true);
});

it('keeps a previously speculative pack when an active material has joined it before a switch',async()=>{
  const {raw,prioritizeAsset}=await install(),held=gate();
  const {registerCourtTextures}=await import('../src/loading/courtTextures');
  registerCourtTextures([group]);
  raw.mockImplementation(async request=>{
    if(pathOf(request)===group.path)await held.pending;
    return new Response(payload(pathOf(request)));
  });
  prioritizeAsset(suite);
  await fetch(origin+suite);
  await vi.waitFor(()=>expect(raw).toHaveBeenCalledTimes(2));
  const image=fetch(origin+jpg(group.members[0]));
  prioritizeAsset('models/places/daoxiangcun.glb');
  await new Promise(resolve=>setTimeout(resolve,0));
  held.release();
  expect(sha(Buffer.from(await (await image).arrayBuffer()))).toBe(group.members[0]);
  expect(raw.mock.calls[1][0].signal.aborted).toBe(false);
  expect(raw).toHaveBeenCalledTimes(2);
});

it.each([{saving:true},{bitmaps:false}])('skips speculative texture loading for %j',async options=>{
  const {raw,prioritizeAsset}=await install(options);
  prioritizeAsset(suite);await fetch(origin+suite);
  expect(raw).toHaveBeenCalledOnce();
});

it('keeps one on-disk copy and avoids re-download after a refresh',async()=>{
  const cache=new Map<string,Response>();
  const first=await install({cache});
  const inspect=async()=>Promise.all(group.members.map(async hash=>{
    const reply=await fetch(origin+jpg(hash));
    expect(reply.headers.get('Content-Type')).toBe('image/jpeg');
    expect(sha(Buffer.from(await reply.arrayBuffer()))).toBe(hash);
  }));
  await inspect();await vi.waitFor(()=>expect(cache.size).toBe(1));
  expect(first.raw).toHaveBeenCalledOnce();
  vi.resetModules();
  const second=await install({cache});
  await inspect();
  expect(second.raw).not.toHaveBeenCalled();
});

it('retains a warm individual installation without downloading a group',async()=>{
  const cache=new Map<string,Response>();
  const {versionAsset,raw}=await install({cache});
  for(const hash of group.members)cache.set(versionAsset(jpg(hash)),new Response(payload(jpg(hash))));
  const responses=await Promise.all(group.members.map(hash=>fetch(origin+jpg(hash))));
  expect(await Promise.all(responses.map(async r=>sha(Buffer.from(await r.arrayBuffer()))))).toEqual(group.members);
  expect(raw).not.toHaveBeenCalled();
});

it('lets independent readers leave without aborting a neighbour that uses the same bytes',async()=>{
  const {raw}=await install(),hold=gate();
  raw.mockImplementationOnce(async request=>{await hold.pending;return new Response(payload(pathOf(request)))});
  const c=new AbortController();
  const released=fetch(origin+jpg(group.members[0]),{signal:c.signal});
  const needed=fetch(origin+jpg(group.members[1]));
  await vi.waitFor(()=>expect(raw).toHaveBeenCalledOnce());
  c.abort('left');
  await expect(released).rejects.toBe('left');
  expect(raw.mock.calls[0][0].signal.aborted).toBe(false);
  hold.release();
  expect(sha(Buffer.from(await (await needed).arrayBuffer()))).toBe(group.members[1]);
  expect(raw).toHaveBeenCalledOnce();
});

it('falls back to the checked individual JPGs if a group has a different hash at the same byte length',async()=>{
  const {raw}=await install();
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  raw.mockImplementationOnce(async r=>{
    const body=payload(pathOf(r));body[0]^=1;
    return new Response(body);
  });
  await Promise.all(group.members.map(async hash=>{
    const result=await fetch(origin+jpg(hash));
    expect(sha(Buffer.from(await result.arrayBuffer()))).toBe(hash);
  }));
  expect(raw).toHaveBeenCalledTimes(group.members.length+1);
  expect(pathOf(raw.mock.calls[0][0])).toBe(group.path);
});
