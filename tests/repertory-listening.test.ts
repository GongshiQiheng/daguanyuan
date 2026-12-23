import {existsSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Group,MathUtils,Mesh,Quaternion,Triangle,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {listening} from '../src/repertory/listening';
import {listeningNotes} from '../src/repertory/listeningNotes';
import {contacts,holdsVolume} from '../src/repertory/movement';
import {actorPhase,poseActor,sharedContacts} from '../src/repertory/poseActor';
import {speechAt} from '../src/repertory/speech';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(id:string,compact=false){
  const [name,beat]=id.split('/');
  const scene=data.scenes.find(s=>s.id===name)!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,compact)!;
}

function player(p:Performance,id:string,detail=false){
  const a=p.visible.find(v=>v.id===id)!;
  const look=costume(p.scene,p.beat.id,id);
  const high=detail&&existsSync('public/models/characters-stream/'+look+'.glb');
  const {rig,root}=readActor(id,look,high);
  const book=holdsVolume(p,a)?new Group():null;
  if(book)root.add(book);
  const eyes=[rig.leftEye,rig.rightEye];
  function pose(t:number,still=false){
    poseActor(rig,root,p,a,t,still,actorPhase(id),book,null);
    root.updateMatrixWorld(true);
  }
  const centre=()=>eyes[0].getWorldPosition(new Vector3()).lerp(eyes[1].getWorldPosition(new Vector3()),.5);
  const error=(target:Vector3)=>Math.max(...eyes.map(eye=>MathUtils.radToDeg(eye.getWorldDirection(new Vector3())
    .angleTo(target.clone().sub(eye.getWorldPosition(new Vector3()))))));
  return {a,rig,pose,centre,error};
}

describe('attention between lines',()=>{
  it.each([false,true])('follows only voices present in this cut, compact=%s',compact=>{
    for(const [id,roles] of Object.entries(listeningNotes)){
      const score=shot(id,compact);
      const cast=score.visible.map(a=>player(score,a.id,!compact));
      for(const name of Object.keys(roles!)){
        const person=cast.find(c=>c.a.id===name);
        if(compact&&!person)continue;
        const label=id+' '+name;
        const {a,rig,pose,error}=person!;
        expect(holdsVolume(score,a),label).toBeFalsy();
        pose(0);
        const feet=[rig.leftLeg,rig.rightLeg].map(leg=>leg.getWorldPosition(new Vector3()));
        let slip=0,contact=0,speaking=0,distance=Infinity;
        const angles:number[]=[];
        for(let k=0;k<=24;k++){
          const t=k/24;
          pose(t);
          for(const [j,leg] of [rig.leftLeg,rig.rightLeg].entries()){
            slip=Math.max(slip,leg.getWorldPosition(new Vector3()).distanceTo(feet[j]));
          }
          contact+=contacts(score,name,t).length+sharedContacts(score,a,t).length;
          speaking+=speechAt(score,a,t).voice;
          distance=Math.min(distance,palm(rig,'left').distanceTo(palm(rig,'right')));
          const voices=cast.filter(v=>speechAt(score,v.a,t).voice>.2);
          if(voices.length!==1)continue;
          voices[0].pose(t);
          angles.push(error(voices[0].centre()));
        }
        expect(slip,label).toBeLessThan(.0001);
        expect(distance,label).toBeGreaterThan(.061);
        expect(speaking+contact,label).toBe(0);
        // A shift to a different speaker or a deliberate downward glance
        // takes time. Check typical alignment, not every transitional frame.
        expect(angles.sort((a,b)=>a-b)[angles.length>>1],label).toBeLessThan(9);
      }
    }
  });

  it('turns eyes before neck, shoulders and hands when Yuanyang answers',()=>{
    const p=shot('original80.040.granny-banquet/plan');
    const {rig,pose}=player(p,'liwan');
    const angles=(t:number)=>{
      pose(t,true);
      return [rig.leftEye,rig.head,rig.body].map(o=>o.getWorldQuaternion(new Quaternion()));
    };
    const initial=angles(.45);
    const delta=(t:number)=>angles(t).map((q,i)=>MathUtils.radToDeg(q.angleTo(initial[i])));
    const start=delta(.504);
    expect(start[0]).toBeGreaterThan(9);
    expect(start[1]+start[2]).toBeLessThan(.1);
    const follow=delta(.52);
    expect(follow[1]).toBeGreaterThan(2);
    expect(follow[2]).toBeLessThan(.4);
    expect(delta(.67)[2]).toBeGreaterThan(20);
    const before=rig.body.worldToLocal(palm(rig,'right'));
    pose(.787,true);
    expect(rig.body.worldToLocal(palm(rig,'right')).y-before.y).toBeGreaterThan(.02);
    const snapshot=()=>Object.values(rig).flatMap(o=>o.matrixWorld.elements);
    const still=snapshot();
    pose(.917);pose(.153);pose(.787,true);
    expect(snapshot()).toEqual(still);
  });

  it('lets the two sisters react in turn and keeps the banquet still on the punchline',()=>{
    const p=shot('original80.037.poetry-club/roles');
    const change=(id:string)=>{
      const {rig,pose}=player(p,id);
      pose(.06,true);
      const before=rig.leftEye.getWorldDirection(new Vector3());
      pose(.101,true);
      return MathUtils.radToDeg(before.angleTo(rig.leftEye.getWorldDirection(new Vector3())));
    };
    expect(change('yingchun')).toBeGreaterThan(6);
    expect(change('xichun')).toBeLessThan(.2);
    for(const key of ['040.granny-banquet/pause','040.granny-banquet/egg','045.swallows/confide',
      '048.learn-poetry/review','037.poetry-club/timer']){
      const p=shot('original80.'+key);
      for(const a of p.visible)expect(listening(p,a,.49,actorPhase(a.id))).toBeUndefined();
    }
    const a=p.visible[1];
    expect(listening({...p,id:p.scene.id+'/if-roles'},a,.49,actorPhase(a.id))).toBeUndefined();
  });
});

