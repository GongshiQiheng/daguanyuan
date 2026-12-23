import {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import type {Object3D} from 'three';
import {showRockery, type RockLayer} from './rockery';

type Props={target:Object3D;layer:RockLayer;low:boolean};
export default function QujingRockery({target,layer,low}:Props){
 const invalidate=useThree(s=>s.invalidate);
 useLayoutEffect(()=>{
  const release=showRockery(target,layer,low);
  invalidate();
  return ()=>{release();invalidate()};
 },[target,layer,low,invalidate]);
 return null;
}
