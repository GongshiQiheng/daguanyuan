import {useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {useGarden} from '../state/store';
import {estateSetting} from './estateSetting';

export default function EstateDress({placeId}:{placeId:string}){
 const low=useGarden(s=>s.qualityLevel==='low'),night=useGarden(s=>s.timeOfDay==='night');
 const setting=useMemo(()=>estateSetting(placeId,low,night),[placeId,low,night]);
 const invalidate=useThree(s=>s.invalidate);
 useLayoutEffect(()=>{
   invalidate();
   return setting?.dispose;
 },[setting,invalidate]);
 return setting?<primitive object={setting.root} dispose={null}/>:null;
}
