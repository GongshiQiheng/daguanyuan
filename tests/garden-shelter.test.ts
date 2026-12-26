import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {applyShelter,shelterBake,shelterSize,shelterSpan,shelterUniforms,skySlope} from '../src/scene/gardenShelter';
import {scheduleShelter} from '../src/scene/useGardenShelter';
import {completeThatch,fitRusticWindows} from '../src/scene/gardenThatch';
import {bankFeet,bankShrub} from '../src/scene/GardenBanks';
import {shadeTown} from '../src/scene/UrbanContext';
import {gardenSeason} from '../src/scene/seasonMaterials';
import {finishMaterials} from '../src/scene/materials';

function bake(source:THREE.Object3D){
 const work=shelterBake(source);
 let steps=0;
 while(true){
  const result=work.next();
  if(result.done)return {texture:result.value,steps};
  steps++;
 }
}
function at(texture:THREE.DataTexture,x:number,z:number){
 const cell=(v:number)=>Math.floor((.5+v/shelterSpan)*shelterSize);
 const first=4*(cell(z)*shelterSize+cell(x));
 return Array.from((texture.image.data as Uint8Array).slice(first,first+4));
}
function sheets(geometry:THREE.BufferGeometry){
 const index=geometry.index!,position=geometry.getAttribute('position');
 const corners:THREE.Vector3[]=[];
 for(let j=0;j<index.count;j+=3){
  const [a,b,c]=[0,1,2].map(i=>new THREE.Vector3().fromBufferAttribute(position,index.getX(j+i)));
  if(Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))<=2)continue;
  for(const p of [a,b,c])if(!corners.some(v=>v.distanceTo(p)<.004))corners.push(p);
 }
 return corners;
}
it('keeps eaves separate from the foundations, with the two cast directions registered to world space',()=>{
 const garden=new THREE.Group();
 garden.position.set(20,1,-6);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(8,.2,6),new THREE.MeshStandardMaterial({name:'roof'}));
 roof.position.y=3;
 const column=new THREE.Mesh(new THREE.BoxGeometry(1,1.6,1).toNonIndexed(),new THREE.MeshStandardMaterial({name:'wood'}));
 column.position.set(-8,.8,0);
 const furniture=new THREE.Mesh(new THREE.BoxGeometry(5,7,4),new THREE.MeshStandardMaterial({name:'silk'}));
 furniture.position.set(0,7,0);
 const paving=new THREE.Mesh(new THREE.BoxGeometry(30,.2,20),new THREE.MeshStandardMaterial({name:'paving'}));
 paving.position.y=-1;
 garden.add(roof,column,furniture,paving);
 const {texture}=bake(garden);
 expect(at(texture,20,-6).slice(0,2)).toEqual([41,0]);
 expect(at(texture,12,-6).slice(0,2)).toEqual([0,26]);
 expect(at(texture,14,-6).slice(0,2)).toEqual([0,0]);
 const sun=skySlope(false),moon=skySlope(true);
 expect(at(texture,22.65+sun.x*4.1,-6+sun.y*4.1)).toEqual([0,0,41,0]);
 expect(at(texture,16.65+moon.x*4.1,-7.5+moon.y*4.1)).toEqual([0,0,0,41]);
 expect(texture.minFilter).toBe(THREE.LinearFilter);
 expect(texture.generateMipmaps).toBe(false);
 expect(texture.image.data.byteLength).toBeLessThanOrEqual(2.25*1024*1024);
 texture.dispose();
});

it('keeps window frames and paper under all four actual roofs without moving the doorsills',async()=>{
 const draco=createRequire(import.meta.url)('draco3dgltf');
 const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 for(const id of ['daoxiangcun','luxuean']){
  const farm=id==='daoxiangcun';
  const halls=farm?[[0,-7,6.65,4.325,5.99],[-10,-10,2.9,3.325,5.29],[10,-10,2.9,3.325,5.29]]:
   [[0,-5,8.65,4.825,5.99]];
  for(const model of ['places/'+id,'places-low/'+id,'overview-shell-fast','overview-fast']){
   const root=(await io.read('public/models/'+model+'.glb')).getRoot();
   let originalPoke=0,remainingPoke=0,movedFootings=0;
   for(const n of root.listNodes().filter(n=>n.getName().includes(id))){
    for(const p of n.getMesh()?.listPrimitives()??[]){
     const name=p.getMaterial()?.getName()??'';
     if(!['rusticwood','screen'].includes(name))continue;
     const geometry=new THREE.BufferGeometry(),base=p.getAttribute('POSITION')!;
     const position=new THREE.BufferAttribute(base.getArray()!.slice(),3);
     geometry.setAttribute('position',position);
     const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({name}));
     mesh.name=n.getName();
     finishMaterials(mesh);
     const version=position.version;
     fitRusticWindows(mesh);
     expect(position.version).toBe(version);
     for(let i=0;i<position.count;i++){
      const [x,y,z]=base.getElement(i,[0,0,0]),newY=position.getY(i);
      if(y<=2.7&&newY!==y)movedFootings++;
      let limit=-Infinity;
      for(const [cx,cz,half,run,peak] of halls){
       const u=Math.abs(z-cz)/run;
       if(u<=1&&Math.abs(x-cx)<half+u)limit=Math.max(limit,peak-2.25*u);
      }
      if(!Number.isFinite(limit))continue;
      originalPoke=Math.max(originalPoke,y-limit);
      remainingPoke=Math.max(remainingPoke,newY-limit);
     }
     geometry.dispose();mesh.material.dispose();
    }
   }
   if(farm)expect(originalPoke,model).toBeGreaterThan(.35);
   expect(remainingPoke,model).toBe(0);
   expect(movedFootings,model).toBe(0);
  }
 }
});

