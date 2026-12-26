import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it,vi} from 'vitest';
import {packAlternatives} from '../scripts/alternativeIndex';
import type {CanonData} from '../src/data/types';
import {alternativeLinks,variationFor} from '../src/repertory/alternatives';
import type {Repertory} from '../src/repertory/data';
import {pack} from '../src/simulation/journalCompression';
import {createJournal} from '../src/simulation/world';
import {forkStory} from '../src/simulation/story';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const book:Repertory=read('public/data/repertory.json');
const garden={places:read('data/canon/places.json'),characters:read('data/canon/characters.json'),
  editionCatalog:read('data/canon/editionCatalog.json'),manifest:read('public/scene-manifest.json')} as CanonData;
const key='daguanyuan.simulation.after80.v1.cheng120';
const wait={timeout:4000,interval:5};
function storage(){
  const items=new Map([['daguanyuan.edition.v1','cheng120']]);
  const getItem=vi.fn((id:string)=>items.get(id)??null);
  const setItem=vi.fn((id:string,value:string)=>items.set(id,value));
  vi.stubGlobal('localStorage',{getItem,setItem});
  vi.stubGlobal('fetch',vi.fn(()=>{throw Error('Unexpected remote request');}));
  return {items,getItem,setItem};
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});

it('ships only the review-checked question and jump target in the walking index',async()=>{
  const links=packAlternatives(process.cwd());
  expect(links).toHaveLength(11);
  expect(links).toEqual(alternativeLinks(book));
  expect(links.map(v=>v.chapter)).toEqual(links.map(v=>v.chapter).sort((a,b)=>a-b));
  expect(Buffer.byteLength(JSON.stringify(links))).toBeLessThan(3000);
  for(const link of links)expect(Object.keys(link).sort()).toEqual(['after','chapter','question','sceneId']);
  vi.stubGlobal('__GARDEN_VARIATIONS__',links);
  storage();
  const {useAlternatives}=await import('../src/journey/StoryBridge');
  function Questions(){return useAlternatives().map(v=>v.sceneId).join(',');}
  expect(renderToStaticMarkup(createElement(Questions))).toBe(links.map(v=>v.sceneId).join(','));
  expect(fetch).not.toHaveBeenCalled();
});

it('checks the actual chapter and highlighted paragraph again when staging',()=>{
  const fork=book.fiction!.variations[0],scene=book.scenes.find(s=>s.id===fork.sceneId)!;
  expect(variationFor(book,scene)).toBe(fork);
  expect(variationFor(book,{...scene,chapterSha256:'0'.repeat(64)})).toBeUndefined();
  const changed=structuredClone(scene);
  changed.beats.find(b=>b.id===fork.after)!.highlight!.start++;
  expect(variationFor(book,changed)).toBeUndefined();
  expect(variationFor(book,{...scene,beats:scene.beats.slice(0,scene.beats.findIndex(b=>b.id===fork.after)+1)})).toBeUndefined();
});

it('reads the edition alone on entry, then validates the compressed journal before opening IF',async()=>{
  const {items,getItem,setItem}=storage();
  const journal=forkStory(createJournal(garden,'cheng120'),garden,'manuscript-97');
  items.set(key,'daguanyuan.gzip.v1,'+pack(JSON.stringify(journal)));
  const {useGarden}=await import('../src/state/store');
  useGarden.getState().setData(garden);
  const {useSimulation,useStoryHost}=await import('../src/simulation/entry');
  expect(useSimulation.getState()).toMatchObject({editionId:'cheng120',journal:null,open:false});
  expect(getItem).not.toHaveBeenCalledWith(key);
  expect(setItem).not.toHaveBeenCalled();
  expect(useStoryHost.getState().runtime).toBeUndefined();
  useSimulation.getState().openWorld('if');
  useSimulation.setState({accessToken:'updated',sceneReady:true});
  await vi.waitFor(()=>expect(useSimulation.getState().open).toBe(true),wait);
  const runtime=useStoryHost.getState().runtime!;
  expect(runtime.getState()).toBe(useSimulation.getState());
  expect(runtime.getState()).toMatchObject({editionId:'cheng120',sceneReady:true,accessToken:'updated',ifComposerOpen:false});
  expect(runtime.getState().journal?.if).toEqual(journal.if);
  runtime.getState().toggle();
  expect(useSimulation.getState().open).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});

it('cancels stale requests, shares the in-flight load and protects an invalid original',async()=>{
  const {items,setItem}=storage();
  items.set(key,'unreadable journal');
  const {useGarden}=await import('../src/state/store');
  useGarden.getState().setData(garden);
  const entry=await import('../src/simulation/entry');
  const stale=vi.fn(),latest=vi.fn();
  entry.requestStory(stale);
  entry.requestStory(latest);
  entry.cancelStory();
  await vi.waitFor(()=>expect(entry.useStoryHost.getState().panels).toBeDefined(),wait);
  expect(stale).not.toHaveBeenCalled();
  expect(latest).not.toHaveBeenCalled();
  expect(entry.useStoryHost.getState().runtime!.getState().storageNotice).not.toBe('');
  expect(setItem).not.toHaveBeenCalled();
  expect(items.get(key)).toBe('unreadable journal');
  expect(fetch).not.toHaveBeenCalled();
});

it('retries failed initialization and rechecks the reading limit when a preview becomes available',async()=>{
  storage();
  const {useGarden}=await import('../src/state/store');
  const entry=await import('../src/simulation/entry');
  const action=vi.fn();
  entry.requestStory(action);
  await vi.waitFor(()=>expect(entry.useStoryHost.getState().status).toBe('failed'),wait);
  expect(action).not.toHaveBeenCalled();
  expect(entry.useStoryHost.getState().runtime).toBeUndefined();
  useGarden.getState().setData(garden);
  const {showPreview}=await import('../src/journey/StoryBridge');
  entry.retryStory();
  showPreview('manuscript-97');
  useGarden.getState().setSpoiler(true,80);
  await vi.waitFor(()=>expect(entry.useStoryHost.getState().status).toBe('idle'),wait);
  expect(action).not.toHaveBeenCalled();
  expect(entry.useSimulation.getState().libraryOpen).toBe(false);
  useGarden.getState().setSpoiler(false);
  showPreview('manuscript-97');
  expect(entry.useSimulation.getState().libraryOpen).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
});
