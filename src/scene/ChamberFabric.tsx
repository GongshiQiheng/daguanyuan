import {useEffect} from 'react';
import {useThree} from '@react-three/fiber';
import type {Object3D} from 'three';
import {arrangeSilks} from './chamberSilk';

export default function ChamberFabric({scene,placeId,low}:{scene:Object3D;placeId:string;low:boolean}){
 const invalidate=useThree(s=>s.invalidate);
 // Run after the Detail clone has configured the original GLB's shadows.
 useEffect(()=>{
   const detach=arrangeSilks(scene,placeId,low);
   invalidate();
   return detach;
 },[scene,placeId,low,invalidate]);
 return null;
}
