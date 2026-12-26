import {useLayoutEffect,useMemo,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {makeHill,type HillScene} from './hill';
import {evidenceAt,pickups,type HillEvidence} from './gathering';
import {driftingPetals} from './drift';

export function FlowerHill({frame,side,phase,still,full,...scene}:HillEvidence&{
  side:HillScene;phase:RefObject<number>;frame?:number|null;still:boolean;full:boolean;
}){
  const hill=useMemo(()=>makeHill(full),[full]);
  const wind=useRef(0);
  const landscape=useMemo(()=>hill.get(side),[hill,side]);
  const road=side==='return';
  const drift=useMemo(()=>side==='return'?null:driftingPetals(side,full),[side,full]);
  const picked=useMemo(()=>{
    const state=pickups();
    for(const kind of ['balsam','red'] as const)if(scene.gathered?.includes(kind))state[kind]=1;
    return state;
  },[landscape,scene.beat]);
  useLayoutEffect(()=>hill.dispose,[hill]);
  useLayoutEffect(()=>hill.releaseOthers(road),[hill,road]);
  useLayoutEffect(()=>drift?.dispose,[drift]);
  useLayoutEffect(()=>{if(!road)evidenceAt(landscape,side,scene,phase.current,0,picked,still);});
  useFrame((_,dt)=>{
    if(frame!=null)wind.current=frame/30;
    else if(!still)wind.current+=Math.min(dt,.08);
    hill.time.value=still?0:wind.current+.29*Math.sin(phase.current*Math.PI);
    if(!still)drift?.animate(wind.current);
    if(!road)evidenceAt(landscape,side,scene,phase.current,dt,picked,still);
  });
  return <>
    <primitive object={landscape} dispose={null}/>
    {!still&&drift&&<primitive object={drift.body} dispose={null}/>}
  </>;
}
