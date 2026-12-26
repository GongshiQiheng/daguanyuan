import {createRequire} from 'node:module';
import {NodeIO,type Primitive} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {expect,it} from 'vitest';
import * as THREE from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import layout from '../config/garden.layout.json';
import {finishMaterials} from '../src/scene/materials';
import {completeGallery} from '../src/scene/gardenGallery';
import {fitGateScreens} from '../src/scene/gateScreens';
import {arrivalScreen} from '../src/scene/rockery';
import {grottoLantern,processionLight} from '../src/scene/arrivalLights';
import {processionGeometry} from '../src/scene/gateGeometry';
import {treeSurface} from '../src/scene/livingCrown';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
 .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

function decode(p:Primitive){
 const g=new THREE.BufferGeometry();
 for(const [name,key,size] of [['position','POSITION',3],['normal','NORMAL',3],['uv','TEXCOORD_0',2]] as const){
  const a=p.getAttribute(key);
  if(a)g.setAttribute(name,new THREE.BufferAttribute(a.getArray()!.slice(),size));
 }
 g.setIndex(new THREE.BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
 return g;
}

it('reconnects all six approaches to the water hall in the two fast deliveries only',async()=>{
 const points=layout.pathEdges.filter(e=>e.kind==='gallery'&&e.from!=='ouxiangxie'&&e.to!=='ouxiangxie')
  .flatMap(edge=>{
   const at=(id:string)=>{
    const [x,z]=layout.pathNodes.find(n=>n.id===id)!.position;
    return new THREE.Vector3(x,2,-z);
   };
   return [.17,.5,.83].map(t=>at(edge.from).lerp(at(edge.to),t));
  });
 expect(points).toHaveLength(18);
 for(const model of ['overview-fast','overview-fast-accents','overview-low']){
  const root=(await io.read('public/models/'+model+'.glb')).getRoot();
  const p=root.listMeshes().flatMap(m=>m.listPrimitives()).find(p=>p.getMaterial()?.getName()==='Baked_Mobile_landscape')!;
  const g=decode(p),before=g.index!.count;
  const material=new THREE.MeshStandardMaterial({name:p.getMaterial()!.getName()});
  material.userData=p.getMaterial()!.getExtras();
  const mesh=new THREE.Mesh(g,material);
  finishMaterials(mesh);
  const changed=model!=='overview-low';
  expect(mesh.geometry===g).toBe(!changed);
  expect(g.index!.count).toBe(before);
  expect(completeGallery(g)).toBe(mesh.geometry);
  expect(completeGallery(mesh.geometry)).toBe(mesh.geometry);
  expect((mesh.geometry.index!.count-before)/3).toBeLessThan(2700);
  const deck=new MeshBVH(mesh.geometry);
  for(const point of points){
   const down=new THREE.Ray(point,new THREE.Vector3(0,-1,0));
   const y=deck.raycastFirst(down,THREE.DoubleSide)?.point.y;
   expect(y,model).toBeGreaterThan(.95);
   expect(y,model).toBeLessThan(1.15);
  }
  if(changed)mesh.geometry.dispose();
  material.dispose();g.dispose();
 }
});

it.each(['places','places-low'])('fits complete gate leaves against the jambs without stretching a crossing triangle · %s',async tier=>{
 const root=(await io.read('public/models/'+tier+'/daguanyuan_gate.glb')).getRoot();
 const sides=new Set<string>();
 for(const node of root.listNodes())for(const p of node.getMesh()?.listPrimitives()??[]){
  const name=p.getMaterial()!.getName();
  if(!['latticewood','wood'].includes(name))continue;
  const g=decode(p),position=g.getAttribute('position') as THREE.BufferAttribute;
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({name}));
  mesh.name=node.getName();
  const x=new THREE.Vector3(),y=new THREE.Vector3();
  finishMaterials(mesh);
  const source=p.getAttribute('POSITION')!;
  const moved=new Uint8Array(source.getCount());
  let split=0,invalid=0;
  for(let i=0;i<source.getCount();i++){
   x.fromArray(source.getElement(i,[0,0,0]));
   y.fromBufferAttribute(position,i);
   if(x.equals(y))continue;
   moved[i]=1;
   sides.add([name,Math.sign(y.x),Math.sign(y.z)].join('/'));
   if(x.y!==y.y||Math.abs(y.x)<1.65||Math.abs(y.x)>3.1||Math.abs(y.z)>2.07)invalid++;
  }
  for(let i=0;i<g.index!.count;i+=3){
   const count=[0,1,2].reduce((s,j)=>s+moved[g.index!.getX(i+j)],0);
   if(count>0&&count<3)split++;
  }
  expect({split,invalid}).toEqual({split:0,invalid:0});
  const version=position.version;
  fitGateScreens(g,name==='latticewood');
  expect(position.version).toBe(version);
  mesh.material.dispose();g.dispose();
 }
 expect(sides.size).toBe(8);
});

