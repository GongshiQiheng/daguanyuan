import {useEffect,useState,type ReactNode} from 'react';
import {useThree} from '@react-three/fiber';
import type {Manifest} from '../data/types';
import {loadPlanting,readyPlanting} from '../providers/nearPlanting';

/** Start the three GLTF loads in the same render. None of the base garden,
 * map, seasonal silhouettes or building geometry waits for the close beds. */
export default function NearPlanting({manifest,children}:{
  manifest:Manifest;children:(full:Manifest)=>ReactNode;
}){
  const [result,setResult]=useState<{source:Manifest;error?:unknown}>();
  const invalidate=useThree(s=>s.invalidate);
  const ready=readyPlanting(manifest);
  useEffect(()=>{
    if(ready){invalidate();return;}
    const controller=new AbortController();
    loadPlanting(manifest,controller.signal).then(()=>{
      if(!controller.signal.aborted)setResult({source:manifest});
    },error=>{
      if(!controller.signal.aborted)setResult({source:manifest,error});
    });
    return ()=>controller.abort();
  },[manifest,ready,invalidate]);
  if(result?.source===manifest&&result.error)throw result.error;
  return children(ready??manifest);
}
