import {readFileSync} from 'node:fs';
import {brotliCompressSync,constants} from 'node:zlib';
import {afterEach,describe,expect,it,vi} from 'vitest';
import source from '../config/runtime-delivery.json';
import {packFirstVisit,splitDelivery} from '../scripts/packFirstVisit';
import {deliveryScope,restoreMaps,deferredIndex,fullIndexPath,type AssetIndex} from '../src/loading/firstDelivery';

const {home,cast,maps}=splitDelivery(source);
const packed=packFirstVisit(process.cwd());
const version=(path:string)=>(source.entries as AssetIndex)[path].sha256.slice(0,20);
const origin='https://garden.test/';
const old='models/characters/daiyu-low.glb';
const indexURL=origin+fullIndexPath+'?v='+packed.home.entries[fullIndexPath].sha256.slice(0,20);
const asset=(path:string)=>new Response(new Uint8Array(readFileSync('public/'+path)));
const fullSize=(value:unknown)=>brotliCompressSync(JSON.stringify(value),
  {params:{[constants.BROTLI_PARAM_QUALITY]:8}}).length;

async function production(){
  vi.stubGlobal('__GARDEN_SPLIT__',true);
  vi.stubGlobal('__GARDEN_OPENING_INDEX__',packed.home);
  vi.stubGlobal('__GARDEN_SHARED_MAPS__',maps);
  vi.stubGlobal('__GARDEN_CAST_INDEX__',cast);
  return import('../src/loading/assetDelivery');
}

