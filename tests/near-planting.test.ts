import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {brotliCompressSync} from 'node:zlib';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it,vi} from 'vitest';
import delivery from '../config/runtime-delivery.json';
import {packCanon,packOpeningCanon} from '../scripts/canonBundle';
import {restoreBeds,unpackBeds,type OpeningManifest} from '../src/data/planting';
import {seasonalPlants} from '../src/scene/seasonPlanting';
import GardenAtlas from '../src/journey/GardenAtlas';

const raw=packCanon(process.cwd(),delivery.entries).source;
const {descriptor,source,planting}=packOpeningCanon(process.cwd(),delivery.entries);
const full=JSON.parse(raw.toString()),start=JSON.parse(source.toString()),beds=unpackBeds(JSON.parse(planting.source.toString()));
const view=(manifest:OpeningManifest)=>renderToStaticMarkup(createElement(GardenAtlas,{
  manifest,here:'xiaoxiangguan',trace:new Set<string>(),point:()=>{},
}));
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});

it('keeps every atlas and seasonal placement, then restores the exact eight checked documents',()=>{
  expect({...start,manifest:restoreBeds(start.manifest,beds)}).toEqual(full);
  expect(start.manifest.vegetation).toEqual(full.manifest.vegetation);
  expect(start.manifest.groundCover).toBeUndefined();
  expect(start.manifest.understory).toBeUndefined();
  expect(start.manifest.sunwenPlanting).toBeUndefined();
  expect(view(start.manifest)).toBe(view(full.manifest));
  for(const season of ['summer','spring','autumn','winter'] as const){
    expect(seasonalPlants(start.manifest,season)).toEqual(seasonalPlants(full.manifest,season));
  }
  for(const doc of [{source,descriptor},planting]){
    const sha=createHash('sha256').update(doc.source).digest('hex');
    expect(doc.descriptor).toMatchObject({bytes:doc.source.length,sha256:sha});
    expect(doc.descriptor.path).toContain(sha.slice(0,20));
  }
  const saving=brotliCompressSync(raw).length-brotliCompressSync(source).length;
  expect(saving).toBeGreaterThan(19000);
  expect(brotliCompressSync(planting.source).length).toBeLessThan(saving);
  const incomplete=JSON.parse(planting.source.toString());
  incomplete.understory.y.pop();
  expect(()=>unpackBeds(incomplete)).toThrow('不完整');
  expect(()=>restoreBeds(start.manifest,{...beds,groundCover:[]})).toThrow('园图');
  expect(()=>packOpeningCanon(process.cwd(),{...delivery.entries,'scene-manifest.json':{bytes:1,sha256:'old'}})).toThrow('scene-manifest.json');
});

async function site(fetcher:(path:string,signal:AbortSignal)=>Promise<Response>){
  const paths:string[]=[];
  const browser={fetch:async(request:Request)=>{
    const url=new URL(request.url),path=url.pathname.slice(1);
    paths.push(path);
    if(path===descriptor.path)return new Response(source.toString());
    return fetcher(path,request.signal);
  }};
  vi.stubGlobal('__GARDEN_CANON_BUNDLE__',descriptor);
  vi.stubGlobal('window',browser);
  vi.stubGlobal('location',new URL('https://garden.test/'));
  vi.stubGlobal('navigator',{});
  vi.stubGlobal('caches',undefined);
  const delivery=await import('../src/loading/assetDelivery');
  delivery.installAssetDelivery();
  vi.stubGlobal('fetch',browser.fetch);
  const {LocalCanonProvider}=await import('../src/providers/LocalCanonProvider');
  const data=await new LocalCanonProvider().load();
  expect(paths).toEqual([descriptor.path]);
  const provider=await import('../src/providers/nearPlanting');
  expect(delivery.isManagedAsset('/'+descriptor.planting.path)).toBe(true);
  expect(delivery.isManagedAsset('/scene-manifest.json')).toBe(true);
  expect(paths).toEqual([descriptor.path]);
  return {...provider,paths,manifest:data.manifest};
}

it('opens with one verified GET and requests the three close beds only on demand',async()=>{
  const {loadPlanting,readyPlanting,paths,manifest}=await site(async()=>new Response(planting.source.toString()));
  expect(readyPlanting(manifest)).toBeUndefined();
  const restored=await loadPlanting(manifest,new AbortController().signal);
  expect(restored).toEqual(full.manifest);
  expect(readyPlanting(manifest)).toBe(restored);
  expect(await loadPlanting(manifest,new AbortController().signal)).toBe(restored);
  expect(await loadPlanting(full.manifest,new AbortController().signal)).toBe(full.manifest);
  expect(paths).toEqual([descriptor.path,descriptor.planting.path]);
  expect(manifest).toEqual(start.manifest);
});

it('uses the verified original manifest as a fallback and keeps failures retryable',async()=>{
  let works=false;
  const {loadPlanting,readyPlanting,paths,manifest}=await site(async path=>
    works&&path==='scene-manifest.json'?new Response(readFileSync('public/scene-manifest.json','utf8')):new Response('',{status:404}));
  await expect(loadPlanting(manifest,new AbortController().signal)).rejects.toThrow();
  expect(readyPlanting(manifest)).toBeUndefined();
  works=true;
  expect(await loadPlanting(manifest,new AbortController().signal)).toEqual(full.manifest);
  expect(paths).toEqual([descriptor.path,descriptor.planting.path,'scene-manifest.json',descriptor.planting.path,'scene-manifest.json']);
});

it('cancels a departed view without falling back and retries the next visit',async()=>{
  let started=false;
  const {loadPlanting,readyPlanting,paths,manifest}=await site(async(_,signal)=>{
    if(started)return new Response(planting.source.toString());
    started=true;
    return new Promise<Response>((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  });
  const controller=new AbortController();
  const first=loadPlanting(manifest,controller.signal);
  await vi.waitFor(()=>expect(started).toBe(true));
  controller.abort('left');
  await expect(first).rejects.toBe('left');
  expect(readyPlanting(manifest)).toBeUndefined();
  expect(await loadPlanting(manifest,new AbortController().signal)).toEqual(full.manifest);
  expect(paths).toEqual([descriptor.path,descriptor.planting.path,descriptor.planting.path]);
});
