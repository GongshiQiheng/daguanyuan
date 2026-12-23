import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {CircleGeometry,DoubleSide,Group,Matrix4,Mesh,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import {butterflyAt} from '../src/repertory/butterfly';
import {jadeButterfly} from '../src/repertory/JadeButterfly';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {fromSide} from '../src/repertory/viewpoint';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {readActor} from './performerFixture';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const scene=data.scenes.find(s=>s.id==='original80.027.butterflies')!;
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const id='baochai';
function plan(beat:string){
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,new Set([id]),false)!;
}
const chase=plan('chase'),hear=plan('hear');
function player(high=false){
  const {root,rig}=readActor(id,id,high),fan=new Group();
  root.add(fan);
  const hand=Object.assign(rig.rightHand,{morphTargetDictionary:{grasp:0},morphTargetInfluences:[0]});
  function play(t:number,score=chase,still=false){
    poseActor(rig,root,score,score.visible.find(a=>a.id===id)!,t,still,actorPhase(id),null,fan);
    root.updateMatrixWorld(true);
  }
  function snapshot(){
    return [fan,hand,rig.head,rig.leftEye,rig.rightEye,rig.leftLeg,rig.rightLeg]
      .flatMap(m=>m.matrixWorld.toArray());
  }
  return {rig,hand,fan,play,snapshot};
}