it.each([true,false])('installs the full distant screen atomically, anchors the staged lamps, then restores the batch · low %s',low=>{
 const root=new THREE.Group();
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,111,1,0,111,1,1,111],3));g.setIndex([0,1,2]);
 const batch=new THREE.BatchedMesh(1,3,3,new THREE.MeshStandardMaterial({name:'limestone'}));
 batch.addInstance(batch.addGeometry(g));batch.userData.batchPlaceIds=[null];
 root.add(batch);
 const job=arrivalScreen(root,low);
 let part=job.next(),frames=0;
 while(!part.done){
  expect(batch.geometry.index!.getX(1)).toBe(1);
  expect(root.children).toHaveLength(1);
  part=job.next();frames++;
 }
 expect(frames).toBe(3);
 const display=root.children[1];
 const stone=(display.children[0] as THREE.Mesh).geometry;
 expect(stone.boundingBox!.min.x).toBeLessThan(-15);
 expect(stone.boundingBox!.max.x).toBeGreaterThan(14);
 const triangles=display.children.reduce((sum,m)=>sum+(m as THREE.Mesh).geometry.index!.count/3,0);
 expect(triangles).toBeLessThan(low?16000:24000);
 const [x,y,z]=grottoLantern;
 const bvh=new MeshBVH(stone);
 const back=new THREE.Ray(new THREE.Vector3(x,y+.54,z-111),new THREE.Vector3(0,0,-1));
 expect(bvh.raycastFirst(back,THREE.DoubleSide,0,1.45)).toBeTruthy();
 const lamp=processionGeometry(low);
 const p=lamp.getAttribute('position');
 let clearance=Infinity;
 for(let i=0;i<p.count;i++){
  if(p.getZ(i)+137<116)continue;
  clearance=Math.min(clearance,Math.abs(p.getX(i)));
 }
 expect(clearance).toBeGreaterThan(2.5);
 expect(lamp.index!.count/3).toBeLessThan(low?3300:5100);
 expect(processionLight.value).toBe(0);
 part.value();
 expect(batch.geometry.index!.getX(1)).toBe(1);
 expect(root.children).toHaveLength(1);
 batch.dispose();batch.material.dispose();g.dispose();lamp.dispose();
});

it.each([['white-blossom',6],['scholar-tree',0]] as const)('retains the source topology and every leaf tip on %s',async (file,species)=>{
 const root=(await io.read('public/models/vegetation/'+file+'.glb')).getRoot();
 for(const p of root.listMeshes().flatMap(m=>m.listPrimitives())){
  const g=decode(p),source=p.getAttribute('POSITION')!;
  const m=new THREE.MeshStandardMaterial({name:p.getMaterial()!.getName()});
  const count=g.index!.count;
  treeSurface(g,m,species);
  const pos=g.getAttribute('position') as THREE.BufferAttribute;
  const version=pos.version;
  expect(pos.count).toBe(source.getCount());
  expect(g.index!.count).toBe(count);
  expect(g.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
  if(m.name==='sunwen_leaf'||m.name==='sunwen_bark'){
   const a=new THREE.Vector3(),b=new THREE.Vector3(),uv=g.getAttribute('uv');
   let moved=0,wrong=0;
   for(let i=0;i<pos.count;i++){
    if(a.fromArray(source.getElement(i,[0,0,0])).equals(b.fromBufferAttribute(pos,i)))continue;
    moved++;
    if(m.name==='sunwen_leaf'&&Math.abs(uv.getY(i)-.5)>.01)wrong++;
   }
   expect(moved).toBeGreaterThan(100);
   expect(wrong).toBe(0);
  }
  treeSurface(g,m,species);
  expect(pos.version).toBe(version);
  g.dispose();m.dispose();
 }
});
