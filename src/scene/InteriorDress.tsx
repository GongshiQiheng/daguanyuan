import {useLayoutEffect,useMemo} from 'react';
import {useGarden} from '../state/store';
import {useCourt} from '../repertory/court';
import {interiorSetting} from './interiorSets';

export default function InteriorDress({placeId}:{placeId:string}){
  const night=useGarden(s=>s.timeOfDay==='night');
  const visit=useCourt(s=>s.cast?.shot.chapter===40&&placeId==='xiaoxiangguan');
  const setting=useMemo(()=>interiorSetting(placeId,night,visit),[placeId,night,visit]);
  useLayoutEffect(()=>setting?.dispose,[setting]);
  return setting?<primitive object={setting.root} dispose={null}/>:null;
}
