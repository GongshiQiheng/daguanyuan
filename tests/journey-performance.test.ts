import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {siteShots,shotKey,enterCourt,leaveCourt,resumeCourt,useCourt,courtSeconds,continueCourt,atSite,type SiteCast} from '../src/repertory/court';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
import {afterFork,fictionCue} from '../src/repertory/fictionCue';
import {courtProgram} from '../src/repertory/courtProgram';
import {useGarden} from '../src/state/store';
import {useVisit} from '../src/journey/visit';
import {matchesStory} from '../src/journey/StoryBridge';
import type {EditionCatalog} from '../src/data/editions';
import {useSimulation} from '../src/simulation/store';
import {siteFrame,tracksShot} from '../src/scene/sitePlacements';
import type {Manifest} from '../src/data/types';

const book:Repertory=JSON.parse(readFileSync('public/data/repertory.json','utf8'));
const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const trials=book.fiction!.variations;
const garden=useGarden.getState(),court=useCourt.getState();
afterEach(()=>{useCourt.setState(court,true);useGarden.setState(garden,true);});

describe('园中试演与原文的分界',()=>{
  it('distinguishes the two continuations even on the same chapter number',()=>{
    const {nodes}:EditionCatalog=JSON.parse(readFileSync('data/canon/editionCatalog.json','utf8'));
    const n=(chapter:number)=>nodes.find(v=>v.chapter===chapter)!;
    expect(matchesStory(n(91),'cheng120.091.revisit',91)).toBe(false);
    expect(matchesStory(n(91),'guiyou108.091.revisit',91)).toBe(true);
    expect(matchesStory(n(97),'cheng120.097.revisit',97)).toBe(true);
    expect(matchesStory(n(27),'original80.027.butterflies',27)).toBe(true);
    expect(matchesStory(n(27),'original80.026.closed-door',26)).toBe(false);
  });
  it('can stage 22 responses in their own courts, including seeks and mobile cameras',()=>{
    const seen=new Set<string>();
    for(const f of trials){
      const continuation=afterFork(f)!;
      for(const take of f.options){
        const entry=fictionCue(f,take)!;
        const visit=courtProgram(book,entry);
        expect(visit.fiction?.resume).toBe(continuation);
        expect(visit.fiction?.option).toBe(take);
        let seconds=0;
        for(const [i,shot] of visit.shots.entries()){
          seen.add(shotKey(shot));
          expect(atSite(shot,shot.placeId)).toBeUndefined();
          expect(shot.placeId).toBe(continuation.placeId);
          expect(shot.label).toBe(take.title);
          const score=visit.scores[i],beat=take.beats[i];
          expect(score.away).toHaveLength(0);
          expect(score.visible.map(a=>a.id)).toEqual(beat.actors.map(a=>a.id));
          expect(tracksShot(shot)).toBe(true);
          expect(courtProgram(book,fictionCue(f,take,i)!).start).toBe(i);
          const place=manifest.places.find(p=>p.id===shot.placeId)!;
          for(const t of [0,.24,.65,1]){
            expect(courtSeconds({score,phase:{current:t}})).toBeCloseTo(seconds+t*beat.durationMs/1000,5);
            for(const [w,h] of [[1458,820],[320,640],[960,420]]){
              const {position,target,vertical}=siteFrame(place,shot,w,h,t);
              expect([...position,...target,vertical].every(Number.isFinite)).toBe(true);
              expect(vertical).toBeGreaterThan(0);
              expect(vertical).toBeLessThan(110);
            }
          }
          seconds+=beat.durationMs/1000;
        }
      }
    }
    expect(seen.size).toBe(66);
    expect(siteShots).toHaveLength(111);
    expect(siteShots.every(s=>!s.fiction&&!s.beatId.startsWith('if-'))).toBe(true);
  });
  it('rejects stale, filtered, mixed-up or displaced cues',()=>{
    for(const f of trials){
      const entry=fictionCue(f,f.options[0])!;
      expect(()=>courtProgram(allowedRepertory(book,entry.chapter-1),entry)).toThrow();
      expect(()=>courtProgram(book,{...entry,placeId:'elsewhere'})).toThrow();
      expect(()=>courtProgram(book,{...entry,beatId:f.options[1].beats[0].id})).toThrow();
      expect(()=>courtProgram(book,{...entry,fiction:{optionId:f.options[0].id,after:'stale'}})).toThrow();
      expect(fictionCue(f,f.options[1],30)).toBeUndefined();
      expect(fictionCue(f,{...f.options[0]})).toBeUndefined();
    }
  });
  it('never writes the alternative onto a source bookmark, garden ledger or simulation save',()=>{
    const journal=useSimulation.getState().journal,pages=useVisit.getState().ledger;
    for(const f of trials){
      const shot=fictionCue(f,f.options[0])!,run=courtProgram(book,shot);
      const stop={...afterFork(f)!,title:'阅读',offset:12,index:1};
      useGarden.setState({selectedPlaceId:shot.placeId,spoilerLimit:null,timeOfDay:'day',season:'summer'});
      enterCourt(shot);
      const session=useCourt.getState().session!;
      expect(session.shot).toBe(shot);
      const cast:SiteCast={shot:run.shots[0],score:run.scores[0],phase:{current:.4},revision:0,
        still:false,paint:0,playing:false,report:vi.fn(),fail:vi.fn(),seek:vi.fn()};
      useCourt.setState({cast,stop});
      expect(resumeCourt(stop,10)).toBe(false);
      expect(cast.seek).not.toHaveBeenCalled();
      continueCourt(session);
      expect(useCourt.getState().session).toBe(session);
      leaveCourt();
      expect(useCourt.getState().stop).toBe(stop);
      expect(useGarden.getState()).toMatchObject({timeOfDay:'day',season:'summer'});
      expect(useSimulation.getState().journal).toBe(journal);
      expect(useVisit.getState().ledger).toBe(pages);
    }
  });
});
