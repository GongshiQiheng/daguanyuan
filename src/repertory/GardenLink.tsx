import {ArrowUpRight, MapPin} from 'lucide-react';
import {useSimulation} from '../simulation/entry';
import {useGarden} from '../state/store';
import type {ReadingPath} from './readingPath';
import {atSite,enterCourt,leaveCourt,liveShot,rememberPage,resumeCourt,useCourt} from './court';
import {closeBook,headFor} from '../journey/visit';
import {isSaved,type StageScene} from './sceneSource';
import {locationNames} from './reading';
import {stageUnavailable} from './RenderGuard';

export function gardenDestination(scene:StageScene){
  if(isSaved(scene)||scene.certainty==='display_only'||scene.certainty==='unmodeled')return null;
  return scene.placeId;
}

export function GardenLink({scene,label,index,offset,side,path}:{scene:StageScene;label:string;index:number;offset:()=>number;side?:string;path?:ReadingPath}){
  const id=gardenDestination(scene);
  const place=useGarden(s=>id&&s.data?.places.find(p=>p.id===id));
  const current=useCourt(liveShot);
  const fixed=useGarden(s=>s.tourState.status!=='idle');
  const simulation=useSimulation(s=>s.open);
  const beat=scene.beats[index];
  // An audience member who chose one side of a wall may not see
  // the other cast until they explicitly switch to the common view.
  const mapped=!side&&!stageUnavailable()&&place&&beat&&atSite({sceneId:scene.id,beatId:beat.id},place.id);
  const visit=()=>{
    const garden=useGarden.getState();
    if(!place||isSaved(scene)||garden.tourState.status!=='idle'||useSimulation.getState().open||
      (garden.spoilerLimit!==null&&scene.chapter>garden.spoilerLimit))return;
    // Sample the actual frame at click time. The progress label refreshes
    // less often than the animation, particularly at double speed.
    const ms=Math.min(Math.round(offset()),beat.durationMs-1);
    const resumed=mapped&&resumeCourt(mapped,ms);
    if(!resumed)leaveCourt();
    closeBook();
    rememberPage({placeId:place.id,sceneId:scene.id,beatId:beat.id,title:scene.title,
      chapter:scene.chapter,index,path,offset:ms,side:side==='inner'||side==='outer'?side:undefined});
    if(resumed){
      requestAnimationFrame(()=>document.querySelector<HTMLElement>('.court-performance')?.focus({preventScroll:true}));
      return;
    }
    useGarden.setState({tab:'places'});
    headFor(place.id);
    if(mapped){
      enterCourt(mapped,ms);
      if(useCourt.getState().session)return;
    }
    requestAnimationFrame(()=>document.getElementById('garden-main')?.focus({preventScroll:true}));
  };
  const note=locationNames[scene.certainty];
  if(!place||fixed||simulation||!beat)return <span><MapPin size={14}/>{label}</span>;
  const back=!!mapped&&current===mapped;
  const title=mapped?(back?'回到':'在')+place.name+'看这一镜 · '+mapped.label:'去园中看'+place.name+'（'+note+'）';
  return <button type="button" className="garden-link" onClick={visit} title={title} aria-label={title}>
    <MapPin size={14}/><span>{label}</span><small>{back?'回园中':mapped?'园中看':scene.certainty==='residency_inference'?'推定':'游园'}</small><ArrowUpRight size={14}/>
  </button>;
}
