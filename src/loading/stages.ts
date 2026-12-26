import {useEffect,useState} from 'react';

/** Each timer starts after the previous layer had time to paint. Pausing
 * work doesn't rewind a layer or release a visible texture. In particular
 * a tab that resumes from a long reading session won't start all at once. */
export function useLoadingStages(ready:boolean,paused=false,conserve=false){
 const [stage,setStage]=useState(0);
 useEffect(()=>{
  if(!ready){setStage(0);return}
  if(paused||stage>=3)return;
  const gaps=conserve?[900,1600,2500]:[450,950,2100];
  const timer=setTimeout(()=>setStage(stage+1),gaps[stage]);
  return()=>clearTimeout(timer);
 },[ready,stage,paused,conserve]);
 return stage;
}

export function useOpenedLayer(active:boolean){
 const [seen,open]=useState(false);
 useEffect(()=>{if(active&&!seen)open(true)},[active,seen]);
 return active||seen;
}
