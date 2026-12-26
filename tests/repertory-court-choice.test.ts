import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {useGarden} from '../src/state/store';
import {continueCourt,courtGroups,courtSeconds,enterCourt,leaveCourt,nextAtSite,rememberPage,siteShots,useCourt,type SiteCast,type SiteShot} from '../src/repertory/court';
import {courtProgram} from '../src/repertory/courtProgram';
import {placementFor} from '../src/scene/sitePlacements';
import type {Repertory} from '../src/repertory/data';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const placeId='xiaoxiangguan';
const place=(chapter:number)=>siteShots.find(s=>s.placeId===placeId&&s.chapter===chapter)!;
const start=place(97),next=place(98);
function castAt(shot:SiteShot){
  const run=courtProgram(book,shot);
  const cast:SiteCast={score:run.scores[run.start],shot,phase:{current:1},playing:false,still:false,
    revision:0,paint:0,seek:vi.fn(),report:vi.fn(),fail:vi.fn()};
  useCourt.setState({cast});
  return cast;
}
afterEach(()=>{
  useCourt.setState(useCourt.getInitialState(),true);
  useGarden.setState(useGarden.getInitialState(),true);
});

describe('programmes at a single courtyard',()=>{
  it('offers one entry per scene and only follows programmes the reader has reached',()=>{
    const places=new Set(siteShots.map(s=>s.placeId));
    expect(places.size).toBe(15);
    let total=0;
    for(const place of places){
      const groups=courtGroups(place,null);
      total+=groups.length;
      expect(groups.flat()).toEqual(siteShots.filter(s=>s.placeId===place));
      for(const [i,group] of groups.entries()){
        expect(new Set(group.map(s=>s.sceneId)).size).toBe(1);
        for(const shot of group)expect(nextAtSite(shot,null)).toBe(groups[i+1]?.[0]);
      }
    }
    expect(total).toBe(51);
    expect(courtGroups(placeId,null)).toHaveLength(16);
    expect(courtGroups(placeId,80)).toHaveLength(9);
    expect(courtGroups(placeId,33)).toEqual([]);
    expect(nextAtSite(start,96)).toBeUndefined();
    expect(nextAtSite(start,97)).toBeUndefined();
    expect(nextAtSite(start,98)).toBe(next);
    expect(nextAtSite(next,98)?.sceneId).toBe('cheng120.098.last-words');
    expect(nextAtSite({...start,placeId:'yihongyuan'},null)).toBeUndefined();
  });

  it('can seek wind, snow and the crane wake backwards through all scene cuts',()=>{
    const seen=new Set<string>();
    for(const shot of siteShots){
      if(seen.has(shot.sceneId))continue;
      seen.add(shot.sceneId);
      const {scores}=courtProgram(book,shot);
      let last:number|undefined;
      for(const score of scores){
        const phase={current:0};
        const start=courtSeconds({score,phase});
        if(last!==undefined)expect(start).toBeCloseTo(last,6);
        phase.current=1;
        last=courtSeconds({score,phase});
        expect(last-start).toBeCloseTo(score.beat.durationMs/1000,6);
        phase.current=.17;
        expect(courtSeconds({score,phase})).toBeCloseTo(start+.17*(last-start),6);
        phase.current=0;
        expect(courtSeconds({score,phase})).toBe(start);
      }
    }
  });

  it('keeps one origin and the exact page on a change of cast, then restores the garden',()=>{
    const origin={season:'winter',timeOfDay:'day',panelOpen:true,indexOpen:true,daily:true,closeView:false,cutaway:true,hotspotId:'xiaoxiangguan-study'} as const;
    useGarden.setState({selectedPlaceId:placeId,...origin});
    const stop={...start,index:0,offset:1430,title:'旧帕',path:{kind:'trail',title:'宝黛与金玉'}} as const;
    rememberPage(stop);
    enterCourt(start,1430);
    const session=useCourt.getState().session!;
    expect(session.origin).toEqual(origin);
    const final=siteShots.find(s=>s.sceneId===start.sceneId&&s.beatId==='remains')!;
    castAt(final);
    continueCourt(session);
    const second=useCourt.getState().session!;
    expect(second).toEqual({serial:session.serial+1,shot:next,offset:0,paused:false,origin});
    expect(useCourt.getState().cast).toBeUndefined();
    const setting=placementFor(next);
    expect(useGarden.getState()).toMatchObject({season:setting.season,timeOfDay:setting.night?'night':'day',daily:false});
    const secondCast=castAt(next);
    secondCast.phase.current=.6;
    continueCourt(session);
    expect(useCourt.getState().cast).toBe(secondCast);
    expect(useCourt.getState().session).toBe(second);
    leaveCourt();
    expect(useGarden.getState()).toMatchObject(origin);
    expect(useCourt.getState().stop).toEqual(stop);
    expect(useCourt.getState().session).toBeUndefined();
  });

  it('rechecks the live progress limit, destination and tour before a continuation',()=>{
    useGarden.setState({selectedPlaceId:placeId});
    enterCourt(start);
    const session=useCourt.getState().session!;
    continueCourt(session);
    expect(useCourt.getState().session).toBe(session);
    castAt(start);
    useGarden.setState({spoilerLimit:97});
    continueCourt(session);
    expect(useCourt.getState().session).toBe(session);
    useGarden.setState({spoilerLimit:null,selectedPlaceId:'yihongyuan'});
    continueCourt(session);
    expect(useCourt.getState().session).toBe(session);
    useGarden.setState({selectedPlaceId:placeId,tourState:{...useGarden.getState().tourState,status:'playing'}});
    continueCourt(session);
    expect(useCourt.getState().session).toBe(session);
    useGarden.setState({tourState:useGarden.getInitialState().tourState});
    castAt(next);
    continueCourt(session);
    expect(useCourt.getState().session).toBe(session);
  });
});
