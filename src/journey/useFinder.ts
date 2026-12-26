import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useStore} from 'zustand';
import {useGarden} from '../state/store';
import {sightTargets} from '../scene/sightTargets';
import {walkingLines} from '../scene/walkingLines';
import {walkLine} from '../scene/walkLine';
import {captureGarden} from './photo';
import {preparedScene,type Trip,useRamble} from './ramble';
import {markSight,readableSights,useSights} from './sights';
import {bearing,guidePose,interpolatePose} from './viewfinder';

const aspect=()=>window.innerWidth/Math.max(1,window.innerHeight);
export function useFinder(trip:Trip,ready:boolean,covered:boolean){
  const settled=useRamble(s=>preparedScene(trip.id,s));
  const reflective=useRamble(s=>s.water==='ready');
  const hunting=useRamble(s=>!!s.hunt);
  const limit=useGarden(s=>s.spoilerLimit);
  const motion=useGarden(s=>s.motion);
  const found=useSights(s=>s.found);
  const allowed=useMemo(()=>readableSights(limit),[limit]);
  const view=allowed.find(s=>s.placeId===trip.id);
  const active=hunting&&!!view;
  const count=allowed.filter(v=>found.includes(v.placeId)).length;
  const mark=sightTargets[trip.id];
  const track=useMemo(()=>walkLine(walkingLines[trip.id]),[trip.id]);
  // Ordinary walking needs no live reticle. A sight hunt still samples
  // the exact camera on every movement, including turns without travel.
  const pose=useStore(trip.cursor,s=>active&&ready&&!covered?s:null)??trip.cursor.getState();
  const [ratio,resize]=useState(aspect),[moving,move]=useState(false),[pending,wait]=useState(false);
  const [card,preview]=useState<Blob>();
  const [shelf,open]=useState(false),[failed,warn]=useState(false);
  const cancelGuide=useRef<()=>void>(()=>{});
  const operation=useRef(0);
  const aim=bearing(track,mark,pose,ratio);

  useLayoutEffect(()=>{
    if(!active)return;
    // The recommended light belongs to the view. Visitors can change it
    // freely and leaving the activity restores their previous setting.
    useGarden.setState({season:mark.season,timeOfDay:mark.night?'night':'day'});
    useRamble.setState({sightId:trip.id});
    const measure=()=>resize(aspect());
    measure();
    window.addEventListener('resize',measure);
    return ()=>{
      window.removeEventListener('resize',measure);
      if(useRamble.getState().sightId===trip.id)useRamble.setState({sightId:undefined});
    };
  },[trip,mark,active]);

  useEffect(()=>{
    if(!hunting||!ready||covered){
      cancelGuide.current();
      wait(false);preview(undefined);open(false);warn(false);
    }
    return ()=>{operation.current++;cancelGuide.current();};
  },[hunting,trip,ready,covered,limit]);

  // Following the path and turning the camera are separate assists. Both
  // interpolate in the authored path coordinates, never through a wall.
  const guide=()=>{
    const start=trip.cursor.getState();
    const end=guidePose(track,mark,start);
    if(!motion||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      trip.cursor.setState({...end,advance:0,rotate:0});return;
    }
    const duration=Math.min(3300,550+Math.abs(end.distance-start.distance)*118);
    let frame=0,elapsed=0,previous=performance.now();
    const stop=(event?:Event)=>{
      if(event?.target instanceof Element&&event.target.closest('.sight-trigger')&&event.type==='pointerdown')return;
      cancelAnimationFrame(frame);move(false);cancelGuide.current=()=>{};
      window.removeEventListener('blur',stop);
      window.removeEventListener('pointerdown',stop,true);
      window.removeEventListener('wheel',stop,true);
      window.removeEventListener('keydown',interrupt,true);
    };
    const interrupt=(e:KeyboardEvent)=>{if(!e.repeat&&e.key.toLowerCase()!=='p')stop();};
    cancelGuide.current=stop;
    window.addEventListener('blur',stop);
    window.addEventListener('pointerdown',stop,true);
    window.addEventListener('wheel',stop,true);
    window.addEventListener('keydown',interrupt,true);
    move(true);
    trip.cursor.setState({advance:0,rotate:0});
    const advance=(now:number)=>{
      if(useRamble.getState().ready!==trip||document.hidden||!useRamble.getState().hunt){stop();return;}
      elapsed+=Math.max(0,Math.min(90,now-previous));previous=now;
      trip.cursor.setState(interpolatePose(start,end,elapsed/duration));
      if(elapsed<duration)frame=requestAnimationFrame(advance);
      else stop();
    };
    frame=requestAnimationFrame(advance);
  };
  const shoot=async()=>{
    const run=++operation.current;
    if(!view||!bearing(track,mark,trip.cursor.getState(),aspect()).aligned)return;
    wait(true);warn(false);
    trip.cursor.setState({advance:0,rotate:0});
    const valid=()=>{
      const state=useRamble.getState();
      return run===operation.current&&state.ready===trip&&state.sightId===trip.id&&preparedScene(trip.id,state);
    };
    try{
      let frame:Blob;
      try{frame=await captureGarden();}
      catch(error){
        // Give a renderer remounted after a context change one fresh draw.
        // A cancelled visit must never revive itself or claim a photograph.
        if(!valid()||document.hidden)throw error;
        await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
        if(!valid())return;
        frame=await captureGarden();
      }
      if(!valid())return;
      if(!bearing(track,mark,trip.cursor.getState(),aspect()).aligned)return;
      markSight(view,useGarden.getState().spoilerLimit);
      preview(frame);
    }catch{if(run===operation.current)warn(true);}
    finally{if(run===operation.current)wait(false);}
  };
  const locked=pending||!!card||shelf;
  const act=()=>{
    if(covered||!active||!ready||locked||moving)return;
    if(!aim.aligned)guide();
    else if(settled)void shoot();
  };
  return {view,settled,reflective,allowed,found,active,hunting,aim,mark,track,pose,moving,pending,locked,failed,act,
    count,limit,shelf,open,card,close:()=>{preview(undefined);open(false);}};
}
export type Finder=ReturnType<typeof useFinder>;
