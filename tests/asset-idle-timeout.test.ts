import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {installAssetDelivery,PublicAssetCache,readAsset} from '../src/loading/assetDelivery';
import {fetchJson} from '../src/providers/fetchJson';

const url='https://garden.test/models/example.glb';
const entry={bytes:4,sha256:createHash('sha256').update('1234').digest('hex')};
const encode=(s:string)=>new TextEncoder().encode(s);
afterEach(()=>{
 vi.useRealTimers();
 vi.restoreAllMocks();
 vi.unstubAllGlobals();
});

it('finishes a multi-minute download in one request when decoded bytes keep arriving',async()=>{
 vi.useFakeTimers();
 const cache=new PublicAssetCache();
 const put=vi.spyOn(cache,'put');
 let stream!:ReadableStreamDefaultController<Uint8Array>;
 const raw=vi.fn(async()=>{
  await new Promise(resolve=>setTimeout(resolve,60000));
  return new Response(new ReadableStream<Uint8Array>({start(c){stream=c;}}),
   {headers:{'Content-Length':'2','Content-Encoding':'br'}});
 });
 const work=readAsset(new Request(url),entry,raw,cache);
 await vi.advanceTimersByTimeAsync(60000);
 for(const digit of '1234'){
  await vi.advanceTimersByTimeAsync(70000);
  expect(put).not.toHaveBeenCalled();
  stream.enqueue(encode(digit));
 }
 stream.close();
 const result=await work;
 expect(result.headers.get('Content-Length')).toBe('4');
 expect(result.headers.has('Content-Encoding')).toBe(false);
 expect(await result.text()).toBe('1234');
 expect(raw).toHaveBeenCalledOnce();
 expect(put).toHaveBeenCalledOnce();
 expect(vi.getTimerCount()).toBe(0);
});

it('cancels stalled readers, including streams emitting empty chunks, and bounds retries',async()=>{
 vi.useFakeTimers();
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 const cache=new PublicAssetCache();
 const put=vi.spyOn(cache,'put'),cancel=vi.fn();
 const raw=vi.fn(async()=>new Response(new ReadableStream<Uint8Array>({
  start(c){c.enqueue(encode('1'));setTimeout(()=>c.enqueue(encode('')),80);},
  cancel,
 })));
 const work=expect(readAsset(new Request(url),entry,raw,cache,100)).rejects.toMatchObject({name:'TimeoutError'});
 await vi.advanceTimersByTimeAsync(101);
 expect(cancel).toHaveBeenCalledOnce();
 await vi.runAllTimersAsync();
 await work;
 expect(raw).toHaveBeenCalledTimes(3);
 expect(cancel).toHaveBeenCalledTimes(3);
 expect(put).not.toHaveBeenCalled();
 expect(vi.getTimerCount()).toBe(0);
});

it('immediately releases an abandoned body without caching or retrying it',async()=>{
 vi.useFakeTimers();
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 const cache=new PublicAssetCache(),controller=new AbortController();
 const put=vi.spyOn(cache,'put'),cancel=vi.fn();
 const raw=vi.fn(async()=>new Response(new ReadableStream<Uint8Array>({
  start(c){c.enqueue(encode('12'));},cancel,
 })));
 const work=readAsset(new Request(url,{signal:controller.signal}),entry,raw,cache);
 await vi.advanceTimersByTimeAsync(1);
 controller.abort('left');
 await expect(work).rejects.toBe('left');
 expect(cancel).toHaveBeenCalledWith('left');
 expect(raw).toHaveBeenCalledOnce();
 expect(put).not.toHaveBeenCalled();
 expect(vi.getTimerCount()).toBe(0);
});

it('rejects oversized and truncated bodies and supports the arrayBuffer fallback',async()=>{
 vi.useFakeTimers();
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 const cache=new PublicAssetCache();
 const put=vi.spyOn(cache,'put'),cancel=vi.fn();
 const fallback=new Response('1234');
 Object.defineProperty(fallback,'body',{value:null});
 const raw=vi.fn().mockResolvedValueOnce(new Response(new ReadableStream<Uint8Array>({
  start(c){c.enqueue(encode('12345'));},cancel,
 }))).mockResolvedValueOnce(new Response('123')).mockResolvedValueOnce(fallback);
 const work=readAsset(new Request(url),entry,raw,cache,100);
 await vi.runAllTimersAsync();
 expect(await (await work).text()).toBe('1234');
 expect(cancel).toHaveBeenCalledOnce();
 expect(raw).toHaveBeenCalledTimes(3);
 expect(put).toHaveBeenCalledOnce();
});

