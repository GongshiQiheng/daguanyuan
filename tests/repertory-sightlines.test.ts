import {readFileSync} from 'node:fs';
import {Group,Mesh,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {readSet} from './setFixture';
import {readActor} from './performerFixture';
import {stagePlan,viewAt,type Performance,type Lens} from '../src/repertory/director';
import type {Repertory,RepertoryBeat} from '../src/repertory/data';
import {costume} from '../src/repertory/staging';
import {holdsVolume} from '../src/repertory/movement';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {isPulse,kerchief,pulseAt,tintedNails} from '../src/repertory/pulse';
import {petalsAt} from '../src/repertory/poetryActions';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const variants=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8')).variations as
 {sceneId:string;options:{beats:RepertoryBeat[]}[]}[];
const ids=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const shot=(id:string,b:string,compact=false)=>{
 const s=data.scenes.find(s=>s.id.endsWith('.'+id))!;
 const beat=s.beats.find(x=>x.id===b)??variants.find(v=>v.sceneId===s.id)!.options.flatMap(o=>o.beats).find(x=>x.id===b)!;
 return stagePlan(s,beat,ids,compact)!;
};

type SetFixture=Awaited<ReturnType<typeof readSet>>;
function frame(set:SetFixture,p:Performance,lens:Lens,aspect:number){
 const a=p.visible[0],{root,rig}=readActor(a.id,costume(p.scene,p.beat.id,a.id));
 const book=holdsVolume(p,a)?new Group():null;
 if(book)root.add(book);
 const camera=new PerspectiveCamera(36,aspect,.04,125);
 const ray=new Raycaster(),surfaces:Mesh[]=[];
 return (t:number)=>{
  set.pose(p,t);set.root.updateMatrixWorld(true);
  poseActor(rig,root,p,a,t,false,actorPhase(a.id),book,null);
  const head=rig.head.localToWorld(new Vector3(0,.057,.01));
  const view=viewAt(p,t,aspect,lens,head);
  camera.position.fromArray(view.eye);
  camera.lookAt(...view.aim);camera.fov=view.fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  surfaces.length=0;
  set.root.traverseVisible(o=>{if(o instanceof Mesh)surfaces.push(o)});
  const hit=(point:Vector3,room=.008)=>{
    ray.set(camera.position,point.clone().sub(camera.position).normalize());
    ray.near=.04;ray.far=camera.position.distanceTo(point)-room;
    return ray.intersectObjects(surfaces,false)[0]?.object;
  };
  const projects=(point:Vector3)=>{
    const v=point.clone().project(camera);
    return Math.abs(v.z)<1&&Math.abs(v.x)<.99&&v.y>-.75&&v.y<.96;
  };
  return {head,rig,hit,projects,camera};
 };
}

describe('visible through the delivered set and its moving parts',()=>{
 it.each([
  ['027.farewell','part','director',[0,.21,.43,.55]],
  ['027.farewell','part','wide',[.02,.17,.28,.47]],
  ['026.closed-door','if-own','director',[0,.06,.13,.55,1]],
  ['034.railing','moment','wide',[.17,.57,.89,1]],
  ['048.rhyme','mishear','wide',[0,.29,.55,.96]],
  ['048.rhyme','pace','wide',[.37,.51,.64,.75]],
  ['099.trust','moment','portrait',[0,.35,.77,.93,.98,1]],
  ['102.departure','moment','portrait',[.28,.63,.65,.88,.94,1]],
 ] as const)('keeps the %s / %s actor on this side of the scenery in %s',async(code,b,lens,times)=>{
  const set=await readSet(shot(code,b).set);
  try{
   for(const aspect of [1.11,1.78]){
    const p=shot(code,b,aspect<1.2);
    const pose=frame(set,p,lens,aspect);
    for(const t of times){
     const {head,hit,projects}=pose(t);
     expect(projects(head),code+' '+aspect+' at '+t).toBe(true);
     expect(hit(head,.065)?.name,code+' '+aspect+' at '+t).toBeUndefined();
    }
   }
  }finally{set.dispose()}
 });

 it('follows floating petals past the peach branch, without a near-camera obstruction',async()=>{
  const p=shot('023.read-west','petals'),set=await readSet(p.set);
  try{
   const pose=frame(set,p,'director',1.78);
   for(const t of [.595,.613,.68,.771,.855,.95,1]){
    const {camera,hit,projects}=pose(t);
    const center=new Vector3(.0,0,.1).unproject(camera);
    expect(hit(center.sub(camera.position).normalize().multiplyScalar(.75).add(camera.position))?.name).toBeUndefined();
    const petals=Array.from({length:60},(_,i)=>new Vector3(...petalsAt(p,t,i)));
    expect(petals.filter(projects).length,t+' in frame').toBeGreaterThan(20);
   }
  }finally{set.dispose()}
 });

 it('reveals the right wrist below the gauze but never shows Qingwen through the curtain',async()=>{
  const p=shot('051.revisit','moment'),set=await readSet(p.set);
  const cloth=kerchief(),nails=tintedNails();
  try{
   expect(isPulse(p.id)).toBe(true);
   expect(nails.attributes.position.count).toBe(2*17*5);
   expect(cloth.attributes.normal.array.every(Number.isFinite)).toBe(true);
   for(const lens of ['portrait','director'] as const)for(const aspect of [.53,1.11,1.78]){
    const pose=frame(set,p,lens,aspect);
    for(const t of [0,.37,.55,1,.55,0]){
     const {head,hit,projects,rig}=pose(t);
     const palm=rig.rightHand.localToWorld(new Vector3(0,-.278,.001));
     expect(hit(head,.065)?.name).toBe('gauze-silk');
     if(!t){
      expect(hit(palm)).toBeDefined();
     }else{
      expect(palm.distanceTo(pulseAt(t).palm)).toBeLessThan(.005);
      expect(projects(palm)).toBe(true);
      expect(hit(palm)?.name).toBeUndefined();
      const tip=rig.rightHand.localToWorld(new Vector3(-.01,-.434,-.019));
      expect(projects(tip),lens+' '+t+' '+aspect).toBe(true);
     }
    }
   }
   expect(pulseAt(.535).lay).toBe(0);
   expect(pulseAt(.74).lay).toBe(1);
  }finally{set.dispose();cloth.dispose();nails.dispose()}
 });
});
