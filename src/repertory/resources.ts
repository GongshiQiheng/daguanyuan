import {actorLoads} from '../loading/threeDelivery';
import {reserveStageModel,savesData} from '../loading/assetDelivery';
import {slowArrival} from '../loading/arrival';
import {prepareDecoder} from '../loading/modelDelivery';
import {releaseActorImages} from '../loading/actorImages';
import {useEffect,useLayoutEffect} from 'react';
import {useGLTF,useProgress} from '@react-three/drei';
import type {Object3D} from 'three';
import {characterAsset,characterRevision,type CharacterDetail} from '../scene/characterPresentation';
import type {AgentId} from '../simulation/types';
import {DetailResources} from '../scene/detailResources';
import {useReplay} from './navigation';

const base = import.meta.env.BASE_URL;
// Drei appends every FileLoader cancellation (also reported by GLTFLoader).
// Bound only the history of our GLBs, leaving other items and callbacks intact.
const stageError=(url:string)=>/^(?:.*\/)?(?:models\/(characters-stream|playhouses(?:\/court)?)\/[\w-]+\.glb|assets\/actor-head-[a-z]+-[a-f0-9]{20}\.bin)(?:\?|$)/.test(url);
useProgress.subscribe(({errors},previous)=>{
  if(errors===previous.errors||errors.length<=32)return;
  let excess=errors.filter(stageError).length-32;
  if(excess>0)useProgress.setState({errors:errors.filter(url=>!stageError(url)||excess--<=0)});
});
export const actorURL = (id:string,detail=false) => base+'models/characters-stream/'+id+(detail?'':'-low')+'.glb?v='+characterRevision;
export const setURL = (id:string) => base+'models/playhouses/'+id+'.glb';
type Kind = 'actor' | 'set';
export function createActorCache(clear:(url:string)=>void,loads=actorLoads) {
  return new DetailResources(url=>{loads.clear(url);clear(url)},{
    // The stage revisits low rigs. A portrait's high LOD is protected while
    // any canvas still uses or requests it, but never fills a standby slot.
    keepIdle:url=>/-low\.glb(?:\?|$)/.test(url),
    onRetain:(url,scene)=>loads.claim(url,scene),
    onDispose:releaseActorImages,
  });
}
const cache = {
  actor: createActorCache(url=>useGLTF.clear(url)),
  set: new DetailResources(url=>useGLTF.clear(url)),
};
const pool = (url:string) => url.includes('/playhouses/') ? cache.set : cache.actor;
function capacity(kind:Kind) {
  if(!useReplay.getState().request)return 0;
  const compact=window.innerWidth<=760;
  return kind==='set'?(compact?1:2):(compact?3:6);
}

// Suspense can be abandoned before any model commits. Register the request
// outside that boundary. A simulation, a daily encounter and a performance
// may all have the same decoded rig in use at once.
export function reserveStage(urls:string[],prefetch=false) {
  const release=[...new Set(urls)].map((url,index)=>{
    const done=pool(url).reserve(url),releaseModel=reserveStageModel(url,prefetch);
    useGLTF.preload(url,base+'draco/');
    // Direct performances bypass the entire garden bootstrap. Start the
    // shared decoder with the first requested stage GLB, not after its body.
    if(!prefetch&&index===0&&releaseModel&&!savesData())prepareDecoder();
    return ()=>{done();releaseModel?.()};
  });
  return ()=>{for (const done of release)done()};
}

/** Only the current programme can choose the following shot. Do not
 * discover other scenes here or warm the detailed portrait LOD. */
export function prepareNextStage(current:readonly string[],next:readonly string[]){
  const urls:string[]=[];
  let actors=0,sets=0;
  for(const url of new Set(next)){
    if(current.includes(url)||!url.startsWith(base))continue;
    const path=url.slice(base.length);
    if(actors<2&&/^models\/characters-stream\/[\w-]+-low\.glb\?v=[\w.-]+$/.test(path)){
      urls.push(url);actors++;
    }else if(sets<1&&/^models\/playhouses\/(?:court\/)?[\w-]+\.glb$/.test(path)){
      urls.push(url);sets++;
    }
  }
  if(!urls.length)return;
  let timer:number|undefined,release:(()=>void)|undefined;
  const stop=()=>{
    window.clearTimeout(timer);
    release?.();release=undefined;
  };
  const schedule=()=>{
    stop();
    if(!document.hidden&&!savesData())timer=window.setTimeout(()=>{
      if(!document.hidden&&!slowArrival())release=reserveStage(urls,true);
    },450);
  };
  schedule();
  document.addEventListener('visibilitychange',schedule);
  return ()=>{stop();document.removeEventListener('visibilitychange',schedule)};
}

export function useNextStage(current:readonly string[],next:readonly string[]|undefined,enabled:boolean){
  useEffect(()=>{
    if(enabled&&next&&typeof window!=='undefined')return prepareNextStage(current,next);
  },[current,next,enabled]);
}

// A deferred render may start loading the next rig and then be abandoned
// before it can mount. Reserve the requested LOD on the initial commit too.
export function reserveCharacter(id:AgentId,requested:CharacterDetail,current:CharacterDetail) {
  return reserveStage([characterAsset(id,'low',base),characterAsset(id,requested,base),characterAsset(id,current,base)]);
}

export function retryStage(urls:string[]) {
  // Do not retire a successful shared actor for a different missing URL.
  for (const url of urls) if(!pool(url).snapshot().urls.includes(url))pool(url).invalidate(url);
}

export function useStageResource(url:string,object:Object3D,kind:Kind) {
  useLayoutEffect(()=>cache[kind].retain(url,object,capacity(kind)),[url,object,kind]);
}

export function stageCacheSnapshot() {
  return {actors:cache.actor.snapshot(),sets:cache.set.snapshot()};
}
useReplay.subscribe(({request})=>{
  if(!request){
    cache.actor.resize(0);
    cache.set.resize(0);
  }
});
