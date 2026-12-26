import {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import type {Object3D} from 'three';
import {useGarden} from '../state/store';
import {arrangePlums} from './cloisterPlumModel';

export default function CloisterPlum({scene,low}:{scene:Object3D;low:boolean}){
  const season=useGarden(s=>s.season);
  const {gl,invalidate}=useThree();
  useLayoutEffect(()=>{
    const detach=arrangePlums(scene,low,season);
    gl.shadowMap.needsUpdate=true;
    invalidate();
    return ()=>{
      detach();
      gl.shadowMap.needsUpdate=true;
      invalidate();
    };
  },[scene,low,season,gl,invalidate]);
  return null;
}
