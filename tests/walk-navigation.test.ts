import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import type {CanonData} from '../src/data/types';
import {useGarden} from '../src/state/store';
import {useSimulation} from '../src/simulation/store';
import {leaveCourt,useCourt} from '../src/repertory/court';
import {useReplay} from '../src/repertory/navigation';
import {initialCursor,beginWalk,finishWalk,useRamble} from '../src/journey/ramble';
import {headFor,playAtSite,showBook,startStep,useVisit} from '../src/journey/visit';
import {findOnFoot,sights} from '../src/journey/sights';
import {firstAt,volumes} from '../src/journey/volumes';
import {clamp,moveAlong,sight,walkLine} from '../src/scene/walkLine';
import {walkingLines} from '../src/scene/walkingLines';
import {photoMode} from '../src/journey/photo';

const manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const data:CanonData={manifest,places:[],routes:[],relations:[],characters:[],events:[],sources:[]};
const trip=()=>useRamble.getState().trip!;
const step=volumes[0].steps;
const a=firstAt(step[0]).placeId,b=firstAt(step[1]).placeId;
const garden=useGarden.getState(),visit=useVisit.getState(),court=useCourt.getState(),sim=useSimulation.getState();
beforeEach(()=>{
 vi.stubGlobal('document',{body:{style:{cursor:'pointer'}}});
 useGarden.setState({data,spoilerLimit:null,season:'autumn',panelOpen:true,selectedPlaceId:'nuanxiangwu'});
});
afterEach(()=>{
 useRamble.setState({},true);useGarden.setState(garden,true);useCourt.setState(court,true);
 useSimulation.setState(sim,true);useVisit.setState(visit,true);useReplay.setState({request:null});
 vi.unstubAllGlobals();
});

it('opens the reviewed beat on paper without marking a performance as seen',()=>{
 const target=step[0],first=firstAt(target);
 useCourt.setState({canvas:{status:'unavailable'}});
 showBook(volumes[0]);
 startStep(target);
 expect(useGarden.getState().selectedPlaceId).toBe(first.placeId);
 expect(useCourt.getState().session).toBeUndefined();
 expect(useVisit.getState().opened).toBeUndefined();
 expect(useVisit.getState().ledger).toEqual(visit.ledger);
 expect(useReplay.getState().request?.shot).toEqual({sceneId:first.sceneId,beatId:first.beatId});
 useReplay.setState({request:null});
 useGarden.setState({spoilerLimit:first.chapter-1});
 startStep(target);
 expect(useReplay.getState().request).toBeNull();
});

it('opens only visible views from the atlas, preserving the original view and the story journal',()=>{
 const first=sights[0];
 showBook(undefined,'map');
 const ledger=useVisit.getState().ledger;
 useGarden.setState({spoilerLimit:first.shot.chapter-1});
 findOnFoot(first);
 expect(useVisit.getState().opened).toBeTruthy();
 expect(trip()).toBeUndefined();
 useGarden.setState({spoilerLimit:first.shot.chapter});
 findOnFoot(first);
 expect(trip().id).toBe(first.placeId);
 expect(useVisit.getState().opened).toBeUndefined();
 expect(useRamble.getState().hunt).toBeDefined();
 finishWalk();
 expect(useGarden.getState().selectedPlaceId).toBe('nuanxiangwu');
 expect(useVisit.getState().ledger).toBe(ledger);
});

it('returns from a field note to the view and keeps the photo until the scene can actually start',()=>{
 const view=sights.find(v=>v.sceneId===step[0].sceneId)!;
 startStep(step[0]);
 expect(useCourt.getState().session?.shot.placeId).toBe(view.placeId);
 findOnFoot(view);
 expect(useCourt.getState().session).toBeUndefined();
 expect(trip().id).toBe(view.placeId);
 useSimulation.setState({phase:'executing'});
 expect(playAtSite(view.shot)).toBeFalsy();
 expect(useCourt.getState().session).toBeUndefined();
 useSimulation.setState({phase:'ready'});
 expect(playAtSite(view.shot)).toBe(true);
 expect(useCourt.getState().session?.shot).toBe(view.shot);
});

