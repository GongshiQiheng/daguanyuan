import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {expect,it} from 'vitest';
import * as T from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import type {Manifest} from '../src/data/types';
import {siteShots} from '../src/repertory/court';
import type {Repertory} from '../src/repertory/data';
import {actorMark} from '../src/repertory/director';
import {courtProgram} from '../src/repertory/courtProgram';
import {siteFrame,sitePoint} from '../src/scene/sitePlacements';
import {entryTrails} from '../src/scene/entryTrails';
import {sight,walkLine} from '../src/scene/walkLine';
import {arrangePlums} from '../src/scene/cloisterPlumModel';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const place=manifest.places.find(p=>p.id==='longcuian')!;
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const vec=(xyz:number[])=>new T.Vector3().fromArray(xyz);
const origin=vec(place.position);
const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const shots=siteShots.filter(s=>s.placeId===place.id);
type Part=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;

async function load(low:boolean){
  const file=low?place.mobileModel!:place.model;
  const source=new T.Group(),walls=new T.Group();
  for(const node of (await io.read('public/'+file)).getRoot().listNodes()){
    const plants=/_bark|_flower|_leafdark|_plants/.test(node.getName());
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      const color=p.getAttribute('COLOR_0');
      if(color)g.setAttribute('color',new T.BufferAttribute(color.getArray()!,color.getElementSize(),color.getNormalized()));
      g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!,1));
      const m=new T.Mesh(g,new T.MeshStandardMaterial());
      m.matrixAutoUpdate=false;
      m.matrix.fromArray(node.getWorldMatrix());
      m.name=node.getName();
      (plants?source:walls).add(m);
    }
  }
  return {source,walls,dispose(){
    for(const room of [source,walls])for(const m of room.children as Part[]){
      m.geometry.dispose();m.material.dispose();
    }
  }};
}

function checkSight(parts:Part[]){
  const ray=new T.Raycaster();
  ray.firstHitOnly=true;
  const trace=(eye:T.Vector3,target:T.Vector3,name:string)=>{
    ray.set(eye,target.clone().sub(eye).normalize());
    ray.far=eye.distanceTo(target);
    if(ray.intersectObjects(parts,false).length)throw Error(name+' blocked by the plum trees');
  };
  const lane=walkLine(entryTrails.longcuian);
  for(let i=0;i<=300;i++){
    const {x,y,z,pan,pitch}=sight(lane,{distance:lane.length*i/300,tilt:0,turn:0});
    const eye=vec([x,y,z]).sub(origin);
    const ahead=vec([Math.sin(pan)*Math.cos(pitch),Math.sin(pitch),-Math.cos(pan)*Math.cos(pitch)]);
    trace(eye,eye.clone().addScaledVector(ahead,3.5),'walk '+i);
    for(const m of parts){
      if(m.geometry.boundsTree!.intersectsSphere(new T.Sphere(eye,.44)))throw Error('Canopy in walking path');
    }
  }
  expect(shots.length).toBeGreaterThanOrEqual(6);
  for(const shot of shots){
    const programme=courtProgram(book,shot),score=programme.scores[programme.start];
    for(const [width,height] of [[390,844],[1240,740]])for(const phase of [0,.25,.5,.75,1]){
      const frame=siteFrame(place,shot,width,height,phase);
      const eye=vec(frame.position).sub(origin);
      trace(eye,vec(frame.target).sub(origin),score.id);
      for(const actor of score.visible){
        const {x,z}=actorMark(score,actor,phase);
        for(const y of [.8,1.59])trace(eye,vec(sitePoint(place,shot,[x,y,z])).sub(origin),score.id+' '+actor.id);
      }
    }
  }
}

it.each([true,false])('fits both trees to the delivered cloister, low=%s',async low=>{
  const {source,walls,dispose}=await load(low);
  for(const m of walls.children as Part[])m.geometry.boundsTree=new MeshBVH(m.geometry);
  let springSize=0;
  for(const season of ['spring','summer','autumn','winter'] as const){
    const scene=source.clone(true);
    const parent=new T.Group();
    parent.position.copy(origin);parent.add(scene);
    parent.updateMatrixWorld(true);
    const originals=source.children as Part[],copy=scene.children.slice() as Part[];
    const release=arrangePlums(scene,low,season),again=arrangePlums(scene,low,season);
    const added=scene.getObjectByName('cloister-plums')!;
    expect(added.children).toHaveLength(2);
    const parts=added.children as Part[];
    // Move back to local coordinates before testing against the exported GLB.
    scene.removeFromParent();scene.updateMatrixWorld(true);
    let removed=0,created=0,disposed=0,owned=0;
    for(const [i,m] of copy.entries()){
      const before=originals[i].geometry;
      expect(m.geometry).not.toBe(before);
      expect(m.material).toBe(originals[i].material);
      expect(Object.keys(m.geometry.attributes)).toEqual(Object.keys(before.attributes));
      removed+=(before.index!.count-m.geometry.index!.count)/3;
      m.geometry.addEventListener('dispose',()=>disposed++);owned++;
    }
    expect(removed).toBe(low?6400:32356);
    for(const m of parts){
      const g=m.geometry;
      created+=g.index!.count/3;
      const normals=g.getAttribute('normal');
      if(!normals.array.every(Number.isFinite))throw Error('Nonfinite normals');
      g.boundsTree=new MeshBVH(g);
      m.raycast=acceleratedRaycast;
      for(const wall of walls.children as Part[]){
        if(g.boundsTree.intersectsGeometry(wall.geometry,wall.matrix))throw Error('Twig or edging hits '+wall.name);
      }
      for(const resource of [g,m.material,m.material.map]){
        if(resource){resource.addEventListener('dispose',()=>disposed++);owned++}
      }
    }
    expect(created).toBeLessThan(low?16000:43000);
    const [wood,flowers]=parts;
    const ice=wood.geometry.getAttribute('color'),pigment=flowers.geometry.getAttribute('color');
    let snow=0,petals=0;
    for(let i=0;i<ice.count;i++)if(ice.getZ(i)>.65)snow++;
    for(let i=0;i<pigment.count;i++)if(pigment.getX(i)>.61&&pigment.getY(i)<.2&&pigment.getZ(i)>.05)petals++;
    expect(snow>0).toBe(season==='winter');
    expect(petals>0).toBe(season==='winter'||season==='spring');
    if(season==='spring')springSize=pigment.count;
    if(season==='autumn')expect(pigment.count).toBeLessThan(springSize);
    checkSight(parts);
    release();release();
    expect(disposed).toBe(0);
    again();
    expect(disposed).toBe(owned);
    expect(scene.getObjectByName('cloister-plums')).toBeUndefined();
    for(const [i,m] of copy.entries())expect(m.geometry).toBe(originals[i].geometry);
  }
  dispose();
},15000);

it('retains the source when the export or planting position changes',async()=>{
  const {source,dispose}=await load(false),copy=source.clone(true),originals=copy.children as Part[];
  originals[1].matrix.setPosition(26,0,0);
  const release=arrangePlums(copy,false,'winter');
  expect(copy.getObjectByName('cloister-plums')).toBeUndefined();
  release();
  for(const [i,m] of originals.entries())expect(m.geometry).toBe((source.children[i] as Part).geometry);
  dispose();
});
