import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {useGarden} from '../state/store';
import {useSceneryMotion} from './useSceneryMotion';
import {sightWildlife} from './sightWildlifeModel';

export default function SightWildlife({placeId}:{placeId:string}){
  const low=useGarden(s=>s.qualityLevel==='low');
  const night=useGarden(s=>s.timeOfDay==='night');
  const moving=useSceneryMotion(low?50:33);
  const invalidate=useThree(s=>s.invalidate);
  const model=useMemo(()=>sightWildlife(placeId,low),[placeId,low]);
  const elapsed=useRef(0);
  useLayoutEffect(()=>{
    if(!moving)elapsed.current=0;
    model?.pose(elapsed.current,night);
    invalidate();
  },[model,moving,night,invalidate]);
  useLayoutEffect(()=>model?.dispose,[model]);
  useFrame((_,delta)=>{
    if(!model||!moving||document.hidden)return;
    elapsed.current=(elapsed.current+Math.min(delta,.075))%model.period;
    model.pose(elapsed.current,night);
  });
  return model?<primitive object={model.root} dispose={null}/>:null;
}
