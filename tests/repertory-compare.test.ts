import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import {compareChapter,comparisonSource,matchesChapter} from '../src/repertory/compare';
import type {Repertory} from '../src/repertory/data';
import {closeReplay,useReplay} from '../src/repertory/navigation';
import {allowedRepertory,firstScene} from '../src/repertory/reading';
import {prepareContinuation} from '../src/simulation/continuation';
import {reviewSchema} from '../src/simulation/continuationTypes';
import type {Journal} from '../src/simulation/types';
import {createJournal,currentWorld,forkWorld,readJournal} from '../src/simulation/world';
import {approvedReview} from './review-fixture';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const book:Repertory=read('data/canon/repertory.json');
const chapters=read('data/canon/corpus/manifest.json').chapters;
const data=Object.fromEntries([
  ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
  ['manifest',read('public/scene-manifest.json')],
]) as unknown as CanonData;
function source(chapter:number){
  const {title,sha256}=chapters[chapter-1];
  return {chapter,title,sha256,sourceEdition:book.sourceEdition};
}
// Reproduce the bounded excerpt history kept by the editor. Do not call any
// generation provider or add shots to the previously reviewed snapshots.
function fixture(chapter=81,count=1){
  const j=prepareContinuation(createJournal(data,'cheng120'),data,'',80);
  for(let n=chapter-count+1;n<=chapter;n++){
    const snapshot=structuredClone(j.main.snapshots.at(-1)!);
    const w=snapshot.worldState,c=w.continuation!;
    w.tick++;
    w.storyChapter=c.playbackChapter=n;
    c.sequence=n-80;
    c.episodes.push({number:c.sequence,sourceChapter:source(n),review:reviewSchema.parse(approvedReview()),title:'本机剧目测试'+n,
      narrative:'只在本机保存的样例段落。'.repeat(22),causality:'仅用于测试本回对读入口。'});
    c.episodes=c.episodes.slice(-3);
    j.main.snapshots.push(snapshot);
    j.main.cursor++;
  }
  return readJournal(JSON.stringify(j),data);
}
const episode=(j:Journal)=>currentWorld(j).continuation!.episodes.at(-1)!;
const open=(j:Journal,limit:number|null=null)=>{
  const world=currentWorld(j),number=episode(j).number;
  return compareChapter(()=>comparisonSource(j,world,number,limit),new AbortController().signal);
};
const answer=(input:string)=>{
  if(input.endsWith('data/repertory.json'))return Response.json(book);
  const chapter=input.match(/data\/corpus\/chapters\/(\d{3})\.txt$/)?.[1];
  if(!chapter)throw Error('Unexpected request '+input);
  return new Response(readFileSync('data/canon/corpus/chapters/'+chapter+'.txt','utf8'));
};
function mockPublicFiles(){
  const fetch=vi.fn(async(input:string)=>answer(input));
  vi.stubGlobal('fetch',fetch);
  return fetch;
}
beforeEach(()=>{vi.resetModules();closeReplay()});
afterEach(()=>{vi.unstubAllGlobals();closeReplay()});

