import {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import type {Object3D} from 'three';
import {arrivalScreen,showRockery, type RockLayer} from './rockery';

type Props={target:Object3D;layer:RockLayer;low:boolean};
export default function QujingRockery({target,layer,low}:Props){
 const invalidate=useThree(s=>s.invalidate);
 const gl=useThree(s=>s.gl);
 useLayoutEffect(()=>{
  const refresh=()=>{gl.shadowMap.needsUpdate=true;invalidate()};
  if(layer==='arrival'){
   const job=arrivalScreen(target,low);
   let frame=0,release:(()=>void)|undefined;
   const advance=()=>{
    const part=job.next();
    if(!part.done){frame=requestAnimationFrame(advance);return}
    release=part.value;
    refresh();
   };
   frame=requestAnimationFrame(advance);
   return ()=>{cancelAnimationFrame(frame);if(release){release();refresh()}};
  }
  const release=showRockery(target,layer,low);
  refresh();
  return ()=>{release();refresh()};
 },[target,layer,low,invalidate,gl]);
 return null;
}
