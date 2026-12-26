import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {threadProgram,story,answerAt,info,outcome} from '../src/fate/program';
import {advance,lastAllowedTurn,belongs,chapters,emptyProgress,options,decisions,returnTo,revisitEnding,validateMainProgress,wayKey,type Progress,type Way} from '../src/fate/save';
import {historyOf,readThread,storeThread} from '../src/fate/history';
import {carryThread} from '../src/fate/echoWorld';
import {siteFrame} from '../src/scene/sitePlacements';
import {createJournal,currentWorld,readJournal} from '../src/simulation/world';
import {editionCatalogSchema} from '../src/data/editions';
import type {CanonData} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {splitChapter,allowedRepertory} from '../src/repertory/reading';

const read=(name:string)=>JSON.parse(readFileSync(name,'utf8'));
const canon=(file:string)=>read('data/canon/'+file+'.json');
const book:Repertory={...canon('repertory'),fiction:canon('repertory-variations')};
const data={...Object.fromEntries(['places','characters','events','sources','relations','routes'].map(s=>[s,canon(s)])),
  manifest:read('public/scene-manifest.json'),editionCatalog:editionCatalogSchema.parse(canon('editionCatalog'))} as unknown as CanonData;

const paths:Way[]=[];
for(const a of options.gate)for(const b of options.window)for(const c of options.linen)for(const d of options.gathering)paths.push([a,b,c,d]);
function walk(way:Way,fn?:(p:Progress)=>void,endings:Way[]=[]){
  let page:Progress={...emptyProgress(),endings};
  for(let i=0;i<13&&page.step!=='ending';i++){
    fn?.(page);
    const before=page;
    page=advance({...page,seen:true},belongs(page.step)?way[page.picks.length]:undefined);
    if(page.step===before.step)throw Error('断在'+before.step);
  }
  expect(page.step).toBe('ending');
  return validateMainProgress(page);
}

