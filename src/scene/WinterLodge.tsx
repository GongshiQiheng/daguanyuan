import {useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import type {ScenePlace} from '../data/types';
import {lodgeSetting} from './lodge';

export default function WinterLodge({place,compact}:{place:ScenePlace;compact:boolean}){
  const setting=useMemo(()=>lodgeSetting(place.id,compact),[place.id,compact]);
  const gl=useThree(s=>s.gl),invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(()=>{
    if(!setting)return;
    gl.shadowMap.needsUpdate=true;
    invalidate();
    return ()=>{
      setting.dispose();gl.shadowMap.needsUpdate=true;
    };
  },[setting,gl,invalidate]);
  return setting?<primitive object={setting.root} position={place.position} dispose={null}/>:null;
}
