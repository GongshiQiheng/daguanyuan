import {useEffect,useLayoutEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import type {DataTexture,Object3D} from 'three';
import {useGarden} from '../state/store';
import {useCourt} from '../repertory/court';
import {shelterBake,shelterUniforms,skySlope,type Footing} from './gardenShelter';
import {bankFeet} from './GardenBanks';

// Wait for two visible frames before touching the shell. Work in short
// slices between frames, including on Safari without requestIdleCallback.
export function scheduleShelter(source:Object3D,install:(texture:DataTexture)=>void,feet?:readonly Footing[]){
  const job=shelterBake(source,feet);
  let frame=0,task:number|undefined;
  const idle=typeof window.requestIdleCallback==='function';
  function enqueue(){
    task=idle?window.requestIdleCallback(work,{timeout:120}):window.setTimeout(work,12);
  }
  function work(deadline?:IdleDeadline){
    const start=performance.now();
    // An animated camera can leave every idle callback with a zero budget.
    // Even then, avoid waiting one timeout per mesh chunk.
    const budget=deadline?.didTimeout?1:2.1;
    do{
      const part=job.next();
      if(part.done){
        install(part.value);
        return;
      }
    }while(performance.now()-start<budget&&(!deadline||deadline.didTimeout||deadline.timeRemaining()>.65));
    enqueue();
  }
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(enqueue);});
  return ()=>{
    cancelAnimationFrame(frame);
    if(task!==undefined){
      if(idle)window.cancelIdleCallback(task);
      else window.clearTimeout(task);
    }
  };
}

export function useGardenShelter(shell:Object3D){
  const invalidate=useThree(s=>s.invalidate);
  const night=useGarden(s=>s.timeOfDay==='night');
  const planting=useGarden(s=>s.data?.manifest.vegetation);
  const openRoom=useGarden(s=>s.cutaway&&s.hotspotId===s.selectedPlaceId+'-study'?
    s.data?.manifest.places.find(p=>p.id===s.selectedPlaceId):undefined);
  const start=useRef<number|null>(null);
  const {gardenLightSlope:slope,gardenOpening:opening,gardenShelterMap:map}=shelterUniforms;
  useLayoutEffect(()=>{
    const direction=skySlope(night);
    slope.value.set(direction.x,direction.y,direction.z,slope.value.w);
    if(openRoom){
      const {position,boundingBox}=openRoom;
      const radius=Math.hypot(
        Math.max(position[0]-boundingBox.min[0],boundingBox.max[0]-position[0]),
        Math.max(position[2]-boundingBox.min[2],boundingBox.max[2]-position[2])
      );
      opening.value.set(position[0],position[2],radius);
    }else opening.value.set(0,0,-10);
    invalidate();
  },[night,openRoom,invalidate,slope,opening]);
  useEffect(()=>{
    let field:DataTexture|undefined;
    const stop=scheduleShelter(shell,texture=>{
      field=texture;
      map.value=texture;
      start.current=performance.now();
      invalidate();
    },[...(planting??[]),...bankFeet]);
    return ()=>{
      stop();
      start.current=null;
      if(field&&field===map.value){map.value=null;slope.value.w=0;}
      field?.dispose();
    };
  },[shell,planting,invalidate,map,slope]);
  useFrame(()=>{
    const since=start.current;
    if(since===null)return;
    // A paused performance must stay paused. Only the opening view has a
    // brief transition after the field is ready. Keep no timer while idle.
    const animate=useGarden.getState().motion&&!useCourt.getState().session;
    const t=animate?Math.min(1,(performance.now()-since)/260):1;
    slope.value.w=t*t*(3-2*t);
    if(t<1)invalidate();
    else start.current=null;
  });
}
