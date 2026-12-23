import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Matrix4,Vector3} from 'three';
import {expect,it} from 'vitest';
import {actorStool} from '../src/repertory/ArticulatedActor';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {sits,seatDrop} from '../src/repertory/movement';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {readActor} from './performerFixture';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const script:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(script.characters.filter(a=>a.modelId).map(a=>a.id));

it('supports the folded robe with all four legs inside the lower rim',()=>{
  const {z,y,seat:[top,base,h,sides],leg,spacing}=actorStool;
  expect(Math.SQRT2*spacing+leg[0]).toBeLessThan(base*Math.cos(Math.PI/sides));
  expect(leg[2]).toBeGreaterThan(y-h/2);
  expect(leg[2]).toBeLessThan(y+h/2);
  expect(z+top).toBeGreaterThan(.05);
  expect(z-top).toBeGreaterThan(-.35);
});

it('keeps Jia Lan’s small stool below both silk cuffs',async ()=>{
  const id='jialan',scene=script.scenes.find(s=>s.id==='cheng120.115.revisit')!;
  const plan=stagePlan(scene,scene.beats.find(b=>b.id==='moment')!,cast,false)!;
  const actor=plan.visible.find(a=>a.id===id)!;
  const {root,rig}=readActor(id),{y,seat,scale}=actorStool;
  const top=seatDrop+(y+seat[2]/2)*scale(id);
  const doc=await io.read('public/models/characters-stream/jialan-low.glb');
  const sleeves=doc.getRoot().listNodes().filter(n=>n.getName().endsWith('_continuousSleeve'));
  expect(sleeves).toHaveLength(2);
  for(const node of sleeves){
    const skin=node.getSkin()!,prim=node.getMesh()!.listPrimitives()[0];
    const bones=skin.listJoints().map((joint,i)=>({
      bone:root.getObjectByName(joint.getName())!,
      bind:new Matrix4().fromArray(skin.getInverseBindMatrices()!.getElement(i,[])),
      pose:new Matrix4(),
    }));
    const points=prim.getAttribute('POSITION')!;
    const cloth=Array.from({length:points.getCount()},(_,i)=>({
      p:new Vector3().fromArray(points.getElement(i,[])),
      joints:prim.getAttribute('JOINTS_0')!.getElement(i,[]),
      weights:prim.getAttribute('WEIGHTS_0')!.getElement(i,[]),
    }));
    const v=new Vector3(),local=new Matrix4();
    let gap=Infinity;
    for(let i=0;i<=24;i++){
      poseActor(rig,root,plan,actor,i/24,false,actorPhase(id),null,null);
      root.updateMatrixWorld(true);
      local.copy(root.matrixWorld).invert();
      for(const {bone,pose,bind} of bones)pose.multiplyMatrices(local,bone.matrixWorld).multiply(bind);
      for(const {p,joints,weights} of cloth){
        let height=0;
        for(let j=0;j<weights.length;j++){
          if(weights[j])height+=weights[j]*v.copy(p).applyMatrix4(bones[joints[j]].pose).y;
        }
        gap=Math.min(gap,height-top);
      }
    }
    expect(gap,node.getName()).toBeGreaterThan(.01);
  }
});

it.each([
  ['original80.032.consolation','account','wangfuren'],
  ['original80.040.granny-banquet','pause','jiamu'],
  ['original80.040.granny-banquet','laugh','xiangyun'],
  ['original80.040.granny-banquet','laugh','daiyu'],
  ['original80.074.search-chest','open','wangxifeng'],
  ['cheng120.115.revisit','moment','jialan'],
])('keeps the hanging hands clear of the stool in %s/%s for %s',async (code,key,id)=>{
  const scene=script.scenes.find(s=>s.id===code)!;
  const plan=stagePlan(scene,scene.beats.find(b=>b.id===key)!,cast,false)!;
  const actor=plan.visible.find(a=>a.id===id)!;
  expect(sits(plan,actor)).toBe(true);
  const look=costume(scene,key,id),scale=actorStool.scale(id);
  const {z,y,seat:[r,,h]}=actorStool;
  for(const high of ['daiyu','wangxifeng'].includes(look)?[false,true]:[false]){
    const {root,rig}=readActor(id,look,high);
    const nodes=(await io.read('public/models/characters-stream/'+look+(high?'.glb':'-low.glb'))).getRoot().listNodes();
    const hands=['left','right'].map(side=>{
      const name=id+'_'+side+'Hand',hand=root.getObjectByName(name)!;
      const mesh=nodes.find(n=>n.getName()===name)!.getMesh()!;
      const prim=mesh.listPrimitives()[0],base=prim.getAttribute('POSITION')!;
      const grasp=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
      const delta=prim.listTargets()[grasp].getAttribute('POSITION')!;
      const weights=[0];
      Object.assign(hand,{morphTargetDictionary:{grasp:0},morphTargetInfluences:weights});
      return {hand,weights,points:Array.from({length:base.getCount()},(_,i)=>({
        start:new Vector3().fromArray(base.getElement(i,[])),
        offset:new Vector3().fromArray(delta.getElement(i,[])),
      }))};
    });
    const point=new Vector3(),local=new Matrix4(),pose=new Matrix4();
    let gap=Infinity;
    for(let i=0;i<=36;i++){
      poseActor(rig,root,plan,actor,i/36,false,actorPhase(id),null,null);
      root.updateMatrixWorld(true);
      local.copy(root.matrixWorld).invert();
      for(const {hand,weights,points} of hands){
        pose.multiplyMatrices(local,hand.matrixWorld);
        for(const {start,offset} of points){
          point.copy(start).addScaledVector(offset,weights[0]).applyMatrix4(pose);
          // Bound the tapered seat by a solid cylinder of the larger radius.
          const vertical=Math.abs(point.y-seatDrop-y*scale)-h*scale/2;
          const radial=Math.hypot(point.x,point.z-z*scale)-r*scale;
          gap=Math.min(gap,Math.hypot(Math.max(0,vertical),Math.max(0,radial)));
        }
      }
    }
    expect(gap,look+(high?' high':' low')).toBeGreaterThan(.003);
  }
});
