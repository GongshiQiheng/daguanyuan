import {Object3D,type InstancedMesh,type Vector3} from 'three';
import type {Manifest,Vec3} from '../data/types';

export type Placement=NonNullable<Manifest['vegetation']>[number];
export const nearTreeLimit=16;

// Placements are immutable. Keep each batch in planting order so a change in
// distance rank alone never changes its instance buffers or shadow casters.
export function sameTrees(a:readonly Placement[],b:readonly Placement[]){
 return a===b||a.length===b.length&&a.every((p,i)=>p===b[i]);
}

export function groupTrees(
 planted:readonly Placement[],street:readonly Placement[],species:number,
 eye:Vector3,focus:Vec3|undefined,limit:number,visible:(tree:Placement)=>boolean,
){
 const near=Array.from({length:species},()=>[] as Placement[]);
 const far=Array.from({length:species},()=>[] as Placement[]);
 const capacity=Array<number>(species).fill(0);
 const trees:Placement[]=[],candidates:{tree:Placement;distance:number}[]=[];
 for(const tree of planted){
  capacity[tree.species??0]++;
  if(!visible(tree))continue;
  trees.push(tree);
  if(!limit)continue;
  const [x,y,z]=tree.position;
  const distance=Math.hypot(x-eye.x,y-eye.y,z-eye.z)/tree.scale[1];
  if(distance<38||focus&&Math.hypot(x-focus[0],z-focus[2])<21)candidates.push({tree,distance});
 }
 const chosen=new Set(candidates.sort((a,b)=>a.distance-b.distance).slice(0,limit).map(c=>c.tree));
 for(const tree of trees)(chosen.has(tree)?near:far)[tree.species??0].push(tree);
 for(const tree of street){
  capacity[tree.species??0]++;
  far[tree.species??0].push(tree);
 }
 return {near,far,capacity};
}

// Return whether the static shadow map has gained, lost or moved casters.
// Low quality trees receive shadows but never contribute to the depth pass.
export function updateNearTrees(meshes:InstancedMesh[],points:readonly Placement[],detail:boolean){
 const casting=detail&&points.length>0;
 const refresh=casting||meshes.some(mesh=>mesh.castShadow);
 const pose=new Object3D();
 for(const [i,p] of points.entries()){
  pose.position.fromArray(p.position);
  pose.scale.fromArray(p.scale);
  pose.rotation.set(0,p.rotation,0);
  pose.updateMatrix();
  for(const mesh of meshes)mesh.setMatrixAt(i,pose.matrix);
 }
 for(const mesh of meshes){
  mesh.count=points.length;
  mesh.visible=points.length>0;
  mesh.castShadow=casting;
  if(mesh.visible){
   mesh.instanceMatrix.needsUpdate=true;
   mesh.computeBoundingSphere();
  }
 }
 return refresh;
}
