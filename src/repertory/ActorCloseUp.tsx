import {Suspense,useEffect,useLayoutEffect,useState} from 'react';
import {useGLTF} from '@react-three/drei';
import {useThree} from '@react-three/fiber';
import {deliveryEntries,savesData} from '../loading/assetDelivery';
import type {Entry} from '../loading/firstDelivery';
import {slowArrival} from '../loading/arrival';
import {useGarden} from '../state/store';
import {RenderGuard} from './RenderGuard';
import {reserveStage,useStageResource} from './resources';
import {headRoom,mountActorHead,type ActorView} from './actorFocus';

declare const __GARDEN_HEADS__:Record<string,Entry&{path:string}>;
const heads=typeof __GARDEN_HEADS__!=='undefined'?__GARDEN_HEADS__:{};
for(const entry of Object.values(heads))deliveryEntries[entry.path]=entry;

function MountedHead({view,url}:{view:ActorView;url:string}){
  const invalidate=useThree(s=>s.invalidate);
  const packet=useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,packet,'actor');
  const {id,source,model,rig,finish}=view;
  useLayoutEffect(()=>{
    const release=mountActorHead({id,source,model,rig,finish},packet);
    if(!release)return;
    invalidate();
    return ()=>{release();invalidate()};
  },[id,source,model,rig,finish,packet,invalidate]);
  return null;
}

// Only mount this boundary inside an already committed performer. A failed
// or suspended enhancement never takes the playhead or base actor with it.
function OptionalHead({view,url}:{view:ActorView;url:string}){
  const gl=useThree(s=>s.gl);
  const [requested,request]=useState(false);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    if(failed||savesData())return;
    let timer:number|undefined,release:(()=>void)|undefined;
    function schedule(){
      if(release)return;
      clearTimeout(timer);
      if(document.hidden)return;
      timer=window.setTimeout(()=>{
        const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory;
        if(document.hidden||slowArrival()||!headRoom(gl,memory))return;
        release=reserveStage([url],true);
        request(true);
      },680);
    }
    schedule();
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',schedule);
      release?.();
    };
  },[url,gl,failed]);
  return requested&&!failed?<RenderGuard fallback={null} onFailure={()=>fail(true)}>
    <Suspense fallback={null}><MountedHead view={view} url={url}/></Suspense>
  </RenderGuard>:null;
}

export function ActorCloseUp(view:ActorView){
  const high=useGarden(s=>s.qualityLevel==='high');
  const entry=heads[view.id];
  if(!high||!entry)return null;
  const url=import.meta.env.BASE_URL+entry.path+'?v='+entry.sha256.slice(0,20);
  return <OptionalHead key={url} view={view} url={url}/>;
}
