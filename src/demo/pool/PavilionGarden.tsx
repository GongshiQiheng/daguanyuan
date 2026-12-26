import {useFrame} from '@react-three/fiber';
import {useLayoutEffect,useMemo,useRef,type RefObject} from 'react';
import type {Group} from 'three';
import {pavilionGarden} from './garden';

export function PavilionGarden({frame,model,phase,still,full}:{
  model:Group;phase:RefObject<number>;frame?:number|null;still:boolean;full:boolean;
}){
  const pool=useMemo(()=>pavilionGarden(full),[full]);
  const wind=useRef(0);
  useLayoutEffect(()=>pool.mount(model),[pool,model]);
  useLayoutEffect(()=>pool.dispose,[pool]);
  useFrame((_,dt)=>{
    if(frame!=null)wind.current=frame/30;
    else if(!still)wind.current+=Math.min(.08,dt);
    pool.time.value=still?0:wind.current+.16*Math.sin(phase.current*Math.PI);
  });
  return <primitive object={pool.group} dispose={null}/>;
}
