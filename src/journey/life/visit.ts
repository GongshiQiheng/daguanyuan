import {create} from 'zustand';
import {useGarden} from '../../state/store';
import {useCourt} from '../../repertory/court';
import {useReplay} from '../../repertory/navigation';
import {useSimulation} from '../../simulation/entry';
import {knownReturns,useHistoryPage} from '../../fate/history';
import type {Result} from '../../fate/sequel';
import {useThread} from '../../fate/entry';
import {useRamble} from '../ramble';
import {closeBook,useVisit} from '../visit';

export type LifePlace='yihongyuan'|'dicuiting'|'xiaoxiangguan';
export function lifeAvailable(place:string|null,limit:number|null):place is LifePlace{
  const chapter=place==='yihongyuan'?26:place==='dicuiting'?27:place==='xiaoxiangguan'?23:0;
  return !!chapter&&(limit===null||limit>=chapter);
}

type View=Pick<ReturnType<typeof useGarden.getState>,'hotspotId'|'cutaway'|'closeView'|'panelOpen'|'planView'|'daily'>;
type Visit={place:LifePlace;before:View};
type Response='listen'|'detail';
type LifeState={visit?:Visit;response?:Response;preview?:Result};
export const useLife=create<LifeState>(()=>({}));
export const useLifeVisit=()=>useLife(s=>!!s.visit);
export const useLifeDetail=()=>useLife(s=>s.response==='detail');

let release:(()=>void)|undefined;
function leave(){
  release?.();
  release=undefined;
  useLife.setState({},true);
}
export function endLife(){
  const {visit}=useLife.getState();
  if(!visit)return false;
  leave();
  const g=useGarden.getState();
  if(g.selectedPlaceId===visit.place&&g.tourState.status==='idle'&&!g.daily&&!useCourt.getState().session)
    useGarden.setState({...visit.before,daily:visit.before.daily&&(g.spoilerLimit===null||g.spoilerLimit>=38)});
  return true;
}

export function viewReturn(result:Result){
  const {visit,response}=useLife.getState();
  if(visit?.place!=='yihongyuan')return;
  const seen=knownReturns(useHistoryPage.getState().page,useGarden.getState().spoilerLimit);
  if(!seen.includes(result))return;
  useLife.setState({preview:result===seen[0]?undefined:result,response:response??'listen'});
}

export function respondLife(response?:Response){
  const {visit,response:prior}=useLife.getState();
  if(!visit)return;
  useLife.setState({response:prior===response?undefined:response});
}

/** This visit borrows one camera. A new selection always wins over restoring
 * the earlier panel, and no observation advances a chapter or an IF branch. */
export function beginLife(place:string){
  const g=useGarden.getState(),court=useCourt.getState();
  if(!lifeAvailable(place,g.spoilerLimit)||!g.data?.manifest.places.some(p=>p.id===place)||
     g.tourState.status!=='idle'||useSimulation.getState().open||court.canvas.status!=='ready'||
     court.session||useRamble.getState().trip||useReplay.getState().request||useThread.getState().open)return false;
  if(useLife.getState().visit?.place===place)return true;
  if(useLife.getState().visit)leave();
  if(useVisit.getState().opened)closeBook();
  if(g.selectedPlaceId!==place)g.choosePlace(place);
  const {hotspotId,cutaway,closeView,panelOpen,planView,daily}=useGarden.getState();
  useGarden.setState({panelOpen:false,settingsOpen:false,sourcesOpen:false,galleryOpen:false,
    closeView:true,hotspotId:null,indexOpen:false,cutaway:false,daily:false,planView:false});
  useLife.setState({visit:{place,before:{hotspotId,cutaway,closeView,panelOpen,planView,daily}}});
  const garden=useGarden.subscribe((next,prev)=>{
    if(next.selectedPlaceId!==place||next.tourState.status!=='idle'||next.daily||next.hotspotId||
      next.panelOpen||next.indexOpen||next.planView||next.architecturalFocusId||next.cutaway||!next.closeView)leave();
    else if(next.spoilerLimit!==prev.spoilerLimit)endLife();
    else if(next.timeOfDay!==prev.timeOfDay&&useLife.getState().response==='listen')respondLife();
  });
  const session=useCourt.subscribe(s=>{if(s.session||s.canvas.status==='unavailable')leave();});
  const trip=useRamble.subscribe(s=>{if(s.trip)leave();});
  // Picture mode hides the controls but keeps the currently framed subject.
  const book=useVisit.subscribe(s=>{if(s.opened)leave();});
  const thread=useThread.subscribe(s=>{if(s.open)leave();});
  release=()=>{garden();session();trip();book();thread();};
  return true;
}