it('covers the same permanent architecture in the real first view and full overview',async()=>{
 const draco=createRequire(import.meta.url)('draco3dgltf');
 const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 const {places}=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
 const references=new Map<string,THREE.Vector3[][]>();
 for(const id of ['daoxiangcun','luxuean']){
  const roofs=[];
  for(const tier of ['places','places-low']){
   const root=(await io.read('public/models/'+tier+'/'+id+'.glb')).getRoot();
   const primitive=root.listMeshes().flatMap(m=>m.listPrimitives()).find(p=>p.getMaterial()?.getName()==='thatch')!;
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!,3));
   g.setIndex(new THREE.BufferAttribute(primitive.getIndices()!.getArray()!,1));
   const points=sheets(g);
   expect(points).toHaveLength(id==='daoxiangcun'?18:6);
   roofs.push(points);g.dispose();
  }
  references.set(id,roofs);
 }
 for(const model of ['overview-shell-fast','overview-fast']){
  const garden=new THREE.Group();
  const root=(await io.read('public/models/'+model+'.glb')).getRoot();
  for(const node of root.listNodes()){
   for(const primitive of node.getMesh()?.listPrimitives()??[]){
    const geo=new THREE.BufferGeometry(),p=primitive.getAttribute('POSITION')!,index=primitive.getIndices();
    geo.setAttribute('position',new THREE.BufferAttribute(p.getArray()!,3));
    if(index)geo.setIndex(new THREE.BufferAttribute(index.getArray()!,1));
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({name:primitive.getMaterial()?.getName()??''}));
    mesh.name=node.getName();
    mesh.matrixAutoUpdate=false;
    mesh.matrix.fromArray(node.getWorldMatrix());
    garden.add(mesh);
    if(mesh.material.name==='thatch'){
     const display=mesh.clone();
     display.material.userData.deliveryPigment=true;
     finishMaterials(display);
     const id=mesh.name.includes('daoxiangcun')?'daoxiangcun':'luxuean';
     const corners=sheets(display.geometry);
     for(const reference of references.get(id)!){
      expect(corners).toHaveLength(reference.length);
      expect(reference.every(x=>corners.some(y=>x.distanceTo(y)<.005))).toBe(true);
     }
     expect(completeThatch(display)).toBe(display.geometry);
     expect(Object.keys(display.geometry.attributes)).toEqual(Object.keys(mesh.geometry.attributes));
    }
   }
  }
  const {texture,steps}=bake(garden);
  expect(steps).toBeGreaterThan(10);
  for(const {id,position:[x,y,z]} of places){
   let high=0;
   for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
    const [roof,wall]=at(texture,x+i,z+j);
    high=Math.max(high,id==='qujingtongyou'?wall:roof);
   }
   expect(high,model+' '+id).toBeGreaterThan((y+2)*10);
   expect(high,model+' '+id).toBeLessThan(255);
  }
  expect(at(texture,-153,-153)).toEqual([0,0,0,0]);
  texture.dispose();
 }
});

it('grounds static roots without casting a silhouette of a camera-facing tree',()=>{
 const work=shelterBake(new THREE.Group(),[...bankFeet,{position:[1,0,2],scale:[2,2,2]}]);
 let result=work.next();
 while(!result.done)result=work.next();
 const texture=result.value;
 const [roof,foot,sun,moon]=at(texture,1,2);
 expect([roof,sun,moon]).toEqual([0,0,0]);
 expect(foot).toBeGreaterThan(8);
 expect(at(texture,2.1,2)[1]).toBeLessThan(foot);
 expect(at(texture,3.3,2)).toEqual([0,0,0,0]);
 const shrub=bankShrub();
 expect(shrub.index!.count/3).toBeLessThanOrEqual(64);
 for(const a of Object.values(shrub.attributes))expect(a.array.every(Number.isFinite)).toBe(true);
 shrub.dispose();texture.dispose();
});

