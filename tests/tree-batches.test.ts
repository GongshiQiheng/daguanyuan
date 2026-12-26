import {describe,expect,it} from 'vitest';
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Vector3} from 'three';
import site from '../public/scene-manifest.json';
import aesthetics from '../config/garden.sunwen.json';
import type {Manifest} from '../src/data/types';
import {bankTrees} from '../src/scene/GardenBanks';
import {groupTrees,nearTreeLimit,sameTrees,updateNearTrees,type Placement} from '../src/scene/treeBatches';

const tree=(x:number,species=0):Placement=>({position:[x,1,0],rotation:Math.PI/2,scale:[1,1,1],species});
const all=()=>true;

describe('garden tree batches',()=>{
 it('matches the original nearest-tree selection at every published courtyard camera',()=>{
  const manifest=site as unknown as Manifest;
  const planted=manifest.vegetation!.concat(bankTrees);
  for(const {cameraPosition,position} of manifest.places){
   const eye=new Vector3(...cameraPosition);
   const distance=(t:Placement)=>new Vector3(...t.position).distanceTo(eye)/t.scale[1];
   const close=planted.filter(t=>distance(t)<38||Math.hypot(t.position[0]-position[0],t.position[2]-position[2])<21);
   close.sort((a,b)=>distance(a)-distance(b));
   for(const limit of [0,3,16]){
    const {near,far}=groupTrees(planted,[],aesthetics.planting.species.length,eye,position,limit,all);
    const expected=close.slice(0,limit);
    expect(near.flat()).toHaveLength(expected.length);
    expect(near.flat().every(t=>expected.includes(t))).toBe(true);
    expect(near.flat().length+far.flat().length).toBe(planted.length);
   }
  }
 });

 it('retains instance order as the camera passes between the same two trees',()=>{
  const planted=[tree(1),tree(8),tree(16),tree(56,1)],street=[tree(0)];
  const sample=(x:number)=>groupTrees(planted,street,2,new Vector3(x,1,0),undefined,2,all);
  const first=sample(0),second=sample(6),third=sample(13);
  expect(first.near[0]).toEqual(planted.slice(0,2));
  expect(sameTrees(first.near[0],second.near[0])).toBe(true);
  expect(sameTrees(first.far[0],second.far[0])).toBe(true);
  expect(sameTrees(second.near[0],third.near[0])).toBe(false);
  expect(sameTrees(second.far[0],third.far[0])).toBe(false);
  expect(sameTrees(second.far[1],third.far[1])).toBe(true);
  expect(third.far[0]).toEqual([planted[0],street[0]]);
  expect(third.capacity).toEqual([4,1]);
 });

 it('keeps the authored distance limits, sightlines and fixed buffer capacities',()=>{
  const planted=[tree(38),tree(81),tree(80),tree(5),tree(59,1)];
  planted[4].scale[1]=2;
  const eye=new Vector3(0,1,0);
  const close=groupTrees(planted,[],2,eye,[60,0,0],nearTreeLimit,t=>t!==planted[3]);
  expect(close.near).toEqual([[planted[2]],[planted[4]]]);
  expect(close.far).toEqual([[planted[0],planted[1]],[]]);
  const coarse=groupTrees(planted,[],2,eye,undefined,0,all);
  expect(coarse.near).toEqual([[],[]]);
  expect(coarse.far[0]).toEqual(planted.slice(0,4));
  expect(close.capacity).toEqual(coarse.capacity);
 });

 it('reuses near buffers and refreshes static shadows only for incoming or outgoing casters',()=>{
  const geometry=new BoxGeometry(),material=new MeshBasicMaterial();
  const meshes=[0,1].map(()=>new InstancedMesh(geometry,material,nearTreeLimit));
  const points=[tree(4),tree(8)],buffer=meshes[0].instanceMatrix;
  expect(updateNearTrees(meshes,points,false)).toBe(false);
  expect(updateNearTrees(meshes,points,true)).toBe(true);
  expect(meshes.every(m=>m.castShadow&&m.visible&&m.count===2)).toBe(true);
  const previousVersion=buffer.version;
  expect(updateNearTrees(meshes,[],true)).toBe(true);
  expect(meshes.every(m=>!m.castShadow&&!m.visible&&m.count===0)).toBe(true);
  expect(buffer.version).toEqual(previousVersion);
  expect(updateNearTrees(meshes,[points[1]],false)).toBe(false);
  expect(meshes[0].instanceMatrix).toBe(buffer);
  const matrix=new Matrix4();
  for(const mesh of meshes){
   mesh.getMatrixAt(0,matrix);
   expect(new Vector3().setFromMatrixPosition(matrix).toArray()).toEqual(points[1].position);
   expect(mesh.boundingSphere?.containsPoint(new Vector3(...points[1].position))).toBe(true);
   mesh.dispose();
  }
  geometry.dispose();
  material.dispose();
 });
});
