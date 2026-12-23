import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import index from '../data/canon/repertory-motifs.json';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
import {LocalCanonProvider} from '../src/providers/LocalCanonProvider';
import type {Place,Source} from '../src/data/types';
import {chapterSelection,chapterStarts,entranceLens,unseenVoice,previewLine} from '../src/repertory/readingChapter';
import {bookmarkKey,motifPath,previousPage,readBookmark,restorePath,savePage} from '../src/repertory/readingPath';

const book:Repertory={...JSON.parse(readFileSync('data/canon/repertory.json','utf8')),motifs:index.motifs};
const {scenes}=book;
const expected=(id:string)=>scenes.find(s=>s.id===id)!;
const poems=book.motifs!.find(m=>m.id==='poems')!;
const run={motif:poems,position:poems.nodes.findIndex(n=>n.beatId==='transcribe')};
const line=poems.nodes[run.position];
const path=motifPath(run,false);
const storage=new Map<string,string>();
function setup(){
  storage.clear();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)});
}
afterEach(()=>vi.unstubAllGlobals());

describe('turning the pages of the collated novel',()=>{
  it('starts each chapter once and distinguishes citations from paragraphs with a performance',()=>{
    const pages=chapterStarts(scenes);
    expect(pages.map(p=>p.chapter)).toEqual(Array.from({length:120},(_,i)=>i+1));
    expect(pages[36].id).toBe('original80.037.invitations');
    const selections=pages.map(p=>chapterSelection(scenes,p.chapter));
    expect(selections[58]).toEqual({scenes:1,shots:1,cited:2,marked:1});
    expect(selections.reduce((sum,s)=>sum+s.shots,0)).toBe(371);
    expect(selections.reduce((sum,s)=>sum+s.marked,0)).toBe(266);
    expect(selections.reduce((sum,s)=>sum+s.cited,0)).toBe(435);
    expect(chapterStarts(allowedRepertory(book,59).scenes)).toEqual(pages.slice(0,59));
    expect(chapterSelection(allowedRepertory(book,59).scenes,60)).toEqual({scenes:0,shots:0,cited:0,marked:0});
  });

  it('keeps courtyard descriptions behind the right chapter even before a place has an event',()=>{
    const places:Place[]=JSON.parse(readFileSync('data/canon/places.json','utf8'));
    const sources:Source[]=JSON.parse(readFileSync('data/canon/sources.json','utf8'));
    const thresholds:Record<string,number>={
      daguanyuan_gate:17,qujingtongyou:17,xiaoxiangguan:40,yihongyuan:23,hengwuyuan:40,
      qiushuangzhai:37,daoxiangcun:23,ouxiangxie:38,dicuiting:27,luxuean:49,tubishanzhuang:76,
      aojingxiguan:76,daguanlou:18,longcuian:41,nuanxiangwu:50,
    };
    for(const place of places){
      const chapter=thresholds[place.id];
      expect(chapter,place.id).toBeDefined();
      expect(LocalCanonProvider.placeDescription(place,sources,chapter-1)).not.toBe(place.description);
      expect(LocalCanonProvider.placeDescription(place,sources,chapter)).toBe(place.description);
      expect(LocalCanonProvider.placeDescription(place,sources,null)).toBe(place.description);
    }
    expect(LocalCanonProvider.placeDescription(places[0],[],120)).not.toBe(places[0].description);
  });

  it('lets the people at the rail and on the hillside hear the stranger first',()=>{
    const scene=expected('original80.076.miaoyu-arrives');
    const unseen=unseenVoice(scene.id,scene.beats[0].id);
    expect(unseen?.id).toBe('miaoyu');
    expect(scene.beats[0].voices).toContain(unseen!.id);
    expect(scene.beats.map(b=>previewLine(b,unseen)).join('')).not.toContain('妙玉');
    const appeared=unseenVoice(scene.id,scene.beats[1].id);
    expect(appeared).toBeUndefined();
    expect(previewLine(scene.beats[1],appeared)).toContain('妙玉');
    const hill=expected('original80.027.burial');
    expect(hill.beats.every(b=>unseenVoice(hill.id,b.id)?.id==='daiyu')).toBe(true);
    expect(unseenVoice('original80.028.revisit','moment')).toBeUndefined();
  });

  it('uses a group view only for a present onlooker whose own entry needs one',()=>{
    const snow=expected('original80.050.snow-hill');
    expect(entranceLens(snow,0,'wangxifeng')).toBe('wide');
    expect(entranceLens(snow,0)).toBe('director');
    expect(entranceLens(snow,0,'qingwen')).toBe('director');
    expect(entranceLens({...snow,beats:[{...snow.beats[0],actors:[]}]},0,'wangxifeng')).toBe('director');
  });
});