function start(d:typeof import('../src/loading/assetDelivery'),raw:(request:Request)=>Promise<Response>){
  vi.stubGlobal('location',{href:origin});
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('caches',undefined);
  d.installAssetDelivery();
}

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('first-visit index',()=>{
  it('leaves the same revision and all documents, thumbnail URLs, layered courts and decoder versions available immediately',()=>{
    expect(home.revision).toBe(source.revision);
    expect(fullSize(home)).toBeLessThan(fullSize(source)/3);
    for(const path of Object.keys(source.entries)){
      if(/^(?:data\/|draco\/|models\/(?:overview|places|characters-stream\/portraits))/.test(path))
        expect(home.entries[path],path).toEqual((source.entries as AssetIndex)[path]);
    }
    expect(deliveryScope('models/new-location.glb')).toBe('entry');
    expect(deliveryScope('textures/unknown.webp')).toBe('entry');
  });
  it('restores every model and texture digest and byte count exactly without mutating the source',async()=>{
    const loaded={...home.entries,...cast};
    restoreMaps(loaded,maps);
    const read=vi.fn(async()=>Response.json(source));
    const load=deferredIndex(home.revision,loaded,read);
    for(const path of Object.keys(source.entries)){
      if(deliveryScope(path)==='archive')expect(loaded[path]).toBeUndefined();
      else expect(loaded[path],path).toEqual((source.entries as AssetIndex)[path]);
    }
    expect(await load(old)).toBe(true);
    expect(loaded).toEqual(source.entries);
    expect(home.entries['models/characters-stream/daiyu-low.glb']).toBeUndefined();
    expect(cast['models/characters-stream/daiyu-low.glb']).toBeDefined();
    expect(cast['models/playhouses/gate.glb']).toBeDefined();
    expect(await load('constructor')).toBe(false);
    expect(await load('models/characters/unknown.glb')).toBe(false);
    expect(read).toHaveBeenCalledOnce();
  });
  it('rejects a changed texture that still has another image’s digest in its filename',()=>{
    const sha256='0'.repeat(64);
    const path='textures/shared/'+sha256+'.jpg';
    expect(()=>splitDelivery({revision:'old',entries:{[path]:{bytes:1,sha256:'1'.repeat(64)}}})).toThrow('content-addressed');
  });
  it('uses the already-loaded modules for registered maps and roles and the full index only for the old model',async()=>{
    const raw=vi.fn(async(request:Request)=>asset(new URL(request.url).pathname.slice(1)));
    const d=await production();
    const actor='models/characters-stream/daiyu-low.glb';
    const jpg='textures/shared/'+maps.find(row=>row[2]==='jpg')![0]+'.jpg';
    expect(d.deliveryEntries[actor]).toBeUndefined();
    expect(d.deliveryEntries[jpg]).toBeUndefined();
    await import('../src/loading/courtTextures');
    expect(d.deliveryEntries[jpg]).toBeDefined();
    expect(d.deliveryEntries[actor]).toBeUndefined();
    await import('../src/loading/threeDelivery');
    expect(d.deliveryEntries[actor]).toBeDefined();
    start(d,raw);
    for(const path of [jpg,actor,'models/overview-shell-fast.glb']){
      const value=await window.fetch(path);
      expect(value.ok).toBe(true);
      expect(raw.mock.calls.at(-1)![0].url).toBe(origin+path+'?v='+version(path));
    }
    expect(raw).toHaveBeenCalledTimes(3);
    const value=await window.fetch(old);
    expect(value.ok).toBe(true);
    expect(raw).toHaveBeenCalledTimes(5);
    expect(raw.mock.calls[3][0].url).toBe(indexURL);
    expect(d.deliveryEntries[old]).toEqual(source.entries[old]);
    expect(raw.mock.calls.at(-1)![0].url).toBe(origin+old+'?v='+version(old));
  });
  it('never mixes revisions, then permits a clean retry after the matching index returns',async()=>{
    const target={...home.entries};
    const read=vi.fn().mockResolvedValueOnce(Response.json({...source,revision:'different'}))
      .mockResolvedValueOnce(asset(fullIndexPath));
    const load=deferredIndex(home.revision,target,read);
    await expect(load(old)).rejects.toThrow('版本');
    expect(target).toEqual(home.entries);
    expect(await load(old)).toBe(true);
    expect(target).toEqual(source.entries);
  });
  it('keeps warm entries readable by URL without opening deferred model bodies on the first write',async()=>{
    const d=await production();
    const disk=new Map<string,{key:Request;value:Response}>();
    const cache={
      keys:async()=>Array.from(disk.values(),entry=>entry.key),
      put:async(key:Request,value:Response)=>disk.set(key.url,{key,value}),
      match:vi.fn(async(url:string)=>disk.get(url)?.value.clone()),
      delete:async(url:string)=>disk.delete(url),
    };
    const store={open:async()=>cache,keys:async()=>[]} as unknown as CacheStorage;
    const first=origin+old+'?v='+version(old);
    const second=origin+'models/characters-stream/test.glb?v=old';
    const previous=new d.PublicAssetCache(8,store);
    await previous.put(first,new Response('1234'),4);
    await previous.put(second,new Response('5678'),4);
    const next=new d.PublicAssetCache(8,store);
    await next.put(origin+'data/test.json',new Response('abcd'),4);
    expect(cache.match).not.toHaveBeenCalled();
    expect(disk.has(first)).toBe(false);
    expect(await (await next.get(second))?.text()).toBe('5678');
  });
  it('bounds reads of headerless keys from older websites and evicts in the original disk order',async()=>{
    const d=await production();
    const keys=Array.from({length:9},(_,i)=>new Request(origin+'models/characters/test-'+i+'.glb?v=old'));
    let active=0,peak=0;
    const cache={
      keys:async()=>keys,
      put:vi.fn(),
      match:vi.fn(async()=>{
        active++;
        peak=Math.max(peak,active);
        await Promise.resolve();
        active--;
        return new Response('12',{headers:{'x-garden-bytes':'2'}});
      }),
      delete:vi.fn(async(_url:string)=>true),
    };
    const store={open:async()=>cache,keys:async()=>[]} as unknown as CacheStorage;
    await new d.PublicAssetCache(18,store).put(origin+'data/test.json',new Response('1234'),4);
    expect(cache.match).toHaveBeenCalledTimes(keys.length);
    expect(peak).toBe(4);
    expect(cache.delete.mock.calls.map(([url])=>url)).toEqual(keys.slice(0,2).map(key=>key.url));
    expect(cache.put).toHaveBeenCalledOnce();
  });
  it('shares one on-demand lookup, retries a truncated index and same-size wrong digest, and detaches an aborted reader',async()=>{
    vi.spyOn(console,'warn').mockImplementation(()=>{});
    const raw=vi.fn(async(request:Request)=>asset(new URL(request.url).pathname.slice(1)));
    const bytes=readFileSync('public/'+fullIndexPath,'utf8');
    const corrupt=bytes.replace(source.entries[old].sha256,'0'.repeat(64));
    expect(corrupt.length).toBe(bytes.length);
    raw.mockResolvedValueOnce(new Response(bytes.slice(0,-1))).mockResolvedValueOnce(new Response(corrupt));
    const d=await production();
    start(d,raw);
    const controller=new AbortController();
    const cancelled=window.fetch(old,{signal:controller.signal});
    const next=window.fetch(old);
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({name:'AbortError'});
    expect(d.deliveryEntries[old]).toBeUndefined();
    expect((await next).ok).toBe(true);
    expect(raw.mock.calls.map(([req])=>req.url)).toEqual([indexURL,indexURL,indexURL,origin+old+'?v='+version(old)]);
    expect(d.deliveryEntries[old]).toEqual(source.entries[old]);
  });
});
