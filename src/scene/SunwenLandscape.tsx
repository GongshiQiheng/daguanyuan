import GardenBanks from './GardenBanks';
import {useLayoutEffect} from 'react';
import {useLoader} from '@react-three/fiber';
import * as THREE from 'three';
import {useSunwenLayer,type LayerProps} from '../loading/useSunwenLayer';
import {finishMaterials} from './materials';
import {firstGround} from './arrivalMaps';

/** The continuous ground stays resident when its surrounding plant beds swap. */
export default function SunwenLandscape(props:LayerProps){
 const {distant,local,replacement}=useSunwenLayer('landscape',props);
 const [light,soil,zones]=useLoader(THREE.TextureLoader,firstGround);
 useLayoutEffect(()=>{
  soil.colorSpace=THREE.SRGBColorSpace;
  for(const scene of [distant,local]){
   if(!scene)continue;
   finishMaterials(scene,light,soil,zones);
   scene.traverse(o=>{
    if(!(o instanceof THREE.BatchedMesh))return;
    o.castShadow=scene===local;o.receiveShadow=true;
    for(const [i,id] of (o.userData.batchPlaceIds as (string|null)[]).entries())o.setVisibleAt(i,scene!==distant||id!==replacement);
   });
  }
 },[distant,local,replacement,light,soil,zones]);
 return <><GardenBanks/><primitive object={distant}/>{local&&<primitive object={local}/>}</>;
}
