import {readFileSync} from 'node:fs';
import {FileLoader,LoadingManager} from 'three';
import {afterEach,expect,it,vi} from 'vitest';
import {DownloadQueue,prioritizeAsset as selectCourt} from '../src/loading/assetDelivery';

const roads='models/sunwen-landscape-fast.glb',walls='models/sunwen-architecture-fast.glb';
const accents='models/overview-fast-accents.glb',street='models/urban-context.glb';
const trees='models/vegetation/ground-cover.glb',near='models/sunwen-fast/dicuiting.glb';
const first='models/characters-stream/daiyu-low.glb',next='models/characters-stream/baoyu-low.glb';
const tower='models/places/fast/daguanlou.glb',bamboo='models/places-low/fast/xiaoxiangguan.glb';
const finish=(path:string)=>path.replace('.glb','-finish.glb');
const payload=(path:string)=>new Uint8Array(readFileSync('public/'+path));
function hold(){
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  const read=vi.fn(async()=>{await pending;return new Response()});
  return {read,release};
}
afterEach(()=>{
  selectCourt();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([true,false])('lets the cast and their textures precede the requested finish (performing=%s)',async performing=>{
  const queue=new DownloadQueue(3),actors=hold(),detail=hold();
  const wardrobe='textures/characters-shared/robe.webp';
  queue.setGardenDemand({performing});
  selectCourt(tower,finish(tower));
  const roof=queue.enqueue(finish(tower),detail.read);
  const leave=queue.reserveModel(first)!;
  const cast=queue.enqueue(first,actors.read),costume=queue.enqueue(wardrobe,actors.read);
  await Promise.resolve();
  expect(queue.snapshot().running).toEqual([first,wardrobe]);
  expect(detail.read).not.toHaveBeenCalled();
  actors.release();await Promise.all([cast,costume]);leave();
  expect(detail.read).toHaveBeenCalledOnce();
  detail.release();await roof;
});

it('keeps a slow-link slot for a different courtyard when a finish or a sector is running',async()=>{
  const queue=new DownloadQueue(2),held=hold();
  const old=queue.enqueue(finish(bamboo),held.read);
  await Promise.resolve();
  const zone=queue.enqueue(near,held.read);
  expect(queue.snapshot().running).toEqual([finish(bamboo)]);
  const building=queue.enqueue(tower,held.read);
  expect(queue.snapshot().running).toEqual([finish(bamboo),tower]);
  held.release();await Promise.all([old,zone,building]);
});

it('reopens only the walking destination’s required finish and roads at full priority',async()=>{
  const queue=new DownloadQueue(2),held=hold();
  queue.setGardenDemand({covered:true});
  const work=[finish(bamboo),roads,finish(tower),near].map(path=>queue.enqueue(path,held.read));
  expect(held.read).not.toHaveBeenCalled();
  queue.setGardenDemand({walking:'xiaoxiangguan',conserve:true});
  expect(queue.snapshot().running).toEqual([finish(bamboo),roads]);
  held.release();await Promise.all(work);
});

it('allows an ordinary return to the same finish to use verified bytes while the network is saturated',async()=>{
  const queue=new DownloadQueue(2),held=hold();
  const busy=[first,next].map(path=>queue.enqueue(path,held.read));
  const fresh=vi.fn(async()=>new Response('network'));
  const cached=queue.enqueue(finish(tower),fresh,undefined,true,Promise.resolve(new Response('warm')));
  expect(await (await cached).text()).toBe('warm');
  expect(fresh).not.toHaveBeenCalled();
  held.release();await Promise.all(busy);
});

async function courts(raw:(request:Request)=>Promise<Response>){
  vi.stubGlobal('location',{href:'https://garden.test/'});
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('navigator',{connection:{effectiveType:'3g'}});
  vi.stubGlobal('caches',undefined);
  vi.stubGlobal('ProgressEvent',class extends Event{});
  const {onModelInterrupted,installAssetDelivery,prioritizeAsset,versionAsset}=await import('../src/loading/assetDelivery');
  const clear=vi.fn();
  onModelInterrupted(clear);
  installAssetDelivery();
  vi.stubGlobal('fetch',window.fetch);
  const loader=new FileLoader(new LoadingManager().setURLModifier(versionAsset)).setResponseType('arraybuffer');
  return {prioritizeAsset,clear,loader};
}

it('rejoins the same Three FileLoader operation when A→B→A happens in one turn',async()=>{
  const held=hold();
  const raw=vi.fn(async(_request:Request)=>{await held.read();return new Response(payload(bamboo))});
  const {prioritizeAsset,clear,loader}=await courts(raw);
  prioritizeAsset(bamboo);
  const before=loader.loadAsync('/'+bamboo);
  await vi.waitFor(()=>expect(raw).toHaveBeenCalledOnce());
  prioritizeAsset(tower);
  prioritizeAsset(bamboo);
  const after=loader.loadAsync('/'+bamboo);
  await new Promise(resolve=>setTimeout(resolve,0));
  held.release();
  for(const response of await Promise.all([before,after]))expect(response).toBeInstanceOf(ArrayBuffer);
  expect(raw).toHaveBeenCalledOnce();
  expect(raw.mock.calls[0][0].signal.aborted).toBe(false);
  expect(clear).not.toHaveBeenCalled();
});

it('does not start a stale building when a network slot opens before cancellation runs',async()=>{
  const held=hold(),raw=vi.fn(async(request:Request)=>{
    await held.read();
    return new Response(payload(new URL(request.url).pathname.slice(1)));
  });
  const {prioritizeAsset,clear,loader}=await courts(raw);
  const busy=[fetch('/data/routes.json'),fetch('/data/relations.json')];
  prioritizeAsset(tower);
  const cancelled=expect(loader.loadAsync('/'+tower)).rejects.toMatchObject({name:'AbortError'});
  prioritizeAsset(bamboo);
  held.release();
  await Promise.all([...busy,cancelled]);
  expect(clear).toHaveBeenCalledExactlyOnceWith(tower);
  expect(raw).toHaveBeenCalledTimes(2);
});

it('stops the abandoned finish body before the next chunk, without a retry or a poisoned return',async()=>{
  const stop=vi.fn(),path=finish(bamboo);
  const raw=vi.fn(async(_request:Request)=>new Response(payload(path)));
  raw.mockImplementationOnce(async()=>new Response(new ReadableStream({
    start(controller){controller.enqueue(new Uint8Array([1]))},
    cancel:stop,
  })));
  vi.spyOn(console,'warn').mockImplementation(()=>{});
  const {prioritizeAsset,clear,loader}=await courts(raw);
  prioritizeAsset(bamboo,path);
  const stale=expect(loader.loadAsync('/'+path)).rejects.toMatchObject({name:'AbortError'});
  await vi.waitFor(()=>expect((window as any).__gardenFetchPhases['/'+path].phase).toBe('body'));
  prioritizeAsset(tower,finish(tower));
  await stale;
  expect(stop).toHaveBeenCalledOnce();
  expect(clear).toHaveBeenCalledExactlyOnceWith(path);
  prioritizeAsset(bamboo,path);
  const restored=await loader.loadAsync('/'+path);
  expect(restored).toBeInstanceOf(ArrayBuffer);
  expect((restored as ArrayBuffer).byteLength).toBe(payload(path).byteLength);
  expect(raw).toHaveBeenCalledTimes(2);
});

it('pauses only queued scenery behind the book and keeps an active transfer and its dependencies alive',async()=>{
  const queue=new DownloadQueue(2),held=hold(),extras=hold(),cancel=new AbortController();
  const active=queue.enqueue(trees,held.read);
  queue.setGardenDemand({covered:true});
  const waiting=queue.enqueue(roads,extras.read);
  const sector=queue.enqueue(near,extras.read,cancel.signal);
  const cancelled=expect(sector).rejects.toMatchObject({name:'AbortError'});
  for(const path of ['draco/draco_decoder.wasm','data/repertory.json',first,'models/places/dicuiting.glb','textures/shared/existing.jpg','assets/court-existing.bin']){
    const result=await queue.enqueue(path,async()=>new Response(path));
    expect(await result.text()).toBe(path);
  }
  cancel.abort();await cancelled;
  expect(queue.snapshot()).toEqual({active:1,running:[trees],pending:[roads]});
  held.release();await active;
  expect(extras.read).not.toHaveBeenCalled();
  queue.setGardenDemand({});
  expect(extras.read).toHaveBeenCalledOnce();
  extras.release();await waiting;
});

it('uses both slow-link slots for a walk and promotes the street only on the entrance route',async()=>{
  const queue=new DownloadQueue(2),held=hold();
  queue.setGardenDemand({covered:true});
  const work=[accents,roads,near,walls,street,trees].map(path=>queue.enqueue(path,held.read));
  expect(held.read).not.toHaveBeenCalled();
  queue.setGardenDemand({walking:'dicuiting',conserve:true});
  expect(queue.snapshot().running).toEqual([walls,near]);
  for(const path of [roads,walls,near,accents])expect(queue.background(path)).toBe(false);
  expect(queue.background(street)).toBe(true);
  queue.setGardenDemand({walking:'daguanyuan_gate'});
  expect(queue.background(street)).toBe(false);
  expect(queue.background(trees)).toBe(true);
  held.release();await Promise.all(work);
});

it.each([{performing:true},{conserve:true}])('leaves room for both the stage and an actor under %j',async demand=>{
  const queue=new DownloadQueue(3),held=hold();
  queue.setGardenDemand(demand);
  const extras=[roads,trees,accents,street].map(path=>queue.enqueue(path,held.read));
  expect(queue.snapshot().active).toBe(1);
  const actor=queue.enqueue(first,held.read),stage=queue.enqueue('models/playhouses/gate.glb',held.read);
  expect(queue.snapshot().running).toEqual([roads,first,'models/playhouses/gate.glb']);
  held.release();await Promise.all([...extras,actor,stage]);
});

it('promotes an already queued preview when the current shot joins the same FileLoader request',async()=>{
  const queue=new DownloadQueue(2),held=hold();
  const leaveFirst=queue.reserveModel(first,true)!,leaveNext=queue.reserveModel(next,true)!;
  const preview=queue.enqueue(first,held.read,undefined,true);
  const pending=queue.enqueue(next,held.read,undefined,true);
  expect(queue.snapshot().running).toEqual([first]);
  const join=queue.reserveModel(next)!;
  expect(queue.snapshot().running).toEqual([first,next]);
  leaveNext();join();leaveFirst();
  held.release();await Promise.all([preview,pending]);
  expect(queue.snapshot().active).toBe(0);
});

it('keeps at most one speculative actor even after leaving a shot and drops unstarted requests',async()=>{
  vi.useFakeTimers();
  const queue=new DownloadQueue(3),held=hold();
  const leaveFirst=queue.reserveModel(first,true)!;
  const preview=queue.enqueue(first,held.read,undefined,true);
  leaveFirst();
  const leaveNext=queue.reserveModel(next,true)!;
  const pending=queue.enqueue(next,held.read,undefined,true);
  const cancelled=expect(pending).rejects.toMatchObject({name:'AbortError'});
  leaveNext();
  await vi.runAllTimersAsync();await cancelled;
  expect(held.read).toHaveBeenCalledOnce();
  held.release();await preview;
});

it('does not open the disk cache or dispatch scenery to GLB parsers behind the book',async()=>{
  const origin='https://garden.test/',raw=vi.fn();
  const match=vi.fn(async()=>new Response('cached'));
  const open=vi.fn(async()=>({match}));
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('navigator',{connection:{effectiveType:'3g'}});
  vi.stubGlobal('caches',{open,keys:async()=>[]});
  const {installAssetDelivery,setGardenDemand,versionAsset}=await import('../src/loading/assetDelivery');
  installAssetDelivery();
  setGardenDemand({covered:true});
  const pending=window.fetch(origin+accents);
  await Promise.resolve();
  expect(open).not.toHaveBeenCalled();
  expect((window as any).__gardenDownloads()).toEqual({active:0,running:[],pending:[accents]});
  setGardenDemand({walking:'dicuiting'});
  expect(await (await pending).text()).toBe('cached');
  expect(match).toHaveBeenCalledWith(versionAsset(accents));
  expect(raw).not.toHaveBeenCalled();
});
