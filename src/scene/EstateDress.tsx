import {useLayoutEffect,useMemo,useState} from 'react';
import {useThree} from '@react-three/fiber';
import {useGarden} from '../state/store';
import {estateSetting,furnishEstate} from './estateSetting';

type Setting=ReturnType<typeof estateSetting>;

export default function EstateDress({placeId}:{placeId:string}){
 const low=useGarden(s=>s.qualityLevel==='low'),night=useGarden(s=>s.timeOfDay==='night');
 const {gl,invalidate}=useThree();
 // The cloister is a required walking set. Street and tower ornaments are
 // independent of route geometry and can be assembled across several frames.
 const required=placeId==='longcuian';
 const room=useMemo(()=>required?estateSetting(placeId,low,night):null,[placeId,low,night,required]);
 const [ornaments,show]=useState<Setting>(null);
 const [failure,fail]=useState<Error>();
 useLayoutEffect(()=>{
  if(required)return;
  const work=furnishEstate(placeId,low,night);
  let frame=0;
  const advance=()=>{
   const start=performance.now();
   try{
    do{
     const step=work.next();
     if(step.done){show(step.value);return}
    }while(performance.now()-start<5);
    frame=requestAnimationFrame(advance);
   }catch(error){fail(error instanceof Error?error:new Error(String(error)))}
  };
  frame=requestAnimationFrame(advance);
  return ()=>cancelAnimationFrame(frame);
 },[placeId,low,night,required]);
 const setting=required?room:ornaments;
 useLayoutEffect(()=>{
   gl.shadowMap.needsUpdate=true;
   invalidate();
   return setting?.dispose;
 },[setting,invalidate,gl]);
 if(failure)throw failure;
 return setting?<primitive object={setting.root} dispose={null}/>:null;
}