describe('returning to the right trail and second without persisting the catalogue',()=>{
  it('reconstructs every marked node using the current paragraph, even within the same scene',()=>{
    let n=0;
    for(const motif of book.motifs!)motif.nodes.forEach((node,position)=>{
      const page={motif,position};
      expect(restorePath(book,node,motifPath(page,false))).toEqual({run:page});
      expect(restorePath(book,node,motifPath(page,true))).toEqual({returnTo:page});
      n++;
    });
    expect(n).toBe(71);
    expect(restorePath(book,{...line,beatId:'timer'},path)).toEqual({returnTo:run});
    expect(restorePath(allowedRepertory(book,36),line,path)).toEqual({});
    const mismatched={...poems,nodes:[{...line,paragraphId:'obsolete'}]};
    expect(restorePath({...book,motifs:[mismatched]},line,path)).toEqual({});
    expect(restorePath(book,{...line,beatId:'obsolete'},path)).toEqual({});
  });

  it('restores a shared scene in the chosen trail even after trail reordering',()=>{
    const shot={sceneId:'original80.026.closed-door',beatId:'call-2'};
    const allowed=allowedRepertory(book,26);
    allowed.trails.reverse();
    const trail=(title:string)=>restorePath(allowed,shot,{kind:'trail',title}).trail;
    const love=trail('宝黛与金玉')!,maids=trail('丫鬟的一生')!;
    expect(love).not.toBe(maids);
    expect(allowed.trails[love].title).toBe('宝黛与金玉');
    expect(allowed.trails[maids].title).toBe('丫鬟的一生');
    expect(trail('女儿与诗社')).toBeUndefined();
    expect(restorePath(allowedRepertory(book,25),shot,{kind:'trail',title:'宝黛与金玉'})).toEqual({});
  });

  it('preserves old two-field marks and prefers stable shot identifiers on new marks',()=>{
    setup();
    savePage(line.sceneId,4,line.beatId);
    expect(JSON.parse(storage.get(bookmarkKey)!)).toEqual({scene:line.sceneId,index:4});
    expect(previousPage(book,readBookmark())?.index).toBe(4);
    savePage(line.sceneId,2,line.beatId,path,2530);
    const mark=readBookmark();
    expect(mark.path).toEqual({kind:'motif',id:'poems',beatId:'transcribe',whole:false});
    expect(previousPage(book,mark)).toEqual({scene:expected(line.sceneId),index:4,offsetMs:2530});
    expect(previousPage(allowedRepertory(book,36),mark)).toBeUndefined();
    expect(previousPage(book,{...mark,beat:'gone'})).toBeUndefined();
    const duration=expected(line.sceneId).beats[4].durationMs;
    for(const offsetMs of [duration,duration+1,-1,.3])expect(previousPage(book,{...mark,offsetMs})?.offsetMs).toBeUndefined();
  });

  it('ignores malformed storage, trims extra fields and works without storage access',()=>{
    setup();
    for(const value of ['{','null','{"scene":"x","index":-2}']){
      storage.set(bookmarkKey,value);
      expect(readBookmark()).toEqual({scene:'',index:0});
    }
    storage.set(bookmarkKey,JSON.stringify({scene:line.sceneId,index:4,path:{...path,whole:'false'}}));
    expect(readBookmark().path).toBeUndefined();
    storage.set(bookmarkKey,JSON.stringify({scene:line.sceneId,index:4,path:{...path,unrelated:true}}));
    expect(readBookmark().path).toEqual(path);
    const fail=()=>{throw Error('disabled')};
    vi.stubGlobal('localStorage',{getItem:fail,setItem:fail});
    expect(()=>savePage(line.sceneId,4,line.beatId,path)).not.toThrow();
    expect(readBookmark()).toEqual({scene:'',index:0});
  });
});
