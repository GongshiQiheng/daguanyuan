import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {packGardenZone} from '../scripts/packGardenZones';
import {decodeGardenZone} from '../src/scene/zoneGeometry';

// Keep the real worker adapter and sector codec, substituting only Vite's
// inline browser Worker constructor in the Node test environment.
vi.mock('../src/scene/zoneWorker?worker&inline',()=>({
  default:class {constructor(){return new Worker('local-zone-worker')}},
}));

const origin='https://garden.test/';
const model='models/sunwen-fast/daguanyuan_gate.glb';
const other='models/sunwen-fast/dicuiting.glb';
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const original=new Uint8Array(readFileSync('public/'+model));
const packed=await packGardenZone(original);
const expanded=decodeGardenZone(packed,sha(original));
const packet={path:'assets/garden-zone-gate-'+sha(packed).slice(0,20)+'.bin',bytes:packed.length,sha256:sha(packed)};
const body=(bytes:Uint8Array)=>new Response(new Uint8Array(bytes));
const corrupt=()=>{const bytes=packed.slice();bytes[bytes.length-1]^=1;return bytes};
const pathOf=(request:Request)=>new URL(request.url).pathname.slice(1);
const urlOf=(request:Request|string)=>typeof request==='string'?request:request.url;
const digest=async(response:Response)=>sha(new Uint8Array(await response.arrayBuffer()));
afterEach(()=>{
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

async function install(mode:'ok'|'stuck'|'failed'|'none'='ok'){
  const raw=vi.fn(async(request:Request)=>body(pathOf(request)===packet.path?packed:original));
  const stored=new Map<string,Response>();
  const cache={
    keys:async()=>[...stored.keys()].map(url=>new Request(url)),
    match:async(key:Request|string)=>stored.get(urlOf(key))?.clone(),
    put:async(key:Request|string,response:Response)=>{stored.set(urlOf(key),response)},
    delete:async(key:Request|string)=>stored.delete(urlOf(key)),
  };
  const posted=vi.fn(),closed=vi.fn();
  class ZoneWorker{
    onmessage!:(e:{data:ArrayBuffer|null})=>void;
    terminate=closed;
    postMessage(input:{packet:Uint8Array;expectedSHA:string},transfer:ArrayBuffer[]){
      const data=structuredClone(input,{transfer});
      posted(data.expectedSHA);
      if(mode==='stuck')return;
      queueMicrotask(()=>this.onmessage({data:mode==='failed'?null:decodeGardenZone(data.packet,data.expectedSHA)}));
    }
  }
  vi.stubGlobal('Worker',mode==='none'?undefined:ZoneWorker);
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('navigator',{connection:{effectiveType:'3g'}});
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('caches',{keys:async()=>[],open:async()=>cache});
  vi.stubGlobal('__GARDEN_ZONES__',{[model]:packet});
  const delivery=await import('../src/loading/assetDelivery');
  delivery.installAssetDelivery();
  await import('../src/loading/zonePackets');
  vi.stubGlobal('fetch',window.fetch);
  delivery.prioritizeAsset(model);
  return {...delivery,raw,stored,posted,closed,queue:()=>(window as any).__gardenDownloads()};
}

it('keeps a verified earlier GLB without requesting the new packet or creating a worker',async()=>{
  const {raw,stored,posted,versionAsset}=await install();
  stored.set(versionAsset(model),body(original));
  expect(await digest(await fetch(origin+model))).toBe(sha(original));
  expect(raw).not.toHaveBeenCalled();
  expect(posted).not.toHaveBeenCalled();
});

it.each(['overview-fast-accents','sunwen-architecture-fast','sunwen-landscape-fast','urban-context'])(
  'retains the original scenery priority of %s through a packet transfer',async name=>{
    const path='models/'+name+'.glb',source=readFileSync('public/'+path);
    const binary=await packGardenZone(source);
    const file={path:'assets/garden-zone-'+name+'-'+sha(binary).slice(0,20)+'.bin',bytes:binary.length,sha256:sha(binary)};
    const {raw,setGardenDemand,queue,posted}=await install();
    const {registerZonePackets}=await import('../src/loading/zonePackets');
    registerZonePackets({[path]:file});
    raw.mockResolvedValueOnce(body(binary));
    setGardenDemand({covered:true});
    const pending=fetch(origin+path);
    await Promise.resolve();
    expect(queue().pending).toEqual([path]);
    expect(raw).not.toHaveBeenCalled();
    setGardenDemand({walking:'daguanyuan_gate'});
    expect(await digest(await pending)).toBe(sha(new Uint8Array(decodeGardenZone(binary,sha(source)))));
    expect(posted).toHaveBeenCalledExactlyOnceWith(sha(source));
    expect(raw.mock.calls.map(([r])=>pathOf(r))).toEqual([file.path]);
  },
);

it('uses one original URL slot for both layers, persists only the checked packet and decodes a warm return',async()=>{
  const {setGardenDemand,queue,raw,stored,posted,closed,versionAsset}=await install();
  setGardenDemand({covered:true});
  const architecture=fetch(origin+model),landscape=fetch(origin+model);
  await Promise.resolve();
  expect(queue()).toEqual({active:0,pending:[model],running:[]});
  expect(raw).not.toHaveBeenCalled();
  setGardenDemand({walking:'daguanyuan_gate'});
  expect(queue().running).toEqual([model]);
  const results=await Promise.all([architecture,landscape]);
  for(const result of results){
    expect(result.headers.get('Content-Type')).toBe('model/gltf-binary');
    expect(result.headers.get('Content-Length')).toBe(String(expanded.byteLength));
    expect(await digest(result)).toBe(sha(new Uint8Array(expanded)));
  }
  expect(posted).toHaveBeenCalledExactlyOnceWith(sha(original));
  expect(closed).toHaveBeenCalledOnce();
  const key=versionAsset(packet.path);
  await vi.waitFor(()=>expect([...stored.keys()]).toEqual([key]));
  expect(await digest(stored.get(key)!.clone())).toBe(packet.sha256);
  expect(await digest(await fetch(origin+model))).toBe(sha(new Uint8Array(expanded)));
  expect(posted).toHaveBeenCalledTimes(2);
  expect(raw).toHaveBeenCalledOnce();
  expect(raw.mock.calls[0][0].url).toBe(key);
  expect(stored.has(versionAsset(model))).toBe(false);
});

it.each(['corrupt','missing','failed','none'] as const)('falls back once to the exact source on %s',async reason=>{
  const {raw,stored,versionAsset,posted}=await install(reason==='failed'||reason==='none'?reason:'ok');
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  if(reason==='corrupt')raw.mockResolvedValueOnce(body(corrupt()));
  if(reason==='missing')raw.mockResolvedValueOnce(new Response('missing',{status:404}));
  expect(await digest(await fetch(origin+model))).toBe(sha(original));
  const expected=reason==='none'?[model]:[packet.path,model];
  expect(raw.mock.calls.map(([request])=>pathOf(request))).toEqual(expected);
  expect(posted).toHaveBeenCalledTimes(reason==='failed'?1:0);
  const key=versionAsset(model);
  await vi.waitFor(()=>expect(stored.has(key)).toBe(true));
  expect(await digest(stored.get(key)!.clone())).toBe(sha(original));
  expect(await digest(await fetch(origin+model))).toBe(sha(original));
  expect(raw).toHaveBeenCalledTimes(expected.length);
});

it('evicts a same-length corrupt disk packet before handing anything to the worker',async()=>{
  const {raw,stored,versionAsset,posted}=await install();
  const key=versionAsset(packet.path);
  stored.set(key,body(corrupt()));
  expect(await digest(await fetch(origin+model))).toBe(sha(original));
  expect(stored.has(key)).toBe(false);
  expect(posted).not.toHaveBeenCalled();
  expect(raw.mock.calls.map(([r])=>pathOf(r))).toEqual([model]);
});

it.each(['network','worker'] as const)('leaves a sector during %s without falling back or holding a slot',async phase=>{
  const {raw,prioritizeAsset,queue,posted,closed}=await install('stuck');
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  if(phase==='network')raw.mockImplementationOnce(request=>new Promise((_,reject)=>{
    request.signal.addEventListener('abort',()=>reject(request.signal.reason),{once:true});
  }));
  const cancelled=expect(fetch(origin+model)).rejects.toMatchObject({name:'AbortError'});
  await vi.waitFor(()=>expect(phase==='worker'?posted:raw).toHaveBeenCalledOnce());
  expect(queue().running).toEqual([model]);
  prioritizeAsset(other);
  await cancelled;
  await vi.waitFor(()=>expect(queue()).toEqual({active:0,pending:[],running:[]}));
  expect(raw.mock.calls.map(([r])=>pathOf(r))).toEqual([packet.path]);
  if(phase==='network')expect(raw.mock.calls[0][0].signal.aborted).toBe(true);
  else expect(closed).toHaveBeenCalledOnce();
});

it('recovers if a worker disappears without replying',async()=>{
  const {raw,posted,closed}=await install('stuck');
  vi.useFakeTimers();
  const pending=fetch(origin+model);
  await vi.waitFor(()=>expect(posted).toHaveBeenCalledOnce());
  await vi.advanceTimersByTimeAsync(30001);
  expect(await digest(await pending)).toBe(sha(original));
  expect(closed).toHaveBeenCalledOnce();
  expect(raw.mock.calls.map(([r])=>pathOf(r))).toEqual([packet.path,model]);
});
