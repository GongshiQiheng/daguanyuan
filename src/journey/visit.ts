import {create} from 'zustand';
import {beginWalk,useRamble} from './ramble';
import {useGarden} from '../state/store';
import {enterCourt,leaveCourt,useCourt,type SiteShot} from '../repertory/court';
import {useSimulation} from '../simulation/store';
import {closeReplay,useReplay} from '../repertory/navigation';
import {actFor,bookmark,decodeLedger,enterPage,firstAt,forScene,ledgerKey,mergeLedgers,openingVolume,visible,volumeOf,volumes,
  type Ledger,type Station,type Volume} from './volumes';

function read():Ledger{
  try {return decodeLedger(localStorage.getItem(ledgerKey));}
  catch{return {solved:[]};}
}
type Shelf={ledger:Ledger;guessFirst?:boolean;temporary:boolean;opened?:string;tab:'volumes'|'map'|'album';finished?:string;clean:boolean};
export const useVisit=create<Shelf>(()=>({ledger:read(),temporary:false,tab:'volumes',clean:false}));

export function record(step:Station,solved=false) {
  if(!visible(step,useGarden.getState().spoilerLimit))return;
  const ledger=enterPage(mergeLedgers(useVisit.getState().ledger,read()),step,solved);
  let temporary=false;
  try {localStorage.setItem(ledgerKey,JSON.stringify(ledger));}catch{temporary=true;}
  useVisit.setState({ledger,temporary});
}

export function showBook(volume?:Volume,tab:Shelf['tab']='volumes',after=false) {
  const {selectedPlaceId,spoilerLimit}=useGarden.getState();
  const allowed=volume&&visible(volume.steps[0],spoilerLimit);
  const choice=allowed?volume:openingVolume(useVisit.getState().ledger,spoilerLimit,selectedPlaceId);
  useVisit.setState({opened:choice?.id??'map',tab:choice?tab:'map',finished:allowed&&after?volume.id:undefined,clean:false});
}
export function closeBook(){useVisit.setState({opened:undefined,finished:undefined});}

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

export function openRouteFragment(fragment:string){
  // The static title screen works before the application has arrived.
  // Honour its selection only at the entrance, never over a live session.
  if(fragment==='#entry-map'||fragment==='#entry-book'){
    if(useReplay.getState().request||useCourt.getState().session||useSimulation.getState().open)return false;
    showBook(undefined,fragment==='#entry-map'?'map':'volumes');
    return true;
  }
  const hit=fragment.match(/^#journey=([a-z-]+)$/);
  const v=hit&&volumes.find(x=>x.id===hit[1]);
  if(!v||!visible(v.steps[0],useGarden.getState().spoilerLimit))return false;
  showBook(v);
  return true;
}
