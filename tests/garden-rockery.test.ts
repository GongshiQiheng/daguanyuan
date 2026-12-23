import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {
  BatchedMesh,BufferAttribute,BufferGeometry,DoubleSide,Group,Matrix4,Mesh,
  MeshStandardMaterial,Ray,Vector3,
} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import manifest from '../public/scene-manifest.json';
import plans from '../data/canon/garden-shots.json';
import {sitePoint,placementFor} from '../src/scene/sitePlacements';
import {batchOverview} from '../src/scene/batchOverview';
import {screenOrigin,showRockery} from '../src/scene/rockery';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const shot=plans.shots.find(s=>s.sceneId==='original80.017.naming-path')!;
const origin=new Vector3(...screenOrigin);
const place={position:[...screenOrigin] as [number,number,number]};

// Keep the delivered positions, indices, parent transforms and place id.
// Use one limestone material so the test includes unrelated batched rocks.
async function read(file:string){
 const scene=new Group(),doc=(await io.read('public/models/'+file+'.glb')).getRoot();
 const material=new MeshStandardMaterial({name:'limestone'});
 for(const node of doc.listNodes()){
  if(!node.getMesh())continue;
  let id;
  for(let p:typeof node|null=node;p;p=p.getParentNode())id??=p.getExtras().placeId;
  for(const primitive of node.getMesh()!.listPrimitives()){
   const name=primitive.getMaterial()?.getName();
   if(file.startsWith('overview')&&name!=='limestone')continue;
   const g=new BufferGeometry();
   g.setAttribute('position',new BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!.slice(),3));
   g.setIndex(new BufferAttribute(primitive.getIndices()!.getArray()!.slice(),1));
   const mesh=new Mesh(g,name==='limestone'?material:new MeshStandardMaterial({name}));
   mesh.name=node.getName().replaceAll('.','');mesh.userData.placeId=id;
   new Matrix4().fromArray(node.getWorldMatrix()).decompose(mesh.position,mesh.quaternion,mesh.scale);
   scene.add(mesh);
  }
 }
 return scene;
}

function closedPieces(geometry:BufferGeometry){
 const p=geometry.getAttribute('position'),index=geometry.index!.array;
 const edges=new Map<number,number>(),parents=Array.from({length:p.count},(_,i)=>i);
 const root=(i:number)=>{let a=i;while(a!==parents[a])a=parents[a];return parents[i]=a};
 for(let i=0;i<index.length;i++){
  const a=index[i],b=index[i%3===2?i-2:i+1],key=Math.min(a,b)*p.count+Math.max(a,b);
  parents[root(a)]=root(b);edges.set(key,(edges.get(key)??0)+1);
 }
 expect([...edges.values()].every(count=>count===2)).toBe(true);
 const floor=new Map<number,number>();
 for(let i=0;i<p.count;i++){
  const component=root(i);
  floor.set(component,Math.min(floor.get(component)??Infinity,p.getY(i)));
 }
 expect([...floor.values()].every(y=>y<0)).toBe(true);
 return floor.size;
}

