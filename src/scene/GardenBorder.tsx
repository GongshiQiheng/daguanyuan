import {useEffect,useLayoutEffect,useMemo,type ReactNode} from 'react';
import {useThree} from '@react-three/fiber';
import {DoubleSide,MeshStandardMaterial,type BufferGeometry} from 'three';
import type {ScenePlace} from '../data/types';
import {weatherStones} from './gardenFloor';

/** One batch of stones and plants, owned only by the mounted courtyard. */
export function GardenBorder({place,geometry,children}:{place:ScenePlace;geometry:BufferGeometry;children?:ReactNode}){
  const material=useMemo(()=>{
    const m=new MeshStandardMaterial({name:'gardenstone',side:DoubleSide,vertexColors:true,roughness:.875});
    weatherStones(m);return m;
  },[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>()=>material.dispose(),[material]);
  const gl=useThree(s=>s.gl),invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(()=>{
    gl.shadowMap.needsUpdate=true;invalidate();
    return ()=>{gl.shadowMap.needsUpdate=true};
  },[gl,geometry,invalidate]);
  return <group name={'garden-border-'+place.id} position={place.position}>
    <mesh castShadow receiveShadow geometry={geometry} material={material}/>
    {children}
  </group>;
}