describe('一声叩门 · 演出、旁证与玩家选择',()=>{
  it('verifies every anchor and quote against the local UTF-8 chapter, across every route and camera',()=>{
    const before=JSON.stringify(book),checked=new Set<string>(),places=new Set<string>();
    const originals=Object.fromEntries(Object.values(story.anchors).map(ref=>{
      const body=readFileSync('public/data/corpus/chapters/'+String(ref.chapter).padStart(3,'0')+'.txt','utf8');
      expect(createHash('sha256').update(body).digest('hex')).toBe(ref.chapterSha256);
      return [ref.chapter,splitChapter(ref.chapter,body)];
    }));
    const byChapter=new Map([...new Set(Object.values(chapters))].map(n=>[n,allowedRepertory(book,n)]));
    for(const path of paths)walk(path,p=>{
      const id=p.step+'/'+wayKey(p.picks);
      if(checked.has(id))return;
      checked.add(id);
      const ch=chapters[p.step];
      const {run,passage,adapted}=threadProgram(byChapter.get(ch)!,p,ch);
      expect(adapted).toBe(p.picks.some((key,i)=>key!==options[decisions[i]][0]));
      expect(()=>threadProgram(book,p,ch-1)).toThrow();
      expect(run.scores.length).toBeGreaterThan(0);
      const mark=passage.scene.beats.find(v=>v.id===passage.beatId)!.highlight!;
      expect(originals[ch].paragraphs[mark.paragraphId].slice(mark.start,mark.end).length).toBe(mark.end-mark.start);
      expect(mark.end).toBeGreaterThan(mark.start);
      expect(info(p.step).tip).toBeTruthy();
      for(const [i,shot] of run.shots.entries()){
        const score=run.scores[i];
        expect(score.beat.text.length).toBeGreaterThan(0);
        expect(shot.chapter).toBe(ch);
        if(p.step==='hillside'||p.step==='burial'){
          expect(shot.placeId).toBe('qujingtongyou');
          expect(passage.scene.certainty).toBe('unmodeled');
          expect(passage.scene.placeId).toBeNull();
          expect(score.beat.highlight).toBeUndefined();
          expect(originals[ch].paragraphs[mark.paragraphId].slice(mark.start,mark.end)).toBe(story[p.step].source.quote);
        }else expect(shot.placeId).toBe(passage.scene.placeId);
        places.add(shot.placeId);
        const place=data.manifest.places.find(q=>q.id===shot.placeId)!;
        if(score.beat.highlight){
          const source=book.scenes.find(v=>v.id===score.scene.id)!.beats.find(b=>b.id===score.beat.id)!;
          expect(score.beat.text).toBe(source.text);
        }
        for(const [w,h] of [[375,812],[1512,890]])for(const phase of [0,.5,1]){
          const f=siteFrame(place,shot,w,h,phase);
          expect([f.vertical,...f.position,...f.target].every(Number.isFinite)).toBe(true);
        }
      }
    });
    expect([...places]).toEqual(['yihongyuan','dicuiting','qujingtongyou','xiaoxiangguan','qiushuangzhai']);
    expect(JSON.stringify(book)).toBe(before);
  });
  it('allows 81 decision histories, nine named outcomes, rewind and re-entry without inventing paths',()=>{
    let page=emptyProgress();
    const titles=new Set<string>();
    for(const path of paths){
      page=walk(path,p=>{
        expect(advance(p,'x')).toBe(p);
        expect(advance({...p,seen:true},'forged').step).toBe(p.step);
        expect(validateMainProgress(p)).toEqual(p);
      },page.endings);
      titles.add(outcome(path)[0]);
      expect(page.picks).toEqual(path);
      for(const [i,key] of decisions.entries()){
        const prior=validateMainProgress(returnTo(page,key));
        expect(prior.picks.length).toBe(i);
        expect(prior.seen).toBe(true);
        expect(answerAt(key,path[i]).memory).toBeTruthy();
      }
    }
    expect(titles.size).toBe(9);
    expect(page.endings.length).toBe(81);
    expect(walk(paths[0],undefined,page.endings).endings.length).toBe(81);
    expect(validateMainProgress(revisitEnding(page,paths[8])).picks).toEqual(paths[8]);
    expect(JSON.stringify(page).length).toBeLessThan(16384);
    expect(historyOf(page,26)).toEqual({door:'open',inscribed:false});
    expect(historyOf(page,34)).toEqual({door:'open',wind:'back',delivery:'ask',inscribed:true});
  });
  it('rewinds a restricted visit only as far as the last visible decision and validates the ink marks',()=>{
    const finished=walk(paths[0]);
    expect(lastAllowedTurn(finished,25)).toBeUndefined();
    expect(lastAllowedTurn(finished,37)).toBeUndefined();
    for(const [limit,step] of [[26,'gate'],[27,'window'],[28,'window'],[34,'linen']] as const){
      const prior=validateMainProgress(lastAllowedTurn(finished,limit));
      expect(prior.step).toBe(step);
      expect(prior.endings).toEqual(finished.endings);
    }
    const table={...finished,step:'ink' as const,picks:paths[0].slice(0,3),seen:false};
    for(const ink of [1,2,3,4]){
      const p=validateMainProgress({...table,ink});
      expect(p.ink).toBe(ink);
      expect(advance({...p,seen:true}).ink).toBeUndefined();
      expect(returnTo(p,'linen').ink).toBeUndefined();
      expect(revisitEnding(p,paths[0]).ink).toBeUndefined();
    }
    for(const ink of [-1,0,'3',2.1,5,null])expect(()=>validateMainProgress({...table,ink})).toThrow();
    expect(()=>validateMainProgress({...finished,ink:1})).toThrow();
  });

  it('protects invalid, private and concurrent local saves without manufacturing progress',()=>{
    const p=emptyProgress();
    for(const wrong of [{picks:['shut']},{seen:0},{step:'verse'},{step:'toString'},{step:'ending',picks:paths[0],seen:true},{extra:'x'},{picks:[{}]},{observed:['linen']},{endings:[paths[0],paths[0]]}])
      expect(()=>validateMainProgress({...p,...wrong})).toThrow();
    let bytes:string|null=null;
    const disk={getItem:()=>bytes,setItem:(_:string,data:string)=>{bytes=data}};
    const first=readThread(disk);const saved=storeThread(first,{...p,seen:true},disk);
    expect(readThread(disk)).toEqual(saved);
    const newer=storeThread(first,p,disk);
    expect(newer.warning).toMatch(/另一页面/);
    expect(readThread(disk)).toEqual(saved);
    bytes='damaged';
    expect(storeThread(readThread(disk),p,disk).warning).toMatch(/保留/);
    expect(bytes).toBe('damaged');
    expect(readThread({...disk,getItem(){throw Error()}}).warning).toBeTruthy();
    bytes=null;
    expect(storeThread(first,p,{...disk,setItem(){throw Error()}}).warning).toBeTruthy();
  });
  it.each(['original80','cheng120','guiyou108'] as const)('keeps individual memories private and the previous worlds intact in %s',edition=>{
    const source=createJournal(data,edition),before=JSON.stringify(source);
    expect(()=>carryThread(source,data,emptyProgress())).toThrow();
    for(const path of paths){
      const page=walk(path);
      const story=carryThread(source,data,page),world=currentWorld(story);
      expect(world.storyChapter).toBe(37);
      expect(world.agents.daiyu.location).toBe('qiushuangzhai');
      const text=(key:'daiyu'|'baochai'|'baoyu')=>JSON.stringify(world.agents[key].memories);
      expect(text('daiyu')).toContain(answerAt('gate',path[0]).memory);
      expect(text('baochai')).toContain(answerAt('window',path[1]).memory);
      expect(text('baoyu')).toContain(answerAt('gathering',path[3]).memory);
      expect(text('daiyu')).not.toContain(answerAt('window',path[1]).memory);
      expect(text('baoyu')).not.toContain(answerAt('gate',path[0]).memory);
      expect(readJournal(JSON.stringify(story),data)).toEqual(story);
      expect(JSON.stringify(source)).toBe(before);
    }
    let chain=source;
    for(const path of paths.slice(0,4))chain=carryThread(chain,data,walk(path));
    expect(chain.main).toEqual(source.main);
    expect(chain.archives.length).toBe(3);
    expect(()=>carryThread(chain,data,walk(paths[5]))).toThrow(/三条/);
  });
});
