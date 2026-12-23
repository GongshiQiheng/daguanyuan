import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {afterEach,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import delivery from '../config/runtime-delivery.json';
import {DownloadQueue,installAssetDelivery,onModelInterrupted,prioritizeAsset,PublicAssetCache,readAsset,versionAsset} from '../src/loading/assetDelivery';
import {DetailResources,zoneRetryKey} from '../src/scene/detailResources';

afterEach(()=>{
 prioritizeAsset();onModelInterrupted(()=>{});
 vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();
});

it('can start with storage access blocked and an older AbortSignal',async()=>{
 vi.stubGlobal('caches',undefined);
 Object.defineProperty(globalThis,'caches',{configurable:true,get:()=>{throw new DOMException('Storage disabled','SecurityError');}});
 const cache=new PublicAssetCache();
 const request=new Request('https://garden.test/preview');
 Object.defineProperties(request.signal,{throwIfAborted:{value:undefined},reason:{value:undefined}});
 const entry={bytes:2,sha256:createHash('sha256').update('ok').digest('hex')};
 const fetcher=vi.fn(async()=>new Response('ok'));
 expect(await (await readAsset(request,entry,fetcher,cache)).text()).toBe('ok');
 Object.defineProperty(request.signal,'aborted',{value:true});
 await expect(readAsset(request,entry,fetcher,cache)).rejects.toMatchObject({name:'AbortError'});
 expect(fetcher).toHaveBeenCalledOnce();
});

it('revisits A through the actual Three FileLoader after switching to B with all slots occupied',async()=>{
 const a='models/places-low/fast/xiaoxiangguan.glb',b='models/places-low/yihongyuan.glb';
 const busy=Object.keys(delivery.entries).filter(k=>k.startsWith('textures/')&&k.endsWith('.webp')).slice(0,3);
 const releases:Array<()=>void>=[];
 const requests:string[]=[];
 const raw=async(request:Request)=>{
  const path=new URL(request.url).pathname.slice(1);
  requests.push(path);
  if(busy.includes(path))await new Promise<void>(resolve=>releases.push(resolve));
  return new Response(new Uint8Array(readFileSync('public/'+path)));
 };
 vi.stubGlobal('location',{href:'https://garden.test/'});
 vi.stubGlobal('ProgressEvent',class {constructor(public type:string){}});
 vi.stubGlobal('navigator',{});
 vi.stubGlobal('window',{fetch:raw});
 const clear=vi.fn();onModelInterrupted(clear);
 installAssetDelivery();vi.stubGlobal('fetch',window.fetch);
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(versionAsset);
 const loader=new THREE.FileLoader(manager).setResponseType('arraybuffer');
 const downloads=busy.map(path=>window.fetch('/'+path));
 await vi.waitFor(()=>expect(releases).toHaveLength(3));
 prioritizeAsset(a);
 const first=loader.loadAsync('/'+a).catch(e=>e.name);
 prioritizeAsset(b);
 // Advancing one UI turn must detach the previous FileLoader callbacks,
 // even before any blocking network request finishes.
 await new Promise(resolve=>setTimeout(resolve,0));
 prioritizeAsset(a);
 const next=loader.loadAsync('/'+a).catch(e=>e.name);
 releases.forEach(fn=>fn());await Promise.all(downloads);
 expect(await first).toBe('AbortError');
 expect(clear).toHaveBeenCalledWith(a);
 expect(await next).toBeInstanceOf(ArrayBuffer);
 expect(requests.filter(x=>x===a)).toHaveLength(1);
});

it('rejects queued and running requests immediately without exceeding the slot limit',async()=>{
 const queue=new DownloadQueue(1),a=new AbortController(),b=new AbortController();
 let finish!:(r:Response)=>void;
 const active=queue.enqueue('a',()=>new Promise(r=>{finish=r;}),a.signal);
 const stale=vi.fn();
 const waiting=queue.enqueue('b',stale,b.signal);
 b.abort();a.abort();
 await expect(waiting).rejects.toMatchObject({name:'AbortError'});
 await expect(active).rejects.toMatchObject({name:'AbortError'});
 const fresh=queue.enqueue('a',async()=>new Response('fresh'));
 expect(queue.snapshot()).toEqual({active:1,running:['a'],pending:['a']});
 finish(new Response('stale'));
 expect(await (await fresh).text()).toBe('fresh');
 expect(stale).not.toHaveBeenCalled();
 expect(queue.snapshot().active).toBe(0);
});

it('interrupts retry backoff instead of occupying a mobile download slot',async()=>{
 vi.useFakeTimers();
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 const controller=new AbortController(),request=new Request('https://garden.test/a',{signal:controller.signal});
 const fetcher=vi.fn(async()=>new Response('',{status:503}));
 const work=readAsset(request,{bytes:1,sha256:'unused'},fetcher,new PublicAssetCache());
 await vi.advanceTimersByTimeAsync(0);
 expect(fetcher).toHaveBeenCalledTimes(1);
 controller.abort();
 await expect(work).rejects.toMatchObject({name:'AbortError'});
 expect(vi.getTimerCount()).toBe(0);
});

function detail(){
 const map=new THREE.Texture(),mat=new THREE.MeshStandardMaterial({map});
 const geo=new THREE.BoxGeometry(),root=new THREE.Group();
 root.add(new THREE.Mesh(geo,mat),new THREE.Mesh(geo,mat));
 const disposed=[map,geo,mat].map(item=>vi.spyOn(item,'dispose'));
 return {root,disposals:()=>disposed.map(report=>report.mock.calls.length)};
}

it('retires the right decoded object after a same-URL retry and preserves the replacement',async()=>{
 const clear=vi.fn(),cache=new DetailResources(clear);
 const old=detail(),fresh=detail();
 const detach=cache.retain('a',old.root,2);
 cache.invalidate('a');
 const remove=cache.retain('a',fresh.root,2);
 expect(old.disposals()).toEqual([0,0,0]);
 detach();await Promise.resolve();
 expect(old.disposals()).toEqual([1,1,1]);
 expect(fresh.disposals()).toEqual([0,0,0]);
 expect(clear.mock.calls).toEqual([['a']]);
 remove();
 for(const url of ['b','c'])cache.retain(url,detail().root,2)();
 await Promise.resolve();
 expect(fresh.disposals()).toEqual([1,1,1]);
 expect(clear.mock.calls).toEqual([['a'],['a']]);
});

it('frees a reset sector only when both architecture and planting release that generation',async()=>{
 const clear=vi.fn(),cache=new DetailResources(clear),old=detail(),fresh=detail();
 const url='models/sunwen-fast/xiaoxiangguan.glb';
 const releaseArt=cache.retain(url,old.root,2),releasePlants=cache.retain(url,old.root,2);
 // A full reset clears useGLTF directly and can install a new object under
 // the same URL while one of the deferred layers still uses its old object.
 const releaseFresh=cache.retain(url,fresh.root,2);
 releaseArt();await Promise.resolve();
 expect(old.disposals()).toEqual([0,0,0]);
 releasePlants();await Promise.resolve();
 expect(old.disposals()).toEqual([1,1,1]);
 expect(clear).not.toHaveBeenCalled();
 expect(cache.snapshot()).toEqual({size:1,active:1,pending:0,urls:[url]});
 releaseFresh();await Promise.resolve();
 cache.resize(0);
 expect(fresh.disposals()).toEqual([1,1,1]);
 expect(clear.mock.calls).toEqual([[url]]);
});

it('shrinks immediately while counting active objects and distinct reservations',async()=>{
 const clear=vi.fn(),cache=new DetailResources(clear);
 const first=detail(),second=detail();
 cache.retain('a',first.root)();
 const detach=cache.retain('b',second.root),detachAgain=cache.retain('b',second.root);
 const release=cache.reserve('c'),releaseAgain=cache.reserve('c');
 expect(cache.snapshot()).toEqual({size:2,active:1,pending:1,urls:['a','b']});
 cache.resize(0);
 expect(cache.snapshot()).toEqual({size:1,active:1,pending:1,urls:['b']});
 expect(first.disposals()).toEqual([1,1,1]);
 detach();release();await Promise.resolve();
 expect(cache.snapshot()).toEqual({size:1,active:1,pending:1,urls:['b']});
 detachAgain();releaseAgain();await Promise.resolve();
 expect(cache.snapshot()).toEqual({size:0,active:0,pending:0,urls:[]});
 expect(second.disposals()).toEqual([1,1,1]);
});

it('drops uncommitted detail keys but protects a strict-mode replay and active LRU entries',async()=>{
 const clear=vi.fn(),cache=new DetailResources(clear);
 cache.reserve('uncommitted')();
 cache.reserve('a')();const release=cache.reserve('a');
 await Promise.resolve();
 expect(clear.mock.calls).toEqual([['uncommitted']]);
 const first=detail();
 cache.retain('a',first.root,1)();
 const releaseB=cache.retain('b',detail().root,1);
 await Promise.resolve();
 expect(first.disposals()).toEqual([0,0,0]);
 release();await Promise.resolve();
 expect(first.disposals()).toEqual([1,1,1]);
 expect(clear.mock.calls).toEqual([['uncommitted'],['a']]);
 releaseB();
});

it('retries a single failed sector, global mesh or ground texture group in a relative build',()=>{
 const key=(url:string)=>zoneRetryKey(new Error('Could not load ./'+url+': 503'),'./','next');
 const sector='models/sunwen-fast/xiaoxiangguan.glb';
 expect(key(sector)).toBe('./'+sector);
 for(const layer of ['architecture','landscape']){
  const mesh='models/sunwen-'+layer+'-fast.glb';
  expect(key(mesh)).toBe('./'+mesh);
 }
 expect(key('textures/ground/garden-ground.webp')).toBe('ground');
 expect(key('textures/landscape-light-low.webp')).toBe('ground');
});

it('ships ground receivers only in shared layers, never in detail or finish GLBs',()=>{
 const parts=Object.keys(delivery.entries).filter(path=>/^models\/places(?:-low)?\/.+\.glb$/.test(path));
 expect(parts.length).toBeGreaterThanOrEqual(30);
 for(const part of parts){
  const blob=readFileSync('public/'+part);
  type Material={name?:string;extras?:{sunwenRole?:string;sunwenSurface?:{role:string}}};
  const {materials}=JSON.parse(blob.subarray(20,20+blob.readUInt32LE(12)).toString()) as {materials:Material[]};
  expect(materials.length,part).toBeGreaterThan(0);
  const roles=materials.map(m=>m.extras?.sunwenRole??m.extras?.sunwenSurface?.role??m.name);
  expect(roles,part).not.toContain('earth');
  expect(roles,part).not.toContain('Sunwen21_Root_Surface');
 }
});
