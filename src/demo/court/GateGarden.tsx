import {useLayoutEffect,useMemo,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {makeCourt} from './garden.ts';

export function GateGarden({frame,model,phase,night,still,full}:{
  model:Group;phase:RefObject<number>;frame?:number|null;night:boolean;still:boolean;full:boolean;
}){
  const garden=useMemo(()=>makeCourt(night,full),[night,full,model]);
  const wind=useRef(0);
  useLayoutEffect(()=>{
    garden.mount(model);
    return garden.dispose;
  },[garden,model]);
  useFrame((_,dt)=>{
    if(frame!=null)wind.current=frame/30;
    else if(!still)wind.current+=Math.min(.077,dt);
    garden.time.value=still?0:wind.current+.084*Math.sin(phase.current*Math.PI);
  });
  return <primitive object={garden.overlays} dispose={null}/>;
}
