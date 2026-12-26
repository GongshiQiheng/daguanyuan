import {create} from 'zustand';
import type {RefObject} from 'react';
import entries from '../../data/canon/garden-shots.json';
import {useGarden} from '../state/store';
import type {Performance} from './director';
import type {ReadingPath} from './readingPath';
import type {ShotAddress} from './address';
import {placementFor,type Placement} from '../scene/sitePlacements';
import type {ScenePlace,Vec3} from '../data/types';
import {closeReplay,revisit} from './navigation';

// These ephemeral instructions belong to the live programme only. A public
// quotation, save and deep link always use the unmodified siteShots list.
export type SiteShot=typeof entries.shots[number]&{
  fiction?:{optionId:string;after:string;reply?:{origin:string;decision?:string};blocking?:Placement;
    camera?:(place:ScenePlace,shot:SiteShot,width:number,height:number,phase:number,placement:Placement)=>
      {position:Vec3;target:Vec3;vertical:number}};
};
export const siteShots:SiteShot[]=entries.shots;
export const siteTitles:Readonly<Record<string,string>>=entries.programs;
export const shotKey=(shot:ShotAddress)=>shot.sceneId+'/'+shot.beatId;
export type ReadingStop=ShotAddress & {title:string;placeId:string;chapter:number;offset:number;index:number;side?:'inner'|'outer';path?:ReadingPath};
type Garden=ReturnType<typeof useGarden.getState>;
export type SiteSession={
  serial:number;
  shot:SiteShot;
  origin:Pick<Garden,'timeOfDay'|'season'|'indexOpen'|'panelOpen'|'daily'|'hotspotId'|'cutaway'|'closeView'>;
  offset:number;
  paused:boolean;
  /** Set only by the garden reading route, never by free play. */
  volume?:string;
};
export type SiteCast={
  shot:SiteShot;score:Performance;phase:RefObject<number>;still:boolean;playing:boolean;onStage?:boolean;
  revision:number;paint:number;seek:(ms:number,shot:SiteShot)=>void;report:(ready:boolean)=>void;fail:(cause?:'script')=>void;
};

/** Water, leaves and snow follow the same clock as the actors. Include
 * earlier beats so the scenery doesn't jump on a cut within the scene. */
export function courtSeconds({phase,score}:Pick<SiteCast,'phase'|'score'>){
  let ms=phase.current*score.beat.durationMs;
  for(const beat of score.scene.beats){
    if(beat.id===score.beat.id)break;
    ms+=beat.durationMs;
  }
  return ms/1000;
}

type Graphics='ready'|'lost'|'unavailable';
type State={session?:SiteSession;cast?:SiteCast;stop?:ReadingStop;center:number;canvas:{status:Graphics}};
export const useCourt=create<State>(()=>({center:0,canvas:{status:'ready'}}));
let serial=0;
/** The session remembers its entry frame. Only the clock advances the active shot. */
export const liveShot=(s:State)=>s.session&&(s.cast?.shot??s.session.shot);
export function courtGraphics(graphics:Graphics){
  const {canvas,cast}=useCourt.getState();
  if(canvas.status===graphics)return;
  // "ready" only refers to the canvas. Wait for the replacement cast to
  // confirm it has actually mounted before resuming this same timeline.
  if(graphics!=='ready')cast?.report(false);
  useCourt.setState({canvas:{status:graphics}});
}
export function forCourt(placeId:string,limit:number|null){
  return siteShots.filter(c=>c.placeId===placeId&&(limit===null||c.chapter<=limit));
}

export function courtGroups(placeId:string,limit:number|null){
  const groups=new Map<string,SiteShot[]>();
  for(const shot of forCourt(placeId,limit)){
    const group=groups.get(shot.sceneId);
    if(group)group.push(shot);
    else groups.set(shot.sceneId,[shot]);
  }
  return [...groups.values()];
}

export function nextAtSite(shot:ShotAddress&{placeId:string},limit:number|null){
  const groups=courtGroups(shot.placeId,limit);
  const i=groups.findIndex(group=>group.some(s=>shotKey(s)===shotKey(shot)));
  return i<0?undefined:groups[i+1]?.[0];
}

