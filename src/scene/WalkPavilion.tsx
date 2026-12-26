import {useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {useGarden} from '../state/store';
import {walkPavilionSetting} from './walkPavilionSetting';

export default function WalkPavilion({placeId}:{placeId:string}){
  const compact=useGarden(s=>s.qualityLevel==='low');
  const winter=useGarden(s=>placeId==='luxuean'&&s.season==='winter');
  const night=useGarden(s=>(placeId==='luxuean'||placeId==='aojingxiguan')&&s.timeOfDay==='night');
  const scrollsAtNight=night&&placeId==='aojingxiguan';
  const setting=useMemo(()=>walkPavilionSetting(placeId,compact,winter,scrollsAtNight),[placeId,compact,winter,scrollsAtNight]);
  const {gl,invalidate}=useThree();
  useLayoutEffect(()=>{
    const m=setting?.glazing;
    if(!m)return;
    m.emissive.set(night?'#ebae66':'#d7be8a');
    m.emissiveIntensity=night?.51:.145;
    invalidate();
  },[night,setting,invalidate]);
  useLayoutEffect(()=>{
    if(!setting)return;
    gl.shadowMap.needsUpdate=true;
    invalidate();
    return ()=>{
      setting.dispose();
      gl.shadowMap.needsUpdate=true;
      invalidate();
    };
  },[setting,gl,invalidate]);
  return setting?<primitive object={setting.root} dispose={null}/>:null;
}