describe('public comparison of a reviewed Cheng main episode',()=>{
  it('uses no network for local eligibility and accepts episodes without shots, including older entries',()=>{
    const fetch=mockPublicFiles();
    const j=fixture(84,4),world=currentWorld(j);
    expect(episode(j).shots).toBeUndefined();
    expect(comparisonSource(j,world,1,null)).toBeUndefined();
    expect(comparisonSource(j,world,2,82)).toEqual(source(82));
    expect(comparisonSource(j,world,3,82)).toBeUndefined();
    expect(comparisonSource(j,world,4,null)).toEqual(source(84));
    expect(comparisonSource(j,structuredClone(world),4,84)).toBeUndefined();
    j.main.cursor=2;
    expect(comparisonSource(j,world,4,null)).toBeUndefined();
    expect(comparisonSource(j,currentWorld(j),4,null)).toBeUndefined();
    expect(comparisonSource(j,currentWorld(j),2,null)).toEqual(source(82));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('requires the visible and originating snapshots to agree without bypassing a prior review',()=>{
    const j=fixture(82,2),world=currentWorld(j);
    expect(comparisonSource(j,world,1,81)).toEqual(source(81));
    const previous=j.main.snapshots[1].worldState.continuation!.episodes[0];
    previous.review!.approved=false;
    expect(comparisonSource(j,world,1,81)).toBeUndefined();
    previous.review!.approved=true;
    previous.narrative+='旧稿';
    expect(comparisonSource(j,world,1,81)).toBeUndefined();
    j.main.snapshots.splice(1,1);j.main.cursor--;
    expect(comparisonSource(j,world,1,81)).toBeUndefined();
    expect(comparisonSource(j,world,2,82)).toEqual(source(82));
  });

  it('excludes inherited episodes even if the IF has exactly the same source and sequence',async()=>{
    const fetch=mockPublicFiles();
    const j=forkWorld(fixture(),{type:'world',field:'jia_family_finance',value:40},'本地假设');
    expect(await open(j)).toBe('stale');
    expect(fetch).not.toHaveBeenCalled();
    j.active='main';
    expect(comparisonSource(j,currentWorld(j),1,null)).toEqual(source(81));
  });

  it.each<[string,(j:Journal)=>void]>([
    ['free edition',j=>{j.editionId='original80'}],
    ['alternate continuation',j=>{j.editionId='guiyou108'}],
    ['wrong world edition',j=>{currentWorld(j).editionId='guiyou108'}],
    ['branch identity',j=>{currentWorld(j).worldId=j.main.uid='if:1'}],
    ['wrong world branch',j=>{currentWorld(j).branchId='if'}],
    ['wrong origin',j=>{currentWorld(j).continuation!.source.through=79}],
    ['private import',j=>{currentWorld(j).continuation!.source.imported=true}],
    ['wrong playback cursor',j=>{currentWorld(j).continuation!.playbackChapter=82}],
    ['wrong world chapter',j=>{currentWorld(j).storyChapter=82}],
    ['off-by-one source',j=>{episode(j).sourceChapter=source(82)}],
    ['missing attribution',j=>{delete episode(j).sourceChapter}],
    ['missing hash',j=>{Reflect.deleteProperty(episode(j).sourceChapter!,'sha256')}],
    ['invalid hash',j=>{episode(j).sourceChapter!.sha256='corrupt'}],
    ['missing title',j=>{episode(j).sourceChapter!.title=' '}],
    ['private source',j=>{episode(j).sourceChapter!.sourceEdition='user-pdf-guiyou108'}],
    ['absent review',j=>{delete episode(j).review}],
    ['unapproved review',j=>{episode(j).review!.approved=false}],
    ['unresolved issue',j=>{episode(j).review!.issues=['未解决']}],
    ['missing check',j=>{episode(j).review!.checks.pop()}],
    ['repeated check',j=>{episode(j).review!.checks[1]=episode(j).review!.checks[0]}],
    ['blocked check',j=>{episode(j).review!.checks[0].status='blocked'}],
    ['blank evidence',j=>{episode(j).review!.checks[0].evidence=' '}],
    ['duplicate sequence',j=>{currentWorld(j).continuation!.episodes.push(episode(j))}],
  ])('refuses %s before looking up any public files',async(_,change)=>{
    const fetch=mockPublicFiles(),j=fixture();
    change(j);
    expect(await open(j)).toBe('stale');
    expect(fetch).not.toHaveBeenCalled();
    expect(useReplay.getState().request).toBeNull();
  });

  it('matches the entire sequence for each chapter, not only the first entry',()=>{
    for(let chapter=81;chapter<=120;chapter++){
      const item=source(chapter);
      expect(matchesChapter(book,item)).toBe(true);
      const scenes=book.scenes.filter(s=>s.chapter===chapter);
      const start=book.scenes.indexOf(scenes[0]);
      expect(book.scenes.slice(start,start+scenes.length)).toEqual(scenes);
      expect(firstScene(allowedRepertory(book,chapter),{chapter})).toEqual(scenes[0]);
    }
    const changed=structuredClone(book);
    const scenes=changed.scenes.filter(s=>s.chapter===97);
    expect(scenes.length).toBeGreaterThan(1);
    scenes[1].chapterSha256='a'.repeat(64);
    expect(matchesChapter(changed,source(97))).toBe(false);
    scenes[1].chapterSha256=scenes[0].chapterSha256;
    scenes[1].editionId='original80';
    expect(matchesChapter(changed,source(97))).toBe(false);
    expect(matchesChapter({...book,scenes:[]},source(97))).toBe(false);
  });

  it('loads only the public catalogue and selected chapter, then uses cached checks without changing the journal',async()=>{
    const fetch=mockPublicFiles(),j=fixture(97),initial=JSON.stringify(j);
    expect(await open(j,96)).toBe('stale');
    expect(fetch).not.toHaveBeenCalled();
    expect(await open(j,97)).toBe('opened');
    expect(useReplay.getState().request).toEqual({chapter:97});
    closeReplay();
    expect(await open(j)).toBe('opened');
    expect(fetch.mock.calls.map(([path])=>path.replace(/^.*data\//,''))).toEqual(['repertory.json','corpus/chapters/097.txt']);
    expect(JSON.stringify(j)).toBe(initial);
  });

  it('rejects wrong hashes before reading text, and wrong full headings before navigation',async()=>{
    const fetch=mockPublicFiles(),j=fixture();
    episode(j).sourceChapter!.sha256=source(82).sha256;
    expect(await open(j)).toBe('mismatch');
    expect(fetch).toHaveBeenCalledTimes(1);
    episode(j).sourceChapter=source(81);
    episode(j).sourceChapter!.title+='异文';
    expect(await open(j)).toBe('mismatch');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(useReplay.getState().request).toBeNull();
  });

  it('can retry after either read failed and never caches a failed job',async()=>{
    const fetch=mockPublicFiles(),j=fixture(120);
    fetch.mockResolvedValueOnce(new Response('',{status:404}));
    await expect(open(j)).rejects.toThrow();
    fetch.mockImplementationOnce(async url=>answer(url)).mockResolvedValueOnce(new Response('',{status:404}));
    await expect(open(j)).rejects.toThrow();
    expect(useReplay.getState().request).toBeNull();
    expect(await open(j)).toBe('opened');
    expect(useReplay.getState().request).toEqual({chapter:120});
  });

  it.each(['limit','snapshot','review','source','branch','cancel'])('stops after a mid-load change of %s',async(change)=>{
    const fetch=mockPublicFiles(),j=fixture(98,2),world=currentWorld(j);
    const controller=new AbortController();
    let limit=98;
    fetch.mockImplementation(async url=>{
      if(url.endsWith('.txt')){
        if(change==='limit')limit=97;
        if(change==='snapshot')j.main.cursor--;
        if(change==='review')episode(j).review!.approved=false;
        if(change==='source')episode(j).sourceChapter!.sha256=source(97).sha256;
        if(change==='branch')j.active='if';
        if(change==='cancel')controller.abort();
      }
      return answer(url);
    });
    expect(await compareChapter(()=>comparisonSource(j,world,18,limit),controller.signal)).toBe('stale');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(useReplay.getState().request).toBeNull();
  });
});
