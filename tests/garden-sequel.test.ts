import {PerspectiveCamera,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {emptyProgress,lastAllowedTurn,options,validateMainProgress,pauseLater,restartMain,returnTo,revisitEnding,type Progress,type Way} from '../src/fate/save';
import {alternatives,startLater,turn,turns,progressLater,checkSequel,settlement,turnBack,times,witnesses,type Sequel,type Result} from '../src/fate/sequel';
import {laterProgram,tale,detail,response} from '../src/fate/laterProgram';
import {historyOf,readThread,storeThread} from '../src/fate/history';
import {lifeEncounter} from '../src/journey/life/encounters';
import {siteFrame,sitePoint,placementFor} from '../src/scene/sitePlacements';
import {allowedRepertory,splitChapter} from '../src/repertory/reading';
import {featherStitches} from '../src/repertory/actorNeedle';
import type {Manifest} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory={...canon('repertory'),fiction:canon('repertory-variations')};
const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const paths:Way[]=[];
for(const a of options.gate)for(const b of options.window)for(const c of options.linen)for(const d of options.gathering)paths.push([a,b,c,d]);
const saved=(origin:Way):Progress=>({...emptyProgress(),step:'ending',picks:origin,endings:[origin],seen:true,later:startLater(origin)});
function play(p:Sequel,fn:(s:Sequel)=>void){
  fn(p);
  if(p.step==='end')return;
  for(const k of turn(p.step)?alternatives[p.step]:[undefined]){
    const next=progressLater({...p,seen:true},k);
    if(next.step===p.step)throw Error('断在'+p.step);
    play(next,fn);
  }
}

describe('留一扇门 · 续篇命运与前情',()=>{
  it('verifies chapter evidence, individual roles, alternate captions and both sizes of cameras',()=>{
    const checked=new Set<string>();
    const sources=Object.fromEntries(Object.values(tale.anchors).map(a=>{
      const txt=readFileSync('public/data/corpus/chapters/'+String(a.chapter).padStart(3,'0')+'.txt','utf8');
      expect(createHash('sha256').update(txt).digest('hex')).toBe(a.chapterSha256);
      return [a.chapter,splitChapter(a.chapter,txt)];
    }));
    const seen=new Set<string>(),before=JSON.stringify(book);
    for(const path of paths)play(startLater(path),p=>{
      if(p.step==='end')return;
      const id=[p.step,...p.acts,...Object.values(witnesses(p)),p.origin[2]].join('/');
      if(checked.has(id))return;
      checked.add(id);
      const n=times[p.step];
      const {run,passage}=laterProgram(allowedRepertory(book,n),p,n);
      const mark=passage.scene.beats.find(b=>b.id===passage.beatId)!.highlight!;
      const line=sources[n].paragraphs[mark.paragraphId].slice(mark.start,mark.end);
      expect(line.length).toBe(mark.end-mark.start);
      expect(line.length).toBeGreaterThan(0);
      expect(()=>laterProgram(book,p,n-1)).toThrow();
      expect(run.scores.length).toBe(run.shots.length);
      expect(detail(p).title).toBeTruthy();
      expect(run.scores.length).toBeGreaterThan(0);
      run.shots.forEach((shot,i)=>{
        const score=run.scores[i];
        expect(shot.chapter).toBe(n);
        expect(score.scene.chapter).toBe(n);
        expect(score.night).toBe(placementFor(shot).night);
        expect(score.away).toHaveLength(0);
        expect(score.visible.length).toBeGreaterThan(0);
        expect(score.beat.durationMs).toBeGreaterThan(0);
        expect(score.beat.text).toBeTruthy();
        if(n===78&&!shot.sceneId.startsWith('thread.')){
          const m=passage.scene.beats.find(b=>b.id==='offerings')!.highlight!;
          expect(score.siteInscription).toBe(sources[78].paragraphs[m.paragraphId].slice(m.start,m.end));
        }
        if(p.step==='visit'){
          expect(shot.placeId).toBe('qujingtongyou');
          expect(score.set).toBe('cottage');
          expect(line).toBe(tale.teaPassage.quote);
          expect(shot.fiction?.blocking?.indoor).toBe(true);
        }
        if(n===77&&shot.sceneId.startsWith('thread.')&&(p.step==='summons'||p.step==='ruling')){
          expect(score.visible[0].id).toBe('wangfuren');
          expect(score.siteMark!(score.visible[1],0)!.z).toBeLessThan(.1);
        }
        if(shot.sceneId.startsWith('thread.')){
          expect(score.beat.highlight).toBeUndefined();
          expect(score.beat.paragraphIds).toHaveLength(0);
        }else if(score.beat.highlight){
          const source=book.scenes.find(x=>x.id===shot.sceneId)!.beats.find(v=>v.id===shot.beatId)!;
          expect(score.beat.text).toBe(source.text);
        }
        const frameKey=[shot.sceneId,shot.beatId,score.beat.text].join('/');
        if(seen.has(frameKey))return;
        seen.add(frameKey);
        const location=manifest.places.find(q=>q.id===shot.placeId)!;
        for(const [w,h] of [[1440,846],[320,730],[844,390]])for(const t of [0,.13,.5,.92,1]){
          const f=siteFrame(location,shot,w,h,t);
          expect([f.vertical,...f.position,...f.target].every(Number.isFinite)).toBe(true);
          expect(f.vertical).toBeGreaterThan(10);
          expect(f.vertical).toBeLessThan(90);
          if((p.step==='summons'||p.step==='ruling')&&shot.sceneId.startsWith('thread.')){
            // Test the first walking frame as well as the final answers.
            // On a portrait lens the speaker used to enter outside the frame.
            const camera=new PerspectiveCamera(f.vertical,w/h,.08,2400);
            camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld();
            const offering=score.siteRecord&&score.siteRecord!=='filed';
            if(offering&&t>.26)continue;
            for(const actor of score.visible){
              if(actor.cue==='listen'&&p.step!=='summons')continue;
              if(actor.cue==='listen'&&score.beat.id!=='say-1')continue;
              const a=score.siteMark!(actor,t)!;
              const key=[shot.sceneId,shot.beatId,actor.id,w,h,t].join('/');
              for(const dx of [-.103,.103]){
                const pos=sitePoint(location,shot,[a.x+dx,1.496,a.z]);
                const point=new Vector3(...pos).project(camera);
                expect(Math.abs(point.x),key).toBeLessThan(.964);
                expect(Math.abs(point.y),key).toBeLessThan(.812);
              }
            }
          }
        }
      });
    });
    expect(JSON.stringify(book)).toBe(before);
  });
  it('enumerates the complete reachable graph and preserves a distinct memory of each possible fate',()=>{
    const count=new Map<Result,number>();
    for(const path of paths)play(startLater(path),p=>{
      const checked=checkSequel(p,[path]);
      expect(checked).toEqual(p);
      if(turn(p.step))for(const k of alternatives[p.step])expect(response(p.step,k)).toHaveLength(3);
      expect(progressLater(p,'extra')).toBe(p);
      for(const [i] of p.acts.entries()){
        const back=turnBack(p,turns[i]);
        if(back.acts.length!==i||!back.seen||checkSequel(back,[path]).step!==turns[i])throw Error('未能从'+p.step+'重选');
      }
      if(p.step!=='end')return;
      const result=settlement(p);
      count.set(result,(count.get(result)??0)+1);
      const complete=validateMainProgress({...saved(path),later:p});
      const actual=historyOf(complete,78);
      expect(actual.result).toBe(result);
      expect(historyOf(complete,77).result).toBeUndefined();
      for(const time of ['day','night'] as const){
        const encounter=lifeEncounter('yihongyuan',time,actual,78);
        expect(encounter!.title).toBe(tale.results[result][0]);
        expect(!!encounter!.station).toBe(time==='day'&&!['elegy','refused'].includes(result));
        expect(encounter!.line).not.toBe(lifeEncounter('yihongyuan',time==='day'?'night':'day',actual,78)?.line);
        expect(lifeEncounter('yihongyuan',time,actual,77)?.mode).not.toContain('晴雯篇');
      }
    });
    expect([...count.keys()].sort()).toEqual(['elegy','free','refused','remain','shelter']);
    expect(count.get('elegy')).toBe(81*4);
    expect(count.get('remain')).toBe(count.get('free'));
    expect(settlement({origin:paths[0],acts:['cover','fold','plead']})).toBe('refused');
    expect(settlement({origin:paths[0],acts:['cover','record','plead']})).toBe('shelter');
    expect(settlement({origin:paths[3],acts:['cover','record','plead','remain']})).toBe('remain');
  });
  it('lets a player finish the decision at seventy-seven and return to a previous readable choice',()=>{
    let p=startLater(paths[0]);
    const answers=['admit','record','plead','free'];
    while(p.step!=='end'){
      const current=p.step;
      p=progressLater({...p,seen:true},turn(p.step)?answers[p.acts.length]:undefined);
      if(current==='agency'){
        expect(p.step).toBe('vow');
        expect(times[p.step]).toBe(77);
      }
      expect(p.step).not.toBe(current);
    }
    const complete={...saved(paths[0]),later:p};
    expect(lastAllowedTurn(complete,78)).toBeUndefined();
    expect(lastAllowedTurn(complete,51)?.later?.active).toBe(false);
    for(const [n,step] of [[52,'winter'],[74,'search'],[77,'agency']] as const){
      const earlier=validateMainProgress(lastAllowedTurn(complete,n));
      expect(earlier.later?.step).toBe(step);
      expect(earlier.later?.collection).toEqual(p.collection);
      expect(historyOf(earlier,n).result).toBeUndefined();
    }
  });
  it('restores exactly four stitch prompts within the seven timed needle contacts',()=>{
    let bytes:string|null=null;
    const disk={getItem:()=>bytes,setItem:(_:string,next:string)=>{bytes=next}};
    const origin=paths[0],p=saved(origin);
    const needle=progressLater({...p.later!,seen:true},'admit');
    const first=laterProgram(book,needle,52).run.scores[0];
    expect(first.beat.id).toBe('stitch');
    expect(featherStitches).toHaveLength(7);
    for(const [i,cue] of featherStitches.entries()){
      expect(cue.lift).toBeGreaterThan(cue.down);
      expect(cue.pick).toBeLessThan(cue.down);
      expect(cue.down).toBeGreaterThan(i?featherStitches[i-1].lift:0);
    }
    for(let i=0;i<=4;i++){
      const record={...p,later:{...needle,stitches:i}};
      storeThread(readThread(disk),record,disk);
      expect(readThread(disk).page).toEqual(record);
    }
  });
  it('refuses impossible saves, unearned outcomes, or a splice into another edition of the first story',()=>{
    const start=saved(paths[0]),base=start.later!;
    for(const wrong of [
      {stitches:-1},{stitches:1},{stitches:4.5},{step:'constructor'},{acts:['admit']},
      {origin:paths[3]},{step:'end',seen:true,acts:['admit','fold','silence']},{collection:[{origin:paths[0],acts:['admit']}]},
      {step:'end',seen:true,acts:['admit','record','silence','remain']},{meta:'x'},
    ])expect(()=>validateMainProgress({...start,later:{...base,...wrong}})).toThrow();
    expect(()=>validateMainProgress({...start,later:null})).toThrow();
    expect(()=>validateMainProgress({...start,endings:paths,picks:paths[3]})).toThrow();
    const song=validateMainProgress({...start,endings:paths});
    expect(validateMainProgress(revisitEnding(song,paths[3])).later?.active).toBe(false);
    expect(validateMainProgress(returnTo(song,'gate')).later?.active).toBe(false);
    expect(validateMainProgress(restartMain(song)).later?.active).toBe(false);
    expect(pauseLater(song).later?.origin).toEqual(paths[0]);
  });
});
