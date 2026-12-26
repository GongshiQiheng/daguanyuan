import {create} from 'zustand';
import {beginWalk,useRamble} from './ramble';
import {useGarden} from '../state/store';
import {enterCourt,leaveCourt,siteShots,useCourt,type SiteShot} from '../repertory/court';
import {useSimulation} from '../simulation/store';
import {closeReplay,useReplay} from '../repertory/navigation';
import {parseShot} from '../repertory/address';
import {actFor,bookmark,decodeLedger,enterPage,firstAt,forScene,ledgerKey,mergeLedgers,openingVolume,visible,volumeOf,volumes,
  type Ledger,type Station,type Volume} from './volumes';

function read():Ledger{
  try {return decodeLedger(localStorage.getItem(ledgerKey));}
  catch{return {solved:[]};}
}
type Shelf={ledger:Ledger;guessFirst?:boolean;temporary:boolean;opened?:string;mapPlace?:string;tab:'volumes'|'map'|'album';finished?:string;clean:boolean};
export const useVisit=create<Shelf>(()=>({ledger:read(),temporary:false,tab:'volumes',clean:false}));

export function record(step:Station,solved=false) {
  if(!visible(step,useGarden.getState().spoilerLimit))return;
  const ledger=enterPage(mergeLedgers(useVisit.getState().ledger,read()),step,solved);
  let temporary=false;
  try {localStorage.setItem(ledgerKey,JSON.stringify(ledger));}catch{temporary=true;}
  useVisit.setState({ledger,temporary});
}

export function showBook(volume?:Volume,tab:Shelf['tab']='volumes',after=false,mapPlace?:string) {
  const {selectedPlaceId,spoilerLimit}=useGarden.getState();
  const allowed=volume&&visible(volume.steps[0],spoilerLimit);
  const choice=allowed?volume:openingVolume(useVisit.getState().ledger,spoilerLimit,selectedPlaceId);
  useVisit.setState({opened:choice?.id??'map',mapPlace,tab:choice?tab:'map',finished:allowed&&after?volume.id:undefined,clean:false});
}
export function closeBook(){useVisit.setState({opened:undefined,mapPlace:undefined,finished:undefined});}

function prepare(){
  if(useCourt.getState().session)leaveCourt();
  closeReplay();
  if(useSimulation.getState().open)useSimulation.getState().toggle();
  useGarden.setState({settingsOpen:false,sourcesOpen:false,indexOpen:false,galleryOpen:false});
  closeBook();
}
export function headFor(placeId:string) {
  prepare();
  const trip=useRamble.getState().trip;
  if(trip?.id===placeId)return;
  if(trip)beginWalk(placeId);
  else useGarden.getState().choosePlace(placeId);
}
/** The transition borrows the garden; it neither records a clue nor changes
 * the literary bookmark. Only an explicit return resumes the source scene. */
export function playAtSite(shot:SiteShot,offset?:number){
  const g=useGarden.getState(),sim=useSimulation.getState();
  if(!g.data||g.tourState.status!=='idle'||sim.phase!=='ready'||
    (g.spoilerLimit!==null&&shot.chapter>g.spoilerLimit))return;
  const current=useCourt.getState().session;
  const volume=current?.shot.sceneId===shot.sceneId?current.volume:
    useVisit.getState().opened===forScene(shot.sceneId)?.id?useVisit.getState().opened:undefined;
  headFor(shot.placeId);
  enterCourt(shot,offset,volume);
  return useCourt.getState().session?.shot===shot||!!useReplay.getState().request;
}

export function startStep(step:Station){
  const scene=actFor(step.sceneId),garden=useGarden.getState();
  if(!garden.data||!scene||!visible(scene,garden.spoilerLimit))return;
  const first=firstAt(scene);
  headFor(first.placeId);
  enterCourt(first,undefined,volumeOf(scene).id);
  if(useCourt.getState().session?.shot===first)record(scene);
}
export function resumeVolume(v:Volume){
  const step=bookmark(v,useVisit.getState().ledger,useGarden.getState().spoilerLimit);
  if(step)startStep(step);
}
export function routePosition(id?:string){
  const step=actFor(id),volume=forScene(id);
  if(!volume||!step)return;
  return {volume,step,index:volume.steps.indexOf(step)};
}

function bookLink(fragment:string,limit:number|null):{volume?:Volume;mapPlace?:string;tab:Shelf['tab']}|undefined{
  if(fragment==='#entry-map')return {tab:'map'};
  if(fragment==='#entry-book')return {tab:'volumes'};
  const mapPlace=fragment.match(/^#atlas=([a-z_]+)$/)?.[1];
  if(mapPlace&&siteShots.some(s=>s.placeId===mapPlace))return {tab:'map',mapPlace};
  const hit=fragment.match(/^#journey=([a-z-]+)$/);
  const v=hit&&volumes.find(x=>x.id===hit[1]);
  if(v&&visible(v.steps[0],limit))return {volume:v,tab:'volumes'};
}

export function openRouteFragment(fragment:string){
  const request=bookLink(fragment,useGarden.getState().spoilerLimit);
  if(!request)return false;
  // The static title screen should never replace a live session.
  if(!request.volume&&(useReplay.getState().request||useCourt.getState().session||useSimulation.getState().open))return false;
  showBook(request.volume,request.tab,false,request.mapPlace);
  return true;
}

export function replyVisible(limit:number|null){return limit===null||limit>=26;}

/** Resolve the initial destination without opening a panel or changing any
 * reading state. Only an actual garden visit needs the overview transfer. */
export function firstPanel(fragment:string,limit:number|null){
  if(bookLink(fragment,limit))return 'book';
  if(parseShot(fragment)||(fragment==='#if=reply'&&replyVisible(limit)))return 'replay';
}

/** The first fragment is consumed by a sibling effect. Closing the book can
 * also synchronously open a replay (and vice versa). Read both stores after
 * that handoff, and never unload an already mounted garden. */
export function afterFirstPanel(enter:()=>void){
  let active=true;
  function stop(){active=false;unbook();unplay();}
  function check(){
    if(!active||useVisit.getState().opened||useReplay.getState().request)return;
    stop();
    enter();
  }
  const inspect=()=>queueMicrotask(check);
  const unbook=useVisit.subscribe(inspect),unplay=useReplay.subscribe(inspect);
  inspect();
  return stop;
}
