import {create} from 'zustand';
import {useGarden} from '../state/store';
import {leaveCourt,useCourt} from '../repertory/court';
import {useSimulation,useStoryHost} from '../simulation/entry';
import {useReplay} from '../repertory/navigation';
import {closeBook,useVisit} from '../journey/visit';
import {useRamble} from '../journey/ramble';

export const useThread=create<{open:boolean}>(()=>({open:false}));
export const threadLink='#story=knock';
export const threadAvailable=(limit:number|null)=>limit===null||limit>=26;
const running=(s:ReturnType<typeof useSimulation.getState>)=>s.phase!=='ready'||s.automatic||!!s.preview||!!s.playback;
export function useThreadBusy(){
  const busy=useSimulation(running);
  const opening=useStoryHost(s=>s.status==='loading');
  return busy||opening;
}

// Wait for the old dialog to close and the destination to mount. A handoff
// to a courtyard, an IF branch or a different dialog owns its own focus.
function focusThread(open:boolean){
  if(typeof document==='undefined'||typeof requestAnimationFrame==='undefined')return;
  requestAnimationFrame(()=>{
    if(useThread.getState().open!==open||useSimulation.getState().open||useVisit.getState().opened||
      useReplay.getState().request||document.querySelector('dialog[open]'))return;
    const main=document.getElementById('garden-main');
    if(!main||document.activeElement?.closest('.thread-screen'))return;
    if(!open&&useGarden.getState().selectedPlaceId)return;
    const target=main.querySelector<HTMLElement>(open?'.thread-screen':'[data-thread-entry]:not(:disabled)');
    (target??main).focus({preventScroll:true});
  });
}

function enter(explicit:boolean){
  const g=useGarden.getState(),sim=useSimulation.getState();
  if(!g.data||!threadAvailable(g.spoilerLimit)||running(sim)||useStoryHost.getState().status==='loading'||
    useCourt.getState().session||useRamble.getState().trip||useVisit.getState().clean||
    useReplay.getState().request||useThread.getState().open)return false;
  if(typeof document!=='undefined'&&document.querySelector('dialog[open]:not(.visit-book)'))return false;
  if(!explicit&&(sim.open||g.tourState.status!=='idle'))return false;
  if(sim.open)sim.toggle();
  else if(g.tourState.status!=='idle')g.exitTour();
  closeBook();
  useGarden.setState({settingsOpen:false,sourcesOpen:false,indexOpen:false,galleryOpen:false,panelOpen:false});
  useThread.setState({open:true});
  focusThread(true);
  return true;
}
// A pasted link cannot interrupt an existing visit. Only a deliberate press
// on the story entrance can set aside an idle simulation or a garden tour.
export const beginThread=()=>enter(false);
export const startThread=()=>enter(true);

export function closeThread(){
  if(!useThread.getState().open)return;
  leaveCourt();
  useThread.setState({open:false});
  useGarden.getState().home();
  focusThread(false);
}
