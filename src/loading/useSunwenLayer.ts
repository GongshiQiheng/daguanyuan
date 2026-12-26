import './modelDelivery';
import {useDeferredValue,useEffect,useLayoutEffect,useMemo} from 'react';
import {useGLTF} from '@react-three/drei';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {batchOverview} from '../scene/batchOverview';
import {DetailResources} from '../scene/detailResources';
import {wornStones} from '../scene/courtStones';
import {curvedPetals} from '../scene/courtPetals';
import {onModelInterrupted} from './assetDelivery';

export type LayerProps={fast?:boolean;detailed?:boolean;placeId?:string|null;onPlaced?:(id:string|null)=>void};
type Layer='architecture'|'landscape';
const base=import.meta.env.BASE_URL;
onModelInterrupted(path=>useGLTF.clear(base+path));

// Both layers share one GLB and its textures. Release only after both layers
// have switched, keeping one recently visited sector for immediate backtracking.
// Track by object as well as URL: a garden reset can replace an entire GLB.
const sectors=new DetailResources(url=>useGLTF.clear(url));

export function useSunwenLayer(layer:Layer,{placeId,fast=false,detailed=true,onPlaced}:LayerProps){
 const url=base+'models/sunwen-'+layer+'-fast.glb';
 const global=useGLTF(url);
 const target=placeId&&!fast&&detailed?base+'models/sunwen-fast/'+placeId+'.glb':null;
 const current=useDeferredValue(target,null);
 useLayoutEffect(()=>target?sectors.reserve(target):undefined,[target]);
 const model=useGLTF(current??url);
 const {invalidate,gl}=useThree();
 const distant=useMemo(()=>batchOverview(global.scene.clone(true)),[global]);
 const local=useMemo(()=>{
  if(!current)return null;
  const group=new THREE.Group();
  for(const node of model.scene.children)if(node.userData.deliveryLayer===layer)group.add(node.clone(true));
  if(layer==='landscape')group.traverse(o=>{
   if(!(o instanceof THREE.Mesh)||o.geometry.userData.wornStones||o.geometry.userData.courtPetals)return;
   const name=o.material.name;
   const detail=name==='garden_edge'?wornStones(o.geometry):
    /^sunwen_(white|iris|pink)$/.test(name)?curvedPetals(o.geometry):null;
   if(detail){
    o.geometry.copy(detail);
    o.material.vertexColors=true;
   }
  });
  return group.children.length?batchOverview(group):null;
 },[current,model,layer]);
 useLayoutEffect(()=>{
  if(!onPlaced||!placeId||!target||current!==target)return;
  onPlaced(placeId);
  return ()=>onPlaced(null);
 },[onPlaced,placeId,current,target]);
 useLayoutEffect(()=>current?sectors.retain(current,model.scene,2):undefined,[model,current]);
 useLayoutEffect(()=>{
  gl.shadowMap.needsUpdate=true;
  invalidate();
 },[distant,local,gl,invalidate]);
 useEffect(()=>retainBatches(distant),[distant]);
 useEffect(()=>local?retainBatches(local):undefined,[local]);
 return {distant,local,replacement:local?local.children[0]?.userData.batchPlaceIds?.[0] as string|undefined:undefined};
}

const cleanup=new WeakMap<THREE.Group,ReturnType<typeof setTimeout>>();
function retainBatches(scene:THREE.Group){
 // StrictMode replays setup/cleanup while keeping the same GPU batch.
 clearTimeout(cleanup.get(scene));cleanup.delete(scene);
 return ()=>{
  cleanup.set(scene,setTimeout(()=>{
   cleanup.delete(scene);
   scene.traverse(o=>{if(o instanceof THREE.BatchedMesh)o.dispose();});
  },0));
 };
}
