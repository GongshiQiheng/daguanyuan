import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import {expect,it} from 'vitest';
import type {Manifest,ScenePlace} from '../src/data/types';
import {detailModel} from '../src/loading/assetDelivery';
import {siteShots} from '../src/repertory/court';
import {courtProgram} from '../src/repertory/courtProgram';
import type {Repertory} from '../src/repertory/data';
import {fictionCue} from '../src/repertory/fictionCue';
import {arrangeSilks} from '../src/scene/chamberSilk';
import {courtyardTrails} from '../src/scene/courtyardTrails';
import {shelterUniforms} from '../src/scene/gardenShelter';
import {finishMaterials} from '../src/scene/materials';
import {gardenSeason} from '../src/scene/seasonMaterials';
import {siteFrame} from '../src/scene/sitePlacements';
import {sight,walkLine} from '../src/scene/walkLine';

const ids=['yihongyuan','xiaoxiangguan','nuanxiangwu'];
const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
book.fiction=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const alternatives=book.fiction!.variations.flatMap(f=>f.options.flatMap(o=>{
  const cue=fictionCue(f,o);
  return cue&&ids.includes(cue.placeId)?courtProgram(book,cue).shots:[];
}));
const vec=(xyz:number[])=>new T.Vector3().fromArray(xyz);
type Part=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;

async function model(place:ScenePlace,low:boolean,alcoves=false){
  const path=detailModel(low?place.mobileModel!:place.model);
  const nodes=(await io.read('public/'+path)).getRoot().listNodes();
  const root=new T.Group();
  for(const node of nodes){
    if(!node.getName().includes('_silk')&&(!alcoves||!/(?:wood|roof|tile|tiledark)(?:\.\d+)?$/.test(node.getName())))continue;
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new T.BufferGeometry(),mat=new T.MeshStandardMaterial();
      mat.name=p.getMaterial()?.getName()??'';
      mat.userData={...p.getMaterial()?.getExtras()};
      g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      if(alcoves&&p.getIndices())g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!,1));
      const mesh=new T.Mesh(g,mat);
      mesh.matrixAutoUpdate=false;mesh.matrix.fromArray(node.getWorldMatrix());
      mesh.name=T.PropertyBinding.sanitizeNodeName(node.getName());
      root.add(mesh);
    }
  }
  expect(root.children.filter(o=>o.name.includes('_silk'))).toHaveLength(low?2:1);
  return root;
}

function checkSight(place:ScenePlace,parts:Part[]){
  const origin=vec(place.position),ray=new T.Raycaster();
  function visible(eye:T.Vector3,aim:T.Vector3,label:string){
    ray.set(eye,aim.clone().sub(eye).normalize());
    ray.far=eye.distanceTo(aim);
    const hit=ray.intersectObjects(parts,false)[0];
    if(hit)throw Error(place.id+' '+label+' obstructed by '+hit.object.name);
  }
  const line=walkLine(courtyardTrails[place.id]);
  for(let i=0;i<=300;i++){
    const {x,y,z,pan,pitch}=sight(line,{distance:line.length*i/300,tilt:0,turn:0});
    const eye=new T.Vector3(x,y,z).sub(origin);
    const ahead=new T.Vector3(Math.sin(pan)*Math.cos(pitch),Math.sin(pitch),-Math.cos(pan)*Math.cos(pitch));
    visible(eye,eye.clone().addScaledVector(ahead,3),'walk '+i);
  }
  for(const shot of [...siteShots,...alternatives].filter(s=>s.placeId===place.id)){
    for(const aspect of [.48,1.86])for(const phase of [0,.25,.5,.75,1]){
      const {position,target}=siteFrame(place,shot,1000*aspect,1000,phase);
      const eye=vec(position).sub(origin),aim=vec(target).sub(origin);
      visible(eye,aim,shot.sceneId+'/'+shot.beatId);
    }
  }
  if(place.id==='yihongyuan'){
    // Looking through both tied leaves used to hit the flat silk wall.
    for(const y of [1.87,2.15,2.55])for(const z of [-9.24,-9,-8.76])
      visible(vec([-1,y,z]),vec([-6.17,y,z]),'bed opening');
  }
}

