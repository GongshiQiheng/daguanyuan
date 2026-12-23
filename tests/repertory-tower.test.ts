import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,MathUtils,Mesh,Quaternion,Triangle,Vector3} from 'three';
import {expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {towerScene} from '../src/repertory/towerActions';
import {towerFurniture} from '../src/repertory/TowerProps';
import {towerShots} from '../src/scene/towerShots';
import {readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
const visit=data.scenes.find(s=>s.id===towerScene)!;
const [careful,invite,hand]=visit.beats.map(b=>stagePlan(visit,b,cast,false)!);
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

function actor(id:string){
  const {rig,root}=readActor(id);
  function play(p:Performance,t:number,still=false){
    const a=p.visible.find(v=>v.id===id)!;
    poseActor(rig,root,p,a,t,still,actorPhase(a.id),null,null);
    root.updateMatrixWorld(true);
  }
  const eyes=[rig.leftEye,rig.rightEye];
  const centre=()=>eyes[0].getWorldPosition(new Vector3()).lerp(eyes[1].getWorldPosition(new Vector3()),.5);
  const angle=(point:Vector3)=>Math.max(...eyes.map(e=>MathUtils.radToDeg(e.getWorldDirection(new Vector3())
    .angleTo(point.clone().sub(e.getWorldPosition(new Vector3()))))));
  return {rig,root,play,centre,angle};
}

it('keeps the porters off stage and follows the warning, invitation and upward glance',()=>{
  for(const p of [careful,invite,hand]){
    expect(p.set).toBe('threshold');
    expect(p.visible.map(a=>a.id)).toEqual(['liwan','liulaolao','baner']);
    expect(towerShots[p.id].night).toBe(false);
  }
  const caller=actor('liwan'),guest=actor('liulaolao'),boy=actor('baner');
  const up=new Vector3(.161,3.753,-3.076);
  caller.play(careful,.22);
  expect(caller.angle(up)).toBeLessThan(6);
  caller.play(careful,.54);
  expect(caller.angle(new Vector3(1.482,.761,.246))).toBeLessThan(6);
  caller.play(invite,.37);guest.play(invite,.37);
  expect(caller.angle(guest.centre())).toBeLessThan(7);
  expect(guest.angle(caller.centre())).toBeLessThan(7);
  for(const person of [caller,guest,boy]){
    person.play(invite,.966);
    expect(person.angle(up)).toBeLessThan(7);
  }
  const garden=towerFurniture(true),replay=towerFurniture(false);
  const tables=new Box3().setFromObject(garden);
  expect(tables.min.x).toBeGreaterThan(1.15);
  expect(tables.min.z).toBeGreaterThan(-.72);
  expect(new Box3().setFromObject(replay).min.z).toBeLessThan(-3);
  for(const mesh of [garden,replay]){mesh.geometry.dispose();mesh.material.dispose()}
});

async function walker(id:string,side:'left'|'right'){
  const person=actor(id);
  const model=await io.read('public/models/characters-stream/'+id+'-low.glb');
  const nodes=model.getRoot().listNodes();
  const part=(name:string)=>nodes.find(n=>n.getName()===name)!.getMesh()!;
  const hand=person.rig[side+'Hand'] as Mesh;
  hand.morphTargetDictionary={grasp:0};
  hand.morphTargetInfluences=[0];
  const mesh=part(hand.name),primitive=mesh.listPrimitives()[0];
  const index=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
  const delta=primitive.listTargets()[index].getAttribute('POSITION')!;
  const base=primitive.getAttribute('POSITION')!;
  const vertices=()=>Array.from({length:base.getCount()},(_,i)=>new Vector3().fromArray(base.getElement(i,[]))
    .addScaledVector(new Vector3().fromArray(delta.getElement(i,[])),hand.morphTargetInfluences![0]).applyMatrix4(hand.matrixWorld));
  const feet=[person.rig.leftLeg,person.rig.rightLeg].map(leg=>{
    const p=part(leg.name+'_Woven_silk').listPrimitives()[0].getAttribute('POSITION')!;
    const points=Array.from({length:p.getCount()},(_,i)=>new Vector3().fromArray(p.getElement(i,[])));
    const low=Math.min(...points.map(v=>v.y));
    const sole=points.filter(v=>v.y<low+.016);
    return ()=>Math.min(...sole.map(v=>v.clone().applyMatrix4(leg.matrixWorld).y));
  });
  return {...person,hand,vertices,indices:primitive.getIndices()!.getArray()!,ground:()=>Math.min(...feet.map(f=>f()))};
}

it('takes the child by the hand and keeps the grip through both strides and seeks',async()=>{
  const elder=await walker('liulaolao','left'),child=await walker('baner','right');
  const play=(t:number,still=false)=>{
    elder.play(hand,t,still);child.play(hand,t,still);
    return elder.hand.matrixWorld.clone().invert().multiply(child.hand.matrixWorld);
  };
  play(.042);
  const loose=elder.hand.matrixWorld.clone().invert().multiply(child.hand.matrixWorld);
  const held=play(.51);
  expect(loose.elements[12]).not.toBeCloseTo(held.elements[12],2);
  const {indices}=elder,skin=elder.vertices(),fingers=child.vertices(),near=new Vector3();
  let gap=Infinity;
  for(let i=0;i<indices.length;i+=3){
    const tri=new Triangle(skin[indices[i]],skin[indices[i+1]],skin[indices[i+2]]);
    for(const v of fingers)gap=Math.min(gap,tri.closestPointToPoint(v,near).distanceTo(v));
  }
  expect(gap).toBeLessThan(.002);
  expect(guestDistance()).toBeLessThan(7);
  function guestDistance(){return Math.max(child.angle(elder.centre()),elder.angle(child.centre()))}
  let change=0,lift=0,turn=0;
  const before=new Quaternion();
  for(let k=0;k<=180;k++){
    const t=k/180,m=play(t);
    if(t>.42){
      m.elements.forEach((v,i)=>{change=Math.max(change,Math.abs(v-held.elements[i]))});
      expect(elder.hand.morphTargetInfluences![0]).toBeCloseTo(.58,4);
      expect(child.hand.morphTargetInfluences![0]).toBeCloseTo(.471,4);
    }
    const head=elder.rig.head.getWorldQuaternion(new Quaternion());
    if(k)turn=Math.max(turn,MathUtils.radToDeg(head.angleTo(before))*30);
    before.copy(head);
    lift=Math.max(lift,Math.abs(elder.ground()),Math.abs(child.ground()));
  }
  expect(change).toBeLessThan(.00001);
  expect(turn).toBeLessThan(165);
  expect(lift).toBeLessThan(.011);
  expect(elder.root.position.z).toBeLessThan(-.7);
  expect(child.root.position.z).toBeLessThan(-.53);
  play(.073);
  play(.671,true).elements.forEach((v,i)=>expect(v).toBeCloseTo(held.elements[i],6));
  for(const person of [elder,child]){
    person.play(careful,.21);
    expect(person.hand.position.length()).toBeLessThan(.00001);
  }
});
