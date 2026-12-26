import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {Group} from 'three';
import {DRACOLoader,GLTFLoader,type GLTFParser} from 'three-stdlib';
import {DownloadQueue,PublicAssetCache,readAsset} from '../src/loading/assetDelivery';
import {courtImages,courtLoads} from '../src/loading/courtImages';
import {configureBaseLoader} from '../src/loading/modelDelivery';
import delivery from '../config/runtime-delivery.json';

const origin='https://garden.test/';
const shell='models/overview-shell-fast.glb';
const fallback='models/overview-fast.glb';
const bytes=(path:string)=>new Uint8Array(readFileSync('public/'+path));
const pathOf=(r:Request)=>new URL(r.url).pathname.slice(1);
function deferred(){
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  return {pending,release};
}
afterEach(()=>{
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([2,3])('leaves a slot for an immediate click while ornamental GLBs are in flight (%i slots)',async limit=>{
  const q=new DownloadQueue(limit),gate=deferred();
  const extras=['sunwen-architecture-fast','sunwen-landscape-fast','overview-fast-accents','urban-context','vegetation/ground-cover'];
  const work=extras.map(name=>q.enqueue('models/'+name+'.glb',async()=>{
    await gate.pending;return new Response();
  }));
  expect(q.snapshot().active).toBe(limit-1);
  const court=q.enqueue('models/places-low/yihongyuan.glb',async()=>new Response('court'));
  expect(q.snapshot().active).toBe(limit);
  expect(await (await court).text()).toBe('court');
  const click=q.enqueue('data/repertory.json',async()=>new Response('play'));
  expect(await (await click).text()).toBe('play');
  gate.release();await Promise.all(work);
  expect(q.snapshot()).toEqual({active:0,running:[],pending:[]});
});

it('only borrows a third slot for the missing member of the opening trio',async()=>{
  const q=new DownloadQueue(2),gate=deferred();
  const wasm='draco/draco_decoder.wasm',wrapper='draco/draco_wasm_wrapper.js';
  const paths=[shell,wasm,wrapper];
  q.prepareOpening(paths);
  const get=(path:string)=>q.enqueue(path,async()=>{await gate.pending;return new Response()});
  const work=[get(shell),get(wrapper),get('data/repertory.json'),get('models/places-low/yihongyuan.glb')];
  expect(q.snapshot().active).toBe(2);
  work.push(get(wasm));
  expect(q.snapshot().running).toEqual([shell,wrapper,wasm]);
  expect(q.snapshot().pending).toHaveLength(2);
  gate.release();await Promise.all(work);
  expect(q.snapshot().active).toBe(0);
  const again=paths.map(get);
  expect(q.snapshot().active).toBe(2);
  await Promise.all(again);
});

it('keeps two slow-link slots when a user action or another asset is running',async()=>{
  const q=new DownloadQueue(2),gate=deferred();
  const paths=[shell,'draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js'];
  q.prepareOpening(paths);
  const work=['data/repertory.json',...paths].map(p=>q.enqueue(p,async()=>{await gate.pending;return new Response()}));
  expect(q.snapshot().active).toBe(2);
  gate.release();await Promise.all(work);
});

async function setup(saveData=false){
  const network=vi.fn(async(r:Request)=>new Response(bytes(pathOf(r))));
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('window',{fetch:network});
  vi.stubGlobal('navigator',{connection:{saveData}});
  vi.stubGlobal('caches',undefined);
  const d=await import('../src/loading/assetDelivery');
  d.installAssetDelivery();
  const {selectOverview}=await import('../src/loading/arrival');
  return {network,selectOverview,...d};
}

it('primes the requested garden and decoder once, including when the GLTF loader arrives after a diskless transfer',async()=>{
  const {network,selectOverview}=await setup();
  expect(network).not.toHaveBeenCalled();
  await Promise.all([selectOverview(),selectOverview()]);
  await vi.waitFor(()=>expect(network).toHaveBeenCalledTimes(3));
  const expected=[shell,'draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js'];
  expect(network.mock.calls.map(([r])=>pathOf(r))).toEqual(expected);
  await vi.waitFor(()=>expect((window as any).__gardenDownloads().active).toBe(0));
  for(const path of expected){
    const asset=await window.fetch(new Request(origin+path));
    expect(Buffer.from(await asset.arrayBuffer()).equals(bytes(path))).toBe(true);
  }
  expect(network).toHaveBeenCalledTimes(3);
});

it('does not prefetch when save-data is on',async()=>{
  const {network,selectOverview}=await setup(true);
  expect(await selectOverview()).toBe(shell);
  expect(network).not.toHaveBeenCalled();
  await window.fetch(origin+shell);
  expect(network).toHaveBeenCalledOnce();
});

it.each([true,false])('opens a direct performance without starting the garden and respects save-data=%s',async saveData=>{
  const {reserveStage,setURL}=await import('../src/repertory/resources');
  const {deliveryLoader}=await import('../src/loading/modelDelivery');
  const {installAssetDelivery}=await import('../src/loading/assetDelivery');
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('window',globalThis);
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('navigator',{connection:{saveData}});
  vi.stubGlobal('ProgressEvent',class extends Event{});
  vi.stubGlobal('Request',class extends Request{
    constructor(input:RequestInfo|URL,options?:RequestInit){
      super(typeof input==='string'?new URL(input,origin):input,options);
    }
  });
  const gate='models/playhouses/gate.glb',held=deferred();
  const network=vi.fn(async(r:Request)=>{
    const path=pathOf(r);
    if(path===gate)await held.pending;
    return new Response(bytes(path));
  });
  vi.stubGlobal('fetch',network);
  installAssetDelivery();
  const deliver=window.fetch;
  window.fetch=async(input,init)=>{
    const result=await deliver(input,init);
    if(!(input instanceof Request)||pathOf(input)!==gate)return result;
    // Keep the real cold transfer, skip starting an actual mesh worker.
    await result.arrayBuffer();
    return new Response('{"asset":{"version":"2.0"},"scenes":[{}]}');
  };
  const leave=reserveStage([setURL('gate')]);
  const decoder=deliveryLoader().dracoLoader as DRACOLoader&{decoderPending:Promise<void>|null;workerSourceURL?:string};
  try{
    await vi.waitFor(()=>expect(network).toHaveBeenCalledTimes(saveData?1:3));
    expect(network.mock.calls.map(([r])=>pathOf(r)).sort()).toEqual(
      saveData?[gate]:['draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js',gate]);
    if(!saveData){
      await decoder.decoderPending;
      expect(decoder.workerSourceURL).toBeTruthy();
    }
  }finally{
    held.release();
    await vi.waitFor(()=>expect((window as any).__gardenDownloads().active).toBe(0));
    leave();
    if(decoder.workerSourceURL)URL.revokeObjectURL(decoder.workerSourceURL);
  }
});

it('lets the consumer leave an in-progress prime immediately',async()=>{
  const {network,selectOverview}=await setup();
  const held=deferred();
  network.mockImplementationOnce(async r=>{
    await held.pending;return new Response(bytes(pathOf(r)));
  });
  await selectOverview();
  const c=new AbortController();
  const request=window.fetch(origin+shell,{signal:c.signal});
  c.abort('changed');
  await expect(request).rejects.toBe('changed');
  held.release();
  await Promise.all(['draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js'].map(k=>window.fetch(origin+k)));
  await vi.waitFor(()=>expect((window as any).__gardenDownloads().active).toBe(0));
  expect(network).toHaveBeenCalledTimes(3);
});

it('bounds cache lookup delay even when CacheStorage.open never returns',async()=>{
  vi.useFakeTimers();
  const cache=new PublicAssetCache(undefined,{open:()=>new Promise(()=>{})} as unknown as CacheStorage);
  const key=origin+fallback;
  const has=cache.has(key),hit=cache.get(key);
  await vi.advanceTimersByTimeAsync(260);
  expect(await has).toBe(false);
  expect(await hit).toBeNull();
  // Subsequent reads need not incur another storage wait in this session.
  expect(await cache.get(key)).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

it('does not hold up a cache hit for unrelated obsolete cache cleanup',async()=>{
  const remove=deferred();
  const cache=new PublicAssetCache(undefined,{
    open:async()=>({match:async()=>new Response('hot')}),
    keys:async()=>['daguanyuan.assets.old'],delete:()=>remove.pending,
  } as unknown as CacheStorage);
  expect(await (await cache.get(origin+'data.json'))?.text()).toBe('hot');
  remove.release();
});

it('joins a pending write and recovers from an invalid recorded byte count',async()=>{
  const path='data/routes.json',entry=delivery.entries[path];
  const key=origin+path+'?v='+entry.sha256.slice(0,20);
  let existing:Response|undefined=new Response('old',{headers:{'x-garden-bytes':'3'}});
  const blocked=deferred(),remove=vi.fn(async()=>{existing=undefined});
  const cache=new PublicAssetCache(undefined,{keys:async()=>[],open:async()=>({
    keys:async()=>[],match:async()=>existing?.clone(),delete:remove,
    put:async(_key:string,r:Response)=>{await blocked.pending;existing=r},
  })} as unknown as CacheStorage);
  const request=new Request(key);
  const raw=vi.fn(async()=>new Response(bytes(path)));
  const current=await readAsset(request,entry,raw,cache);
  expect(remove).toHaveBeenCalledExactlyOnceWith(key);
  // Re-enter while the write is still suspended past the disk timeout.
  // Only the immutable verified bytes should be shared, never one stream.
  vi.useFakeTimers();
  const later=Promise.all([readAsset(request,entry,raw,cache),readAsset(request,entry,raw,cache)]);
  await vi.advanceTimersByTimeAsync(500);
  expect(await cache.has(key)).toBe(true);
  const [next,third]=await later;
  expect(await Promise.all([next.text(),third.text()])).toEqual(Array(2).fill(await current.text()));
  blocked.release();
  expect(raw).toHaveBeenCalledOnce();
});

it.each(['places/fast','places-low/fast','sunwen-fast'])('closes an abandoned private bitmap from %s before or after the parser finishes',folder=>{
  class Pixel{close=vi.fn()}
  vi.stubGlobal('ImageBitmap',Pixel);
  const url='./models/'+folder+'/xiaoxiangguan.glb';
  for(const before of [true,false]){
    let resolve!:(result:object)=>void;
    const loader={load:(_path:string,done:typeof resolve)=>{resolve=done}} as unknown as GLTFLoader;
    courtLoads.track(loader);
    loader.load(url,()=>{});
    const parser={
      options:{path:url.slice(0,url.lastIndexOf('/')+1)},
      textureLoader:{isImageBitmapLoader:true},
      parse:(done:typeof resolve)=>done({scene:new Group()}),
    } as unknown as GLTFParser;
    const pixel=new Pixel();
    courtImages(parser)!(pixel);
    if(before)courtLoads.clear(url);
    parser.parse(resolve,()=>{});
    if(!before)expect(pixel.close).not.toHaveBeenCalled();
    courtLoads.clear(url);
    expect(pixel.close).toHaveBeenCalledOnce();
  }
});

it.each([[8,4,4],[4,4,2],[2,1,1]])('limits decoder heaps on %i GiB devices and releases only idle workers (limit %i)',async(memory,limit,expected)=>{
  vi.useFakeTimers();
  vi.stubGlobal('navigator',{deviceMemory:memory});
  class WorkerStub extends EventTarget {
    postMessage=vi.fn();
    terminate=vi.fn();
  }
  vi.stubGlobal('Worker',WorkerStub);
  const decoder=new DRACOLoader().setWorkerLimit(limit) as DRACOLoader&{
    workerPool:WorkerStub[];_getWorker:(id:number,cost:number)=>Promise<WorkerStub>;
    _releaseTask:(worker:WorkerStub,id:number)=>void;decoderPending:Promise<void>;
  };
  const loader=new GLTFLoader().setDRACOLoader(decoder);
  configureBaseLoader(loader);
  await loader.parseAsync(JSON.stringify({asset:{version:'2.0'},scenes:[{}]}),'');
  const prepared=decoder.decoderPending=Promise.resolve();
  const acquire=(id:number)=>decoder._getWorker(id,5);
  const original=await Promise.all([1,2,3,4].map(acquire));
  const pool=[...decoder.workerPool];
  expect(pool).toHaveLength(expected);
  original.forEach((worker,i)=>decoder._releaseTask(worker,i+1));
  await vi.advanceTimersByTimeAsync(89000);
  const busy=await acquire(5);
  await vi.advanceTimersByTimeAsync(95000);
  for(const worker of pool)expect(worker.terminate).not.toHaveBeenCalled();
  decoder._releaseTask(busy,5);
  await vi.advanceTimersByTimeAsync(90000);
  for(const worker of pool)expect(worker.terminate).toHaveBeenCalledOnce();
  expect(decoder.workerPool).toHaveLength(0);
  const next=await acquire(6);
  expect(pool).not.toContain(next);
  expect(decoder.decoderPending).toBe(prepared);
  decoder._releaseTask(next,6);
  decoder.dispose();
  await vi.runAllTimersAsync();
  expect(next.terminate).toHaveBeenCalledOnce();
});