describe('chapter 27 at the pavilion',()=>{
  it('finishes the stroke at the listening mark and keeps the same grip on either side',()=>{
    const available=new Set([id,'xiaohong','zhuier']);
    const views=scene.beats.flatMap(b=>{
      const p=stagePlan(scene,b,available,false)!;
      return [p,fromSide(p,'outer',available)!,fromSide(p,'inner',available)!]
        .filter(v=>v.visible.some(a=>a.id===id));
    });
    const {play,fan,hand,snapshot}=player();
    play(1);
    const end=fan.matrixWorld.clone(),grip=hand.matrixWorld.clone().invert().multiply(end);
    const delta=(a:Matrix4,b:Matrix4)=>Math.max(...a.elements.map((x,i)=>Math.abs(x-b.elements[i])));
    play(0,hear);
    expect(delta(fan.matrixWorld,end)).toBeLessThan(.0001);
    for(const view of views){
      for(const t of [0,.22,.68,.904,1]){
        play(t,view);
        const held=hand.matrixWorld.clone().invert().multiply(fan.matrixWorld);
        expect(delta(held,grip),view.id).toBeLessThan(.0001);
        if(view.side==='outer'&&view.beat.id==='chase'){
          const side=snapshot();
          play(t);
          expect(snapshot()).toEqual(side);
        }
      }
    }
  });

  it.each([false,true])('keeps the shaft in the curled fingers while both eyes follow the nearer butterfly (detail %s)',async high=>{
    const {rig,hand,fan,play,snapshot}=player(high);
    const doc=await io.read('public/models/characters-stream/baochai'+(high?'':'-low')+'.glb');
    const model=doc.getRoot().listNodes().find(n=>n.getName()==='baochai_rightHand')!.getMesh()!;
    const prim=model.listPrimitives()[0],pos=prim.getAttribute('POSITION')!;
    const grasp=(model.getExtras().targetNames as string[]).indexOf('grasp');
    const delta=prim.listTargets()[grasp].getAttribute('POSITION')!;
    const p=new Vector3(),d=new Vector3(),relative=new Matrix4();
    let gaze=0,wristGap=0,drift=0,obstructed=0;
    for(let i=0;i<=240;i++){
      const t=i/240;
      play(t);
      const grip=fan.matrixWorld.clone().invert().multiply(hand.matrixWorld);
      if(i===0)relative.copy(grip);
      drift=Math.max(drift,...relative.elements.map((v,j)=>Math.abs(v-grip.elements[j])));
      const fore=rig.rightForearm,wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
      wristGap=Math.max(wristGap,fore.localToWorld(wrist.clone()).distanceTo(hand.localToWorld(wrist)));
      if(t<.4||t>.53){
        const target=new Vector3(...butterflyAt(t,t<.4?0:1));
        for(const eye of [rig.leftEye,rig.rightEye]){
          const ray=target.clone().sub(eye.getWorldPosition(p));
          gaze=Math.max(gaze,eye.getWorldDirection(d).angleTo(ray));
          // The edge crosses the sightline only during the near miss.
          const from=fan.worldToLocal(p),to=fan.worldToLocal(target.clone());
          const u=from.z/(from.z-to.z);
          if(u>0&&u<1){
            const hit=from.lerp(to,u);
            if(Math.hypot(hit.x,hit.y-.29)<.162)obstructed++;
          }
        }
      }
      if(i%24)continue;
      let depth=0;
      const gripSides=[0,0,0,0];
      for(let j=0;j<pos.getCount();j++){
        p.fromArray(pos.getElement(j,[])).addScaledVector(d.fromArray(delta.getElement(j,[])),
          hand.morphTargetInfluences[0]).applyMatrix4(grip);
        // Radius of the tapered handle in RoundFan at this height.
        const gap=Math.hypot(p.x,p.z)-(.013-.004*(p.y+.094)/.28);
        depth=Math.max(depth,-gap);
        if(gap<.005){gripSides[p.x<0?0:1]++;gripSides[p.z<0?2:3]++}
      }
      expect(depth).toBeLessThan(.0025);
      expect(Math.min(...gripSides)).toBeGreaterThan(2);
    }
    expect(gaze).toBeLessThan(.035);
    expect(obstructed).toBeLessThan(13);
    expect(wristGap).toBeLessThan(.001);
    expect(drift).toBeLessThan(.0001);
    play(.313,chase,true);
    const strike=snapshot();
    play(.91);play(.14);play(.313,chase,true);
    expect(snapshot()).toEqual(strike);
    play(.12,hear);
    const fresh=player(high);fresh.play(.12,hear);
    expect(snapshot()).toEqual(fresh.snapshot());
  });

  it('misses both moving wings by a narrow margin and keeps the fan clear of the window',async()=>{
    const {play,fan}=player(),insects=[jadeButterfly(0),jadeButterfly(1)];
    const disk=new CircleGeometry(.162,48).translate(0,.29,0),tree=new MeshBVH(disk);
    const set=await readSet('pavilion');
    set.pose(chase,0);set.root.updateMatrixWorld(true);
    const panels:{inverse:Matrix4;tree:MeshBVH}[]=[];
    set.root.traverse(m=>{
      if(m instanceof Mesh&&['cedar','paper','metal','silk'].includes(m.name)){
        panels.push({inverse:m.matrixWorld.clone().invert(),tree:new MeshBVH(m.geometry)});
      }
    });
    expect(panels.length).toBeGreaterThan(0);
    const gap=[Infinity,Infinity],at=[0,0],span=[0,0];
    let apart=Infinity,collision=false;
    const point=new Vector3(),local=new Matrix4();
    for(let j=0;j<=500;j++){
      const t=j/500;
      play(t);
      const center=fan.localToWorld(new Vector3(0,.29,0));
      if(t===.2||t===.6)expect(center.y).toBeGreaterThan(1.42);
      if(t===.332||t===.7)expect(center.y).toBeLessThan(.86);
      const inv=fan.matrixWorld.clone().invert();
      for(const panel of panels){
        if(panel.tree.intersectsGeometry(disk,local.multiplyMatrices(panel.inverse,fan.matrixWorld)))collision=true;
      }
      insects.forEach(({root,at:fly},i)=>{
        fly(t);root.updateMatrixWorld(true);
        const dist=center.distanceTo(root.position);
        for(const m of root.children){
          if(!(m instanceof Mesh)||m.material.side!==DoubleSide)continue;
          const geom=m.geometry,pos=geom.attributes.position;
          for(let k=0;k<pos.count;k++)span[i]=Math.max(span[i],2*point.fromBufferAttribute(pos,k).x);
          if(dist>.4)continue;
          // Wing tips flex, so use their current triangles at each instant.
          geom.computeBoundingBox();
          const tr=local.multiplyMatrices(inv,m.matrixWorld);
          const hit=tree.closestPointToGeometry(geom,tr);
          if(hit&&hit.distance<gap[i]){gap[i]=hit.distance;at[i]=t}
        }
      });
      apart=Math.min(apart,insects[0].root.position.distanceTo(insects[1].root.position));
    }
    for(const i of [0,1]){
      expect(span[i]).toBeGreaterThan(.292);
      expect(span[i]).toBeLessThan(.33);
      expect(gap[i]).toBeGreaterThan(.012);
      expect(gap[i]).toBeLessThan(.06);
      expect(Math.abs(at[i]-(i?.684:.312))).toBeLessThan(.01);
      insects[i].dispose();
    }
    expect(apart).toBeGreaterThan(.42);
    expect(collision).toBe(false);
    disk.dispose();set.dispose();
  });
});
