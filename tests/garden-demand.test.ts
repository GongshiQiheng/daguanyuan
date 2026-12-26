import {afterEach,expect,it,vi} from 'vitest';
import {DownloadQueue} from '../src/loading/assetDelivery';

const roads='models/sunwen-landscape-fast.glb',walls='models/sunwen-architecture-fast.glb';
const accents='models/overview-fast-accents.glb',street='models/urban-context.glb';
const trees='models/vegetation/ground-cover.glb',near='models/sunwen-fast/dicuiting.glb';
const first='models/characters-stream/daiyu-low.glb',next='models/characters-stream/baoyu-low.glb';
function hold(){
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  const read=vi.fn(async()=>{await pending;return new Response()});
  return {read,release};
}
afterEach(()=>{
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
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
