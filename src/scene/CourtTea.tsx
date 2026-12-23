import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {useCourt} from '../repertory/court';
import {teaSetting} from './teaVessels';

export function CourtTea({placeId}:{placeId:string}){
  const setting=useMemo(()=>teaSetting(placeId),[placeId]);
  useLayoutEffect(()=>setting?.dispose,[setting]);
  useFrame(()=>{
    if(!setting?.update)return;
    const cast=useCourt.getState().cast;
    if(cast)setting.update(cast.phase.current);
  });
  return setting?<primitive object={setting.root} dispose={null}/>:null;
}

export default CourtTea;
