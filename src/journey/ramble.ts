import {create,createStore} from 'zustand';
import {useCourt} from '../repertory/court';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import type {WalkPoint} from '../scene/courtyardTrails';

type Garden=ReturnType<typeof useGarden.getState>;
function origin(g:Garden){
  const {selectedPlaceId,selectedCharacterId,selectedChapter,selectedEventId,architecturalFocusId,
    planView,hotspotId,closeView,cutaway,panelOpen,indexOpen,daily}=g;
  return {selectedPlaceId,selectedCharacterId,selectedChapter,selectedEventId,architecturalFocusId,
    planView,hotspotId,closeView,cutaway,panelOpen,indexOpen,daily};
}

export type Cursor={distance:number;turn:number;tilt:number;advance:number;rotate:number};
export const initialCursor=():Cursor=>({distance:0,turn:0,tilt:0,advance:0,rotate:0});
type Stop=Pick<Cursor,'distance'|'turn'|'tilt'>;
function createTrip(id:string,previous:ReturnType<typeof origin>,stops:Map<string,Stop>){
  return {id,previous,stops,cursor:createStore<Cursor>(()=>({...initialCursor(),...stops.get(id)}))};
}
export type Trip=ReturnType<typeof createTrip>;
// Camera state is temporary. Saving a replay, opening the book and changing
// simulation editions never write a camera coordinate to the journal.
type Hunt={season:Garden['season'];timeOfDay:Garden['timeOfDay']};
type WalkState={
  trip?:Trip;ready?:Trip;line?:WalkPoint[];hunt?:Hunt;sightId?:string;ripple?:number;
  water?:'ready'|'simple';wildlife?:string;
};
export const useRamble=create<WalkState>(()=>({}));

export function pondSubject(id?:string){
  return id==='aojingxiguan'||id==='dicuiting';
}
export function preparedScene(id:string,state:Pick<WalkState,'water'|'wildlife'>){
  if(pondSubject(id)&&state.wildlife!==id)return false;
  return !pondSubject(id)&&id!=='ouxiangxie'||state.water==='ready';
}

export function beginWalk(id='daguanyuan_gate'){
  const g=useGarden.getState(),last=useRamble.getState().trip;
  if(useCourt.getState().canvas.status==='unavailable'||!g.data?.manifest.places.some(p=>p.id===id)||g.tourState.status!=='idle'||useSimulation.getState().open||useCourt.getState().session)return;
  // A detour through a chapter may cross several courtyards. Remember
  // only the places visited on this walk, never a held key or pointer.
  const stops=new Map(last?.stops);
  if(last){
    const {distance,turn,tilt}=last.cursor.getState();
    stops.set(last.id,{distance,turn,tilt});
  }
  const trip=createTrip(id,last?.previous??origin(g),stops);
  g.choosePlace(id);
  useGarden.setState({closeView:false,daily:false,panelOpen:false,settingsOpen:false,sourcesOpen:false});
  useRamble.setState({trip,ready:undefined,line:undefined,ripple:undefined});
  document.body.style.cursor='';
}
export function seekGarden(id?:string){
  const current=useRamble.getState().trip;
  if(id&&id!==current?.id)beginWalk(id);
  const {trip,hunt}=useRamble.getState();
  if(!trip||hunt||id&&id!==trip.id)return;
  const {season,timeOfDay}=useGarden.getState();
  useRamble.setState({hunt:{season,timeOfDay}});
}
export function stopSeeking(){
  const {hunt}=useRamble.getState();
  if(!hunt)return;
  useRamble.setState({hunt:undefined,sightId:undefined,ripple:undefined});
  // This route borrows the ambient settings. A departure into another
  // performance must not replace that performance's own light and season.
  if(!useCourt.getState().session)useGarden.setState(hunt);
}
export function finishWalk(restore=true){
  const trip=useRamble.getState().trip;
  if(!trip)return;
  const g=useGarden.getState(),prior=trip.previous;
  stopSeeking();
  useRamble.setState({trip:undefined,ready:undefined,line:undefined});
  if(!restore||g.selectedPlaceId!==trip.id)return;
  const unread=g.spoilerLimit!==null&&prior.selectedChapter!==null&&prior.selectedChapter>g.spoilerLimit;
  if(unread)g.home();
  else useGarden.setState({...prior,daily:prior.daily&&(g.spoilerLimit===null||g.spoilerLimit>=38)});
}
