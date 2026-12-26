import {afterEach,describe,expect,it} from 'vitest';
import sites from '../data/canon/garden-shots.json';
import book from '../data/canon/repertory.json';
import corpus from '../data/canon/corpus/manifest.json';
import {actFor,allSolved,answerPair,bookmark,chapterSpan,decodeLedger,enterPage,firstAt,
  forScene,mergeLedgers,nextStep,onward,openingVolume,visibleSteps,volumes,wholeVolume,visibleTitle,remaining,type Ledger} from '../src/journey/volumes';
import {closeBook,openRouteFragment,record,useVisit} from '../src/journey/visit';
import {useGarden} from '../src/state/store';
import {useCourt} from '../src/repertory/court';

const start=useVisit.getState(),garden=useGarden.getState();
afterEach(()=>{useVisit.setState(start,true);useGarden.setState(garden,true);});

describe('循迹入戏 · 独立行笺',()=>{
  it('honours a title-screen choice without exposing an unread volume or touching the ledger',()=>{
    const ledger=useVisit.getState().ledger;
    useGarden.setState({spoilerLimit:16});
    expect(openRouteFragment('#entry-book')).toBe(true);
    expect(useVisit.getState()).toMatchObject({tab:'map',opened:'map'});
    useGarden.setState({spoilerLimit:17});
    expect(openRouteFragment('#entry-book')).toBe(true);
    expect(useVisit.getState()).toMatchObject({tab:'volumes',opened:'inscription'});
    expect(openRouteFragment('#entry-map')).toBe(true);
    expect(useVisit.getState().tab).toBe('map');
    expect(openRouteFragment('#entry-book&chapter=80')).toBe(false);
    expect(useVisit.getState().ledger).toBe(ledger);
  });
  it('leads a reader starting at the end back to missed clues without crossing a reading limit',()=>{
    const [a,b]=volumes[0].steps;
    const one=enterPage({solved:[]},b,true);
    expect(onward(b,one,null)).toBe(a);
    expect(onward(a,one,17)).toBeUndefined();
    const both=enterPage(one,a,true);
    expect(onward(b,both,null)).toBeUndefined();
    expect(onward(a,both,null)).toBe(b);
    const [first,second,third]=volumes[1].steps;
    expect(onward(first,enterPage({solved:[]},second,true),null)).toBe(third);
  });
  it('walks all 15 places and 51 programmes with one cited clue per programme',()=>{
    const steps=volumes.flatMap(v=>v.steps);
    const shots=steps.flatMap(s=>sites.shots.filter(q=>q.sceneId===s.sceneId));
    expect(shots).toHaveLength(111);
    expect(new Set(shots.map(q=>q.placeId)).size).toBe(15);
    expect(new Set(steps.map(q=>q.sceneId)).size).toBe(51);
    expect(new Set(steps.map(q=>q.seal)).size).toBe(51);
    for(const s of steps){
      const scene=book.scenes.find(t=>t.id===s.sceneId)!;
      const cue=scene.beats.find(q=>q.id===s.beatId)!;
      const h=cue.highlight!;
      expect(scene.certainty).toBe('explicit');
      expect(scene.placeId).toBe(firstAt(s).placeId);
      const chapter=corpus.chapters.find(c=>c.chapter===scene.chapter)!;
      expect(scene.chapterSha256).toBe(chapter.sha256);
      const text=chapter.paragraphs.find(p=>p.id===h.paragraphId)!.text;
      expect(text.slice(h.start,h.end).trim().length).toBeGreaterThan(0);
      expect(answerPair(s).sort()).toEqual([s.answer,s.other].sort());
      expect(answerPair(s)).toEqual(answerPair(s));
      expect(s.answer).not.toBe(s.other);
      for(const option of [s.answer,s.other]){
        expect(option).not.toEqual(s.insight);
        expect(option).not.toMatch(/[。！？]/);
      }
    }
    expect(new Set(steps.map(t=>answerPair(t)[0]===t.answer)).size).toBe(2);
  });
  it('hides later covers and keeps reading even across partially revealed volumes',()=>{
    for(let limit=1;limit<=120;limit++)for(const v of volumes){
      const shown=visibleSteps(v,limit);
      const finished={solved:shown.map(s=>s.sceneId),last:shown.at(-1)?.sceneId};
      expect(remaining(v,finished,limit)).toBe(false);
      if(!wholeVolume(v,limit))expect(visibleTitle(v,limit)).not.toBe(v.title);
      if(shown.length)expect(firstAt(bookmark(v,finished,limit)).chapter).toBeLessThanOrEqual(limit);
    }
    const through=volumes.slice(0,9).flatMap(v=>visibleSteps(v,76).map(s=>s.sceneId));
    expect(openingVolume({solved:through,last:through.at(-1)},76)).toBe(volumes[9]);
  });
  it('can stop, re-enter, or retrace another location without losing a seal',()=>{
    let ledger:Ledger={solved:[]};
    for(const volume of volumes){
      for(const [i,s] of volume.steps.entries()){
        expect(bookmark(volume,ledger,null)).toBe(s);
        expect(nextStep(s,null)).toBe(volume.steps[i+1]);
        expect(forScene(s.sceneId)).toBe(volume);
        expect(actFor(s.sceneId)).toBe(s);
        const seen=enterPage(ledger,s);
        expect(seen.solved).toHaveLength(ledger.solved.length);
        expect(openingVolume(seen,null)).toBe(volume);
        ledger=decodeLedger(JSON.stringify(enterPage(seen,s,true)));
        expect(enterPage(ledger,s,true)).toEqual(ledger);
      }
      expect(allSolved(volume,ledger)).toBe(true);
    }
    expect(ledger.solved.length).toBe(sites.shots.filter((s,i,a)=>!i||s.sceneId!==a[i-1].sceneId).length);
    expect(decodeLedger('{"last":"private","solved":[1,null,"private"]}')).toEqual({solved:[]});
    expect(decodeLedger('bad')).toEqual({solved:[]});
    expect(mergeLedgers(ledger,ledger).solved).toHaveLength(51);
    expect(openingVolume(ledger,null,'dicuiting')?.id).toBe('threshold');
  });
  it('leaves unpublished chapters, future destinations, and later titles behind the reading gate',()=>{
    const v=volumes[1],s=v.steps[0];
    const late={last:volumes.at(-1)!.steps[0].sceneId,solved:[]};
    expect(openingVolume(late,16)).toBeUndefined();
    expect(visibleSteps(v,25)).toEqual([]);
    expect(visibleSteps(v,26)).toEqual([s]);
    expect(nextStep(s,26)).toBeUndefined();
    expect(wholeVolume(v,26)).toBe(false);
    expect(chapterSpan(v,26)).toBe('第26回');
    expect(openingVolume(late,26)?.id).toBe('inscription');
    expect(bookmark(v,late,25)).toBeUndefined();
    expect(nextStep(s,27)).toBe(v.steps[1]);
    useGarden.setState({spoilerLimit:25});
    record(s,true);
    expect(useVisit.getState().ledger.solved).not.toContain(s.sceneId);
    expect(openRouteFragment('#journey=threshold')).toBe(false);
    expect(openRouteFragment('#journey=inscription')).toBe(true);
    expect(useVisit.getState().opened).toBe('inscription');
    expect(useCourt.getState().session).toBeUndefined();
    closeBook();
    expect(openRouteFragment('#journey=inscription&access=private')).toBe(false);
  });
});