// Move to the next programme without changing the return camera, time of
// day, cutaway state or the page that brought the reader into the garden.
export function continueCourt(from:SiteSession){
  const {session,cast}=useCourt.getState(),garden=useGarden.getState();
  if(!cast||cast.shot.fiction||session!==from||garden.selectedPlaceId!==session.shot.placeId||
     garden.tourState.status!=='idle'||cast.shot.sceneId!==session.shot.sceneId)return;
  const shot=nextAtSite(cast.shot,garden.spoilerLimit);
  if(!shot)return;
  useCourt.setState({session:{serial:++serial,shot,origin:session.origin,offset:0,paused:false},cast:undefined,center:0});
  const {season,night}=placementFor(shot);
  useGarden.setState({timeOfDay:night?'night':'day',season});
}

export function atSite(shot:ShotAddress,placeId:string){
  return siteShots.find(c=>c.placeId===placeId&&shotKey(c)===shotKey(shot));
}

export function rememberPage(stop:ReadingStop){
  const limit=useGarden.getState().spoilerLimit;
  if(limit===null||stop.chapter<=limit)useCourt.setState({stop});
}

// The reader can seek another frame while the garden camera is parked
// behind it. Reuse the cast and the user's orbit for an exact match.
export function resumeCourt(shot:SiteShot,ms:number) {
  const {session,cast}=useCourt.getState(),g=useGarden.getState();
  if(!session||!cast||session.shot.fiction?.optionId!==shot.fiction?.optionId||session.shot.sceneId!==shot.sceneId||
    g.selectedPlaceId!==shot.placeId||
    (g.spoilerLimit!==null&&shot.chapter>g.spoilerLimit))return false;
  cast.seek(ms,shot);
  closeReplay();
  return true;
}

// The player borrows the existing garden, never a turn of the simulation.
// "origin" only holds presentation settings and never goes into a save.
export function enterCourt(shot:SiteShot,offset?:number,volume?:string) {
  const g=useGarden.getState();
  if(g.tourState.status!=='idle'||g.spoilerLimit!==null&&g.spoilerLimit<shot.chapter||
     g.selectedPlaceId!==shot.placeId||useCourt.getState().session)return;
  if(useCourt.getState().canvas.status==='unavailable'){
    // Keep the same reviewed passage. A fictional beat is not a public
    // address, so go back to the choice that introduced it instead.
    revisit({shot:{sceneId:shot.sceneId,beatId:shot.fiction?.after??shot.beatId},
      ...(shot.fiction?{choices:true}:{offsetMs:offset})});
    return;
  }
  const {season,night}=placementFor(shot);
  const {timeOfDay,season:oldSeason,indexOpen,panelOpen,daily,hotspotId,cutaway,closeView}=g;
  const origin={timeOfDay,season:oldSeason,indexOpen,panelOpen,daily,hotspotId,cutaway,closeView};
  useCourt.setState({session:{serial:++serial,shot,origin,offset:offset??0,paused:offset!==undefined,...(volume?{volume}:{})},cast:undefined,center:0});
  useGarden.setState({timeOfDay:night?'night':'day',season,closeView:true,hotspotId:null,cutaway:false,
    daily:false,indexOpen:false,panelOpen:false,settingsOpen:false,sourcesOpen:false});
  closeReplay();
}

export function leaveCourt() {
  const {session,cast,stop}=useCourt.getState();
  if(!session)return;
  if(stop&&cast&&!cast.shot.fiction&&stop.sceneId===cast.shot.sceneId&&!stop.side){
    const offset=cast.phase.current>=1?0:Math.round(cast.phase.current*cast.score.beat.durationMs);
    const index=cast.score.scene.beats.findIndex(b=>b.id===cast.shot.beatId);
    if(index>=0)rememberPage({...stop,beatId:cast.shot.beatId,offset,index});
  }
  useCourt.setState({session:undefined,cast:undefined});
  const {origin,shot}=session;
  const current=useGarden.getState();
  const daily=origin.daily&&(current.spoilerLimit===null||current.spoilerLimit>=38);
  useGarden.setState(current.selectedPlaceId===shot.placeId?
    {...origin,daily}:{timeOfDay:origin.timeOfDay,season:origin.season,daily});
}