it('keeps the camera shutter closed during a transfer and always allows returning',()=>{
 useGarden.setState({loaded:true});
 beginWalk(a);
 photoMode(true);
 expect(useVisit.getState().clean).toBe(false);
 useRamble.setState({ready:trip()});
 photoMode(true);
 expect(useVisit.getState().clean).toBe(true);
 beginWalk(b);
 photoMode(false);
 expect(useVisit.getState().clean).toBe(false);
 photoMode(true);
 expect(useVisit.getState().clean).toBe(false);
});

it('assigns a fresh clock when intentionally restarting the same scene',()=>{
 startStep(step[0]);
 const original=useCourt.getState().session!;
 startStep(step[0]);
 expect(useCourt.getState().session?.shot).toBe(original.shot);
 expect(useCourt.getState().session?.serial).toBeGreaterThan(original.serial);
});

it('restores an exact view within one walk through the book, a performance and a detour',()=>{
 expect(a).not.toEqual(b);
 beginWalk(a);
 const old=trip();
 const stance={distance:9.71,turn:-1.3,tilt:.15};
 old.cursor.setState(stance);
 showBook(undefined,'map');startStep(step[0]);
 expect(trip()).toBe(old);
 expect(useCourt.getState().session?.shot.placeId).toBe(a);
 expect(useVisit.getState().opened).toBeUndefined();
 startStep(step[1]);
 expect(trip().id).toBe(b);
 expect(useCourt.getState().session?.shot.placeId).toBe(b);
 leaveCourt();
 expect(useGarden.getState()).toMatchObject({selectedPlaceId:b,season:'autumn',panelOpen:false});
 expect(trip().cursor.getState()).toEqual(initialCursor());
 trip().cursor.setState({distance:3.91,advance:-1,rotate:1});
 headFor(a);
 expect(trip().cursor.getState()).toEqual({...initialCursor(),...stance});
 beginWalk(b);
 expect(trip().cursor.getState()).toEqual({...initialCursor(),distance:3.91});
 expect(trip().stops.size).toBe(2);
 finishWalk();
 expect(trip()).toBeUndefined();
 expect(useGarden.getState()).toMatchObject({panelOpen:true,selectedPlaceId:'nuanxiangwu'});
 expect(useSimulation.getState().journal).toBe(sim.journal);
 beginWalk(a);
 expect(trip().cursor.getState()).toEqual(initialCursor());
});

it('keeps the entry doors closed to unavailable graphics, invalid places, active games and unread scenes',()=>{
 useCourt.setState({canvas:{status:'unavailable'}});beginWalk(a);
 expect(trip()).toBeUndefined();
 useCourt.setState({canvas:{status:'ready'}});beginWalk('elsewhere');
 expect(trip()).toBeUndefined();
 useSimulation.setState({open:true});beginWalk(a);expect(trip()).toBeUndefined();
 useSimulation.setState({open:false});beginWalk(a);
 useGarden.setState({spoilerLimit:firstAt(step[1]).chapter-1});
 startStep(step[1]);
 expect(trip().id).toBe(a);expect(useCourt.getState().session).toBeUndefined();
 useGarden.setState({selectedPlaceId:'luxuean'});
 finishWalk();
 expect(useGarden.getState().selectedPlaceId).toBe('luxuean');
});

it('bounds a resumed frame and keeps both ends stable under held controls',()=>{
 for(const line of Object.values(walkingLines)){
   const route=walkLine(line);
   const c={...initialCursor(),advance:1,rotate:1};
   expect(moveAlong(c,route.length,23).distance).toBeCloseTo(1.72*.07);
   for(const sign of [-1,1]){
     const distance=clamp(sign*999,0,route.length);
     const result=moveAlong({...c,distance,advance:sign,tilt:sign*10},route.length,.05);
     expect(result.distance).toBe(distance);
     const {x,y,z,pitch,station}=sight(route,{distance:sign*999,turn:result.turn,tilt:sign*10});
     expect([x,y,z]).toEqual(station.eye);
     expect(Math.abs(pitch)).toBeLessThan(Math.PI/2);
   }
 }
});