it.each(ids)('fits both shipped %s models and removes only its own resources',async id=>{
  const place=manifest.places.find(p=>p.id===id)!;
  const counts:number[]=[];
  for(const low of [true,false]){
    const source=await model(place,low),scene=source.clone(true);
    const parent=new T.Group();
    parent.position.fromArray(place.position);parent.add(scene);
    parent.updateMatrixWorld(true);
    const originals=[...scene.children] as Part[];
    let disposed=0;
    for(const m of originals){
      m.geometry.addEventListener('dispose',()=>disposed++);
      m.material.addEventListener('dispose',()=>disposed++);
    }
    const release=arrangeSilks(scene,id,low),replay=arrangeSilks(scene,id,low);
    expect(originals.every(o=>!o.visible)).toBe(true);
    expect(source.children.every(o=>o.visible)).toBe(true);
    expect(scene.children.length).toBe(originals.length+1);
    const added=scene.getObjectByName('chamber-silk')!;
    const parts=added.children as Part[];
    expect(parts).toHaveLength(id==='yihongyuan'?2:1);
    let triangles=0;
    for(const mesh of parts){
      const {geometry:g,material:m}=mesh;
      expect(m.transparent||mesh.castShadow||!mesh.receiveShadow).toBe(false);
      expect(m.emissive.getHex()).toBe(0);
      expect(m.name).not.toBe('silk');
      triangles+=g.index!.count/3;
      for(const a of Object.values(g.attributes))expect(a.array.every(Number.isFinite)).toBe(true);
      const normal=g.attributes.normal,p=new T.Vector3();
      for(let i=0;i<normal.count;i++)if(p.fromBufferAttribute(normal,i).lengthSq()<.999)
        throw Error(mesh.name+' invalid normal '+i);
    }
    counts.push(triangles);
    expect(triangles).toBeLessThan(low?8000:15000);
    checkSight(place,parts);
    const resources=parts.flatMap(m=>[m.geometry,m.material,...m.material.map?[m.material.map]:[]]);
    let freed=0;
    for(const item of resources)item.addEventListener('dispose',()=>freed++);
    release();release();
    expect(freed).toBe(0);
    replay();replay();
    expect(freed).toBe(resources.length);
    expect(scene.children).toEqual(originals);
    for(const [i,n] of originals.entries()){
      expect(n.visible).toBe(true);
      expect(n.geometry).toBe((source.children[i] as Part).geometry);
      expect(n.material).toBe((source.children[i] as Part).material);
    }
    // Simulate a second mount on the same clone.
    const remount=arrangeSilks(scene,id,low);
    expect(scene.getObjectByName('chamber-silk')).not.toBe(added);
    remount();
    expect(disposed).toBe(0);
    for(const node of originals){node.geometry.dispose();node.material.dispose()}
  }
  expect(counts[0]).toBeLessThan(counts[1]);
});

it('keeps both gallery roofs cached and limits their cut to the room side',async()=>{
  const place=manifest.places.find(p=>p.id==='yihongyuan')!;
  for(const low of [true,false]){
    const source=await model(place,low,true),scene=source.clone(true);
    finishMaterials(scene);
    const corners=(scene.children as Part[]).filter(n=>['roof','tile','tiledark','wood','darkwood'].includes(n.material.name));
    const before=corners.map(n=>n.material);
    const detach=arrangeSilks(scene,place.id,low);
    expect(corners).toHaveLength(5);
    let freed=0;
    for(const [i,node] of corners.entries()){
      const m=node.material,ref=source.getObjectByName(node.name) as Part;
      expect(node.geometry).toBe(ref.geometry);
      expect(ref.material).toBe(before[i]);
      expect(m.customProgramCacheKey()).not.toBe(before[i].customProgramCacheKey());
      m.addEventListener('dispose',()=>freed++);
      const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof m.onBeforeCompile>[0];
      m.onBeforeCompile(shader,{} as T.WebGLRenderer);
      expect(shader.vertexShader).toContain('vChamberPoint=position');
      expect(shader.fragmentShader).toContain('alcove.x');
      expect(shader.fragmentShader).toContain('craftNoise(');
      expect(shader.uniforms.gardenLightSlope).toBe(shelterUniforms.gardenLightSlope);
      if(['tile','tiledark','roof'].includes(m.name))expect(shader.uniforms.uGardenSeason).toBe(gardenSeason);
    }
    detach();
    expect(freed).toBe(corners.length);
    for(const [i,node] of corners.entries())expect(node.material).toBe(before[i]);
    for(const node of source.children as Part[]){node.geometry.dispose();node.material.dispose()}
  }
});

it('leaves an unrelated decoration, a hidden source and a shifted bed alone',async()=>{
  const id='yihongyuan',modelScene=await model(manifest.places.find(p=>p.id===id)!,false);
  const original=modelScene.children[0] as Part;
  const shifted=original.clone(),decoration=original.clone();
  shifted.matrix.setPosition(0,1.4,0);
  decoration.name='yihongyuan_lantern_silk';
  original.visible=false;
  modelScene.add(shifted,decoration);
  const reset=arrangeSilks(modelScene,id,false);
  expect(modelScene.getObjectByName('chamber-silk')).toBeUndefined();
  reset();
  expect(modelScene.children.map(o=>o.visible)).toEqual([false,true,true]);
  original.geometry.dispose();original.material.dispose();
});