describe('chapter 17 · the perforated limestone screen',()=>{
 it.each(['overview-fast','overview-low','overview'])('restores every index and leaves other places untouched · %s',async file=>{
  expect(manifest.places.find(p=>p.id==='qujingtongyou')!.position).toEqual(screenOrigin);
  const source=await read(file),copy=source.children.map(o=>(o as Mesh).geometry.index!.array.slice());
  const target=batchOverview(source);
  const batch=target.children.find(o=>o instanceof BatchedMesh&&o.material.name==='limestone') as BatchedMesh;
  const original=batch.geometry.index!.array.slice(),p=batch.geometry.getAttribute('position');
  const restore=showRockery(target,'overview',true);
  let changed=0,untouched=0,intrusion=0,missed=0;
  for(let instance=0;instance<batch.userData.batchPlaceIds.length;instance++){
   const id=batch.userData.batchPlaceIds[instance];
   const matrix=batch.getMatrixAt(instance,new Matrix4());
   const {indexStart,indexCount}=batch.getGeometryRangeAt(batch.getGeometryIdAt(instance))!;
   for(let i=indexStart;i<indexStart+indexCount;i+=3){
    const v=new Vector3().fromBufferAttribute(p,original[i]).applyMatrix4(matrix);
    const local=!id&&v.z>102&&v.z<117&&Math.abs(v.x)<17;
    const altered=[0,1,2].some(k=>batch.geometry.index!.getX(i+k)!==original[i+k]);
    if(altered){changed++;if(!local)intrusion++}
    else{untouched++;if(local&&new Set(original.slice(i,i+3)).size===3)missed++}
   }
  }
  expect({intrusion,missed}).toEqual({intrusion:0,missed:0});
  expect(changed).toBeGreaterThan(2450);expect(untouched).toBeGreaterThan(changed);
  expect(source.children.every((o,i)=>(o as Mesh).geometry.index!.array.every((x,j)=>x===copy[i][j]))).toBe(true);
  restore();
  expect(batch.geometry.index!.array.every((v,i)=>v===original[i])).toBe(true);
  expect(target.children.every(o=>o instanceof BatchedMesh)).toBe(true);
  for(const o of target.children)(o as BatchedMesh).dispose();
 });

 it.each([false,true])('keeps the steps, actors and through-view clear, without detached rocks · low %s',async low=>{
  const target=batchOverview(await read('overview-fast'));
  const detail=await read((low?'places-low':'places')+'/qujingtongyou');
  const original=detail.children.slice();
  const pop=showRockery(target,'overview',low),release=showRockery(detail,'detail',low);
  expect(original.filter(o=>!o.visible)).toHaveLength(2);
  expect(original.find(o=>o.name.includes(low?'plants':'bark'))?.visible).toBe(true);
  expect(original.filter(o=>!o.visible).every(o=>/gardenstone|limestone/.test(o.name))).toBe(true);
  const bank=target.children.at(-1)!,peak=detail.children.at(-1)!;
  expect(bank.position.toArray()).toEqual(screenOrigin);
  expect(peak.position.length()).toBe(0);
  const meshes=[...bank.children,...peak.children] as Mesh<BufferGeometry,MeshStandardMaterial>[];
  expect(meshes.length).toBeLessThanOrEqual(7);
  expect(meshes.reduce((n,m)=>n+m.geometry.index!.count/3,0)).toBeLessThan(low?70000:130000);
  expect(meshes.filter(o=>o.material.name==='gardenstone').map(m=>closedPieces(m.geometry))).toEqual([3,1]);
  const trees=meshes.map(m=>new MeshBVH(m.geometry));
  const shoot=(from:Vector3,dir:Vector3)=>{
   const ray=new Ray(from,dir.clone().normalize());
   return Math.min(...trees.map(t=>t.raycastFirst(ray,DoubleSide)?.distance??Infinity));
  };
  const eye=new Vector3(...placementFor(shot).eye);
  let clear=Infinity,head=Infinity,steps=0;
  for(const x of [-.8,-.55,-.25,0,.25,.55,.8])for(const y of [.17,.8,1.25,1.63,1.88]){
   const to=new Vector3(...sitePoint(place,shot,[x,y,0])).sub(origin).sub(eye);
   clear=Math.min(clear,shoot(eye,to)-to.length());
  }
  expect(clear).toBeGreaterThan(.25);
  for(let z=.2;z>=-3.9;z-=.13)for(const x of [-3.82,-3.34,-2.89]){
   const up=new Vector3(0,1,0);
   const over=shoot(new Vector3(x,.175,z),up)+.175;
   const under=1.3-shoot(new Vector3(x,1.3,z),up.negate());
   if(under>.111)steps++;
   head=Math.min(head,over-Math.max(.08,under));
  }
  expect(head).toBeGreaterThan(1.89);
  expect(steps).toBeGreaterThan(10);
  const through=shoot(eye,new Vector3(-3.34,1.34,-.78).sub(eye));
  expect(through).toBeGreaterThan(9);expect(through).toBeLessThan(17);
  // At the height of the distant terrace, most sight lines must clear
  // the opening and reach the small grove beyond the bend.
  let filtered=0;
  for(const y of [.6,.66,.72])for(let i=0;i<15;i++){
   const d=shoot(eye,new Vector3(-5.55+i*.1,y,-7.4).sub(eye));
   if(d>9&&d<17)filtered++;
  }
  expect(filtered).toBeGreaterThan(30);
  let freed=0;
  for(const mesh of meshes){
   expect(mesh.material.map).toBeNull();
   mesh.geometry.addEventListener('dispose',()=>freed++);
   mesh.material.addEventListener('dispose',()=>freed++);
  }
  release();pop();pop();
  expect(freed).toBe(meshes.length*2);
  expect(detail.children.every(o=>o.visible)).toBe(true);
  expect(detail.children).toHaveLength(original.length);
  for(const o of target.children)(o as BatchedMesh).dispose();
 });
});