// Only the stream receives a stroke of the beard. Test the actual curled
// fingers against the short locks, not the palm anchor or a proxy sphere.
it('slides the fingers down the beard during the silent nod at Qinfang',async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const p=shot('original80.017.revisit/moment');
  const {rig,pose}=player(p,'jiazheng');
  const doc=await io.read('public/models/characters-stream/jiazheng-low.glb');
  const nodes=doc.getRoot().listNodes();
  const locks:Triangle[]=[];
  const hair=nodes.find(n=>n.getName().endsWith('cranium_Combed_dark_hair'))!.getMesh()!;
  for(const prim of hair.listPrimitives()){
    const pos=prim.getAttribute('POSITION')!,indices=prim.getIndices()!.getArray()!;
    const v=Array.from({length:pos.getCount()},(_,i)=>new Vector3().fromArray(pos.getElement(i,[])));
    for(let i=0;i<indices.length;i+=3){
      const tri=[v[indices[i]],v[indices[i+1]],v[indices[i+2]]];
      if(tri.every(pt=>pt.y<-.047&&pt.z>.055&&Math.abs(pt.x)<.031))locks.push(new Triangle(...tri));
    }
  }
  expect(locks.length).toBeGreaterThan(100);
  const hand=rig.rightHand as Mesh;
  const model=nodes.find(n=>n.getName()===hand.name)!.getMesh()!;
  const index=(model.getExtras().targetNames as string[]).indexOf('grasp');
  const part=model.listPrimitives()[0],points=part.getAttribute('POSITION')!;
  const shape=part.listTargets()[index].getAttribute('POSITION')!;
  hand.morphTargetDictionary={grasp:0};
  hand.morphTargetInfluences=[0];
  function closest(t:number){
    pose(t);
    const transform=rig.eyes.matrixWorld.clone().invert().multiply(hand.matrixWorld);
    const near=new Vector3(),v=new Vector3(),curl=new Vector3();
    let gap=Infinity,height=0;
    for(let i=0;i<points.getCount();i++){
      v.fromArray(points.getElement(i,[])).addScaledVector(curl.fromArray(shape.getElement(i,[])),hand.morphTargetInfluences![0])
        .applyMatrix4(transform);
      if(v.z>.152||v.y<-.17||Math.abs(v.x)>.08)continue;
      for(const lock of locks){
        const d=lock.closestPointToPoint(v,near).distanceTo(v);
        if(d<gap){gap=d;height=near.y}
      }
    }
    return {gap,height,dip:rig.head.rotation.x};
  }
  const end=closest(.75),start=closest(.6),mid=closest(.677);
  expect(Math.max(start.gap,mid.gap,end.gap)).toBeLessThan(.004);
  expect(start.height-mid.height).toBeGreaterThan(.006);
  expect(mid.height-end.height).toBeGreaterThan(.006);
  expect(end.dip-start.dip).toBeGreaterThan(.08);
  pose(.949);
  expect(palm(rig,'right').y).toBeLessThan(1.15);
  const earlier=player(shot('original80.017.naming-path/moment'),'jiazheng');
  earlier.pose(.75);
  expect(palm(earlier.rig,'right').y).toBeLessThan(1.15);
});
