import type {RepertoryScene} from './data';

export type ShotAddress={sceneId:string;beatId:string};
export const shotFragment=({sceneId,beatId}:ShotAddress)=>'#revisit='+sceneId+'&beat='+beatId;

// Only a public scene/beat pair travels in the fragment. No title, text,
// local session, episode, branch or arbitrary URL can be put into a request.
export function parseShot(fragment:string):ShotAddress|undefined{
  const parts=fragment.match(/^#revisit=((?:original80|cheng120)\.\d{3}\.[-a-z0-9]+)&beat=([-a-z0-9]+)$/);
  if(parts&&fragment.length<160)return {sceneId:parts[1],beatId:parts[2]};
}

// Always pass the reader's progress-filtered catalogue. A stale or hidden
// shot must not quietly open the nearest story or the current bookmark.
export function resolveShot(scenes:readonly RepertoryScene[],address?:ShotAddress){
  if(!address)return;
  const scene=scenes.find(s=>s.id===address.sceneId);
  const index=scene?.beats.findIndex(b=>b.id===address.beatId)??-1;
  if(scene&&index>=0)return {scene,index};
}