it('keeps the distant street lights, roof snow and mist in one instanced material program',()=>{
 const keys=new Set();
 for(const role of ['paper','roof','paving']){
  const m=new THREE.MeshStandardMaterial();
  m.userData.urbanRole=role;
  shadeTown(m);shadeTown(m);
  const shader={...THREE.ShaderLib.standard,uniforms:{} as Record<string,unknown>};
  m.onBeforeCompile(shader as Parameters<typeof m.onBeforeCompile>[0],{} as THREE.WebGLRenderer);
  expect(shader.vertexShader).toContain('instanceMatrix[3].xz');
  expect(shader.fragmentShader).toContain('float cityMist=');
  expect(shader.uniforms.uTownSeason).toBe(gardenSeason);
  expect(shader.uniforms.uTownLight).toBe(shelterUniforms.gardenLightSlope);
  expect(shader.uniforms.uTownRole).toEqual({value:new THREE.Vector3(Number(role==='roof'),Number(role==='paper'),Number(role==='paving'))});
  keys.add(m.customProgramCacheKey());
  m.dispose();
 }
 expect(keys.size).toBe(1);
});

it('shares one texture across seasons and materials, modifying only lit screens and paper at night',()=>{
 const keys=new Set<string>();
 for(const name of ['wood','screen','paper','paving','roof','cloth']){
  const material=new THREE.MeshStandardMaterial({name}),mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  finishMaterials(mesh);
  applyShelter(material);
  const shader={...THREE.ShaderLib.standard,uniforms:{} as Record<string,unknown>};
  material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0],{} as THREE.WebGLRenderer);
  const source=shader.fragmentShader;
  expect(source.match(/uniform sampler2D gardenShelterMap/g)??[]).toHaveLength(name==='cloth'?0:1);
  expect(source.includes('lightPool')).toBe(['screen','paper'].includes(name));
  expect(source.includes('eaveHeight-seasonWorld.y')).toBe(name==='paving');
  if(name!=='cloth'){
   expect(shader.uniforms.gardenShelterMap).toBe(shelterUniforms.gardenShelterMap);
   expect(source.indexOf('float skyLoss')).toBeGreaterThan(source.indexOf('#include <aomap_fragment>'));
   expect(source.indexOf('float skyLoss')).toBeLessThan(source.indexOf('vec3 outgoingLight'));
   expect(source).toContain('vDirectionalShadowCoord[0]');
  }
  keys.add(material.customProgramCacheKey());
  mesh.geometry.dispose();material.dispose();
 }
 expect(keys.size).toBeGreaterThanOrEqual(3);
});

it('defers work where idle callbacks are unavailable and releases the fallback timer',()=>{
 vi.useFakeTimers();
 vi.stubGlobal('window',{setTimeout,clearTimeout});
 vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>setTimeout(()=>cb(0),16));
 vi.stubGlobal('cancelAnimationFrame',clearTimeout);
 try{
  const garden=new THREE.Group(),install=vi.fn();
  const stop=scheduleShelter(garden,install);
  vi.advanceTimersByTime(32);
  expect(install).not.toHaveBeenCalled();
  stop();
  vi.runAllTimers();
  expect(install).not.toHaveBeenCalled();
  scheduleShelter(garden,install);
  vi.runAllTimers();
  expect(install).toHaveBeenCalledTimes(1);
  install.mock.calls[0][0].dispose();
  expect(vi.getTimerCount()).toBe(0);
 }finally{
  vi.unstubAllGlobals();
  vi.useRealTimers();
 }
});

it('leaves two frames for the first view, yields between slices and cancels scheduled work on exit',()=>{
 const frames=new Set<FrameRequestCallback>(),idle=new Set<IdleRequestCallback>();
 const frame=()=>{
  const cb=[...frames][0];frames.delete(cb);cb(0);
 };
 const step=()=>{
  const cb=[...idle][0];idle.delete(cb);cb({timeRemaining:()=>0,didTimeout:false});
 };
 vi.stubGlobal('window',{
  requestIdleCallback:(cb:IdleRequestCallback)=>{idle.add(cb);return 0;},
  cancelIdleCallback:()=>idle.clear(),
 });
 vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{frames.add(cb);return 0;});
 vi.stubGlobal('cancelAnimationFrame',()=>frames.clear());
 try{
  const garden=new THREE.Group(),install=vi.fn();
  const traverse=vi.spyOn(garden,'traverse');
  const cancel=scheduleShelter(garden,install);
  frame();
  expect(idle.size).toBe(0);
  frame();
  expect(traverse).not.toHaveBeenCalled();
  step();
  expect(traverse).toHaveBeenCalledTimes(1);
  expect(install).not.toHaveBeenCalled();
  cancel();
  expect(idle.size).toBe(0);
  const stop=scheduleShelter(garden,install);
  frame();frame();step();step();
  expect(install).toHaveBeenCalledTimes(1);
  expect(idle.size).toBe(0);
  install.mock.calls[0][0].dispose();
  stop();
 }finally{vi.unstubAllGlobals();}
});