it('does not time out queued canon JSON or multiply retries for managed requests',async()=>{
 vi.useFakeTimers();
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 vi.stubGlobal('location',{href:'https://garden.test/'});
 vi.stubGlobal('window',globalThis);
 vi.stubGlobal('navigator',{connection:{saveData:true}});
 let release!:()=>void;
 const busy=new Promise<void>(resolve=>{release=resolve;});
 const raw=vi.fn(async(request:Request)=>{
  const path=new URL(request.url).pathname;
  if(path==='/data/places.json')return new Response('',{status:503});
  await busy;
  return new Response(new Uint8Array(readFileSync('public'+path)));
 });
 vi.stubGlobal('fetch',raw);
 installAssetDelivery();
 const active=[fetch('/data/routes.json'),fetch('/data/relations.json')];
 const canon=fetchJson('/data/repertory.json');
 await vi.advanceTimersByTimeAsync(55000);
 expect(raw).toHaveBeenCalledTimes(2);
 release();
 await Promise.all(active);
 expect(await canon).toEqual(JSON.parse(readFileSync('public/data/repertory.json','utf8')));
 expect(raw).toHaveBeenCalledTimes(3);
 raw.mockClear();
 const failed=expect(fetchJson('/data/places.json')).rejects.toThrow('轻量阅读');
 await vi.runAllTimersAsync();
 await failed;
 expect(raw).toHaveBeenCalledTimes(3);
 expect(vi.getTimerCount()).toBe(0);
});

it('serves a verified warm model once while all slots are busy, and respects cancellation',async()=>{
 vi.resetModules();
 const {cachedAssetAvailable,versionAsset,installAssetDelivery}=await import('../src/loading/assetDelivery');
 const model='models/overview-fast.glb',location='https://garden.test/';
 vi.stubGlobal('location',{href:location});
 vi.stubGlobal('window',globalThis);
 vi.stubGlobal('navigator',{connection:{saveData:true}});
 const key=versionAsset(model);
 expect(key).toMatch(/\?v=[a-f0-9]{20}$/);
 let resume!:()=>void;
 const held=new Promise<void>(resolve=>{resume=resolve;});
 const raw=vi.fn(async(request:Request)=>{
  await held;
  return new Response(new Uint8Array(readFileSync('public'+new URL(request.url).pathname)));
 });
 const cache={
  keys:vi.fn(async(_url?:string)=>[new Request(location+model+'?v=old')]),
  match:vi.fn(async(url:string)=>url===key?new Response('warm'):undefined),
  put:vi.fn(),
 };
 vi.stubGlobal('caches',{open:async()=>cache,keys:async()=>[]});
 vi.stubGlobal('fetch',raw);
 expect(await cachedAssetAvailable(model)).toBe(false);
 installAssetDelivery();
 expect(await cachedAssetAvailable(model)).toBe(false);
 cache.keys.mockResolvedValue([new Request(key)]);
 expect(await cachedAssetAvailable(model)).toBe(true);
 expect(cache.keys).toHaveBeenLastCalledWith(key);
 expect(await cachedAssetAvailable('https://other.test/'+model)).toBe(false);
 expect(await cachedAssetAvailable('/api/simulation/config')).toBe(false);
 cache.keys.mockRejectedValueOnce(Error('blocked'));
 expect(await cachedAssetAvailable(model)).toBe(false);
 expect(cache.match).not.toHaveBeenCalled();
 expect(raw).not.toHaveBeenCalled();

 const active=[fetch('/data/routes.json'),fetch('/data/relations.json')];
 await vi.waitFor(()=>expect(raw).toHaveBeenCalledTimes(2));
 const queue=()=>(window as any).__gardenDownloads();
 const warm=[fetch('/'+model),fetch('/'+model)];
 expect(await Promise.all(warm.map(async r=>(await r).text()))).toEqual(['warm','warm']);
 expect(cache.match.mock.calls.filter(([url])=>url===key)).toHaveLength(1);
 expect(queue()).toMatchObject({active:2,pending:[]});
 const controller=new AbortController();
 const cancelled=fetch('/'+model,{signal:controller.signal});
 controller.abort('left');
 await expect(cancelled).rejects.toBe('left');
 expect(queue()).toMatchObject({active:2,pending:[]});
 resume();
 await Promise.all(active);
 expect(raw).toHaveBeenCalledTimes(2);
});
