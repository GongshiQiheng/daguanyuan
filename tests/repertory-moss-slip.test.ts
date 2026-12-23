import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {floorPose,prepareFolds} from '../src/repertory/floorPose';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const scene=data.scenes.find(s=>s.id==='original80.040.visit-bamboo')!;
const beat=scene.beats.find(b=>b.id==='slip')!;
const score=stagePlan(scene,beat,new Set(beat.actors.map(a=>a.id)),false)!;
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const sides=['left','right'] as const;

function player(id:string){
  const {root,rig}=readActor(id);
  const part=score.visible.find(v=>v.id===id)!;
  function pose(t:number,still=false){
    poseActor(rig,root,score,part,t,still,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
  }
  return {root,rig,pose};
}

// The hand pivot is on the forearm. Measure the deformed fingers rather
// than the pivot or the palm anchor, which continue to rotate at impact.
async function performer(){
  const id='liulaolao',{root,rig,pose}=player(id);
  const doc=await io.read('public/models/characters-stream/liulaolao-low.glb');
  function restore(part:string){
    const name=id+'_'+part,old=root.getObjectByName(name)!;
    const model=doc.getRoot().listNodes().find(n=>n.getName()===name)!.getMesh()!;
    const prim=model.listPrimitives()[0],geometry=new BufferGeometry();
    geometry.setIndex(Array.from(prim.getIndices()!.getArray()!));
    geometry.setAttribute('position',new Float32BufferAttribute(prim.getAttribute('POSITION')!.getArray()!,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(prim.getAttribute('NORMAL')!.getArray()!,3));
    if(part.endsWith('Hand')){
      const grasp=(model.getExtras().targetNames as string[]).indexOf('grasp');
      const delta=prim.listTargets()[grasp].getAttribute('POSITION')!;
      const attribute=new Float32BufferAttribute(delta.getArray()!,3);
      attribute.name='grasp';geometry.morphTargetsRelative=true;
      geometry.morphAttributes.position=[attribute];
    }
    const mesh=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide}));
    mesh.name=name;mesh.position.copy(old.position);mesh.quaternion.copy(old.quaternion);mesh.scale.copy(old.scale);
    old.parent!.add(mesh);old.removeFromParent();
    if(part.endsWith('Hand'))rig[part]=mesh;
    return mesh;
  }
  const hands=sides.map(s=>restore(s+'Hand')),shoes=sides.map(s=>restore(s+'Leg_Woven_silk'));
  const skirt=restore('skirt_Woven_silk'),source=skirt.geometry;
  const smile=Object.assign(rig.face,{morphTargetDictionary:{smile:0},morphTargetInfluences:[0]});
  const folds=prepareFolds(root,id,floorPose(score,id)!);
  function play(t:number,still=false){
    folds.update(beat.id,t);
    pose(t,still);
    return rig.head.localToWorld(new Vector3(0,.057,.01)).y;
  }
  return {root,rig,hands,shoes,skirt,source,smile,folds,play};
}

function bottom(mesh:Mesh){
  const p=new Vector3();
  let min=Infinity;
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
    min=Math.min(min,p.y);
  }
  return min;
}

describe('chapter 40 on the moss path',()=>{
  it('places the warning before the fall and leaves Liu room to get up by herself',()=>{
    const liu=player('liulaolao'),hupo=player('hupo'),jia=player('jiamu');
    expect(floorPose(score,'liulaolao')).toBe('slip');
    expect(floorPose(score,'hupo')).toBeNull();
    expect(floorPose(score,'jiamu')).toBeNull();
    for(let i=0;i<=120;i++){
      const t=i/120;
      liu.pose(t);hupo.pose(t);jia.pose(t);
      const hand=palm(liu.rig,'left'),warning=palm(hupo.rig,'right');
      if(t>=.07&&t<=.116){
        expect(hand.distanceTo(warning)).toBeLessThan(.087);
        expect(liu.root.position.y).toBeCloseTo(0,6);
      }
      if(t>.24){
        for(const side of sides){
          expect(hand.distanceTo(palm(hupo.rig,side))).toBeGreaterThan(.44);
          expect(palm(liu.rig,'right').distanceTo(palm(jia.rig,side))).toBeGreaterThan(.135);
        }
      }
    }
  });

  it('takes two steps, loads both wrists, brings the feet under the body and rises smiling',async()=>{
    const {rig,root,hands,shoes,skirt,smile,folds,play}=await performer();
    const contact=hands.map(()=>new Vector3());
    let lowest=Infinity,highestStep=0,highestSole=0,wristGap=0,drift=0;
    for(let i=0;i<=240;i++){
      const t=i/240;
      play(t);
      const soles=shoes.map(bottom),hem=bottom(skirt);
      lowest=Math.min(lowest,...soles,hem);
      highestStep=Math.max(highestStep,...soles);
      highestSole=Math.max(highestSole,Math.min(...soles));
      hands.forEach((hand,j)=>{
        const floor=bottom(hand);
        lowest=Math.min(lowest,floor);
        const fore=rig[sides[j]+'Forearm'],wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
        wristGap=Math.max(wristGap,fore.localToWorld(wrist.clone()).distanceTo(hand.localToWorld(wrist)));
        if(t<.4||t>.62)return;
        expect(floor).toBeLessThan(.005);
        expect(hem).toBeLessThan(.032);
        const finger=hand.getVertexPosition(0,new Vector3()).applyMatrix4(hand.matrixWorld);
        if(i===96)contact[j].copy(finger);
        drift=Math.max(drift,finger.distanceTo(contact[j]));
      });
    }
    expect(lowest).toBeGreaterThan(0);
    expect(highestStep).toBeGreaterThan(.03);
    expect(highestStep).toBeLessThan(.04);
    expect(highestSole).toBeLessThan(.005);
    expect(wristGap).toBeLessThan(.001);
    expect(drift).toBeLessThan(.001);
    expect(play(.409)).toBeLessThan(.44);
    expect(root.position.y).toBeLessThan(-.44);
    expect(smile.morphTargetInfluences[0]).toBe(0);
    expect(play(.47)).toBeGreaterThan(.49);
    expect(play(.98)).toBeGreaterThan(1.3);
    expect(root.position.y).toBeCloseTo(0,6);
    expect(smile.morphTargetInfluences[0]).toBeGreaterThan(.6);
    folds.dispose();
  });

  it('keeps the white gaiters behind the moving pleats and restores a scrubbed pose',async()=>{
    const {root,hands,shoes,skirt,source,folds,play}=await performer();
    play(0);
    const point=new Vector3(),ray=new Raycaster();
    const cuffs=shoes.map(m=>Array.from({length:m.geometry.attributes.position.count},(_,i)=>i)
      .filter(i=>m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).y>.082));
    for(const t of [.16,.21,.23,.28,.29,.34,.35,.41,.59,.68]){
      play(t);
      root.position.x=root.position.z=0;root.rotation.y=0;root.updateMatrixWorld(true);
      shoes.forEach((shoe,j)=>{
        expect(cuffs[j].length).toBeGreaterThan(10);
        for(const i of cuffs[j]){
          shoe.getVertexPosition(i,point).applyMatrix4(shoe.matrixWorld);
          if(point.y<.046)continue;
          const sign=Math.sign(point.z);
          ray.ray.origin.copy(point).setZ(sign);
          ray.ray.direction.set(0,0,-sign);
          ray.far=1-Math.abs(point.z);
          expect(ray.intersectObject(skirt,false).length).toBeGreaterThan(0);
        }
      });
    }
    function snapshot(t:number){
      play(t,true);
      return [...skirt.morphTargetInfluences!,...[...hands,...shoes,skirt].flatMap(m=>m.matrixWorld.toArray())];
    }
    const before=snapshot(.145),impact=snapshot(.417);
    play(.987);play(.641);
    expect(snapshot(.145)).toEqual(before);
    expect(snapshot(.417)).toEqual(impact);
    expect(skirt.geometry).not.toBe(source);
    expect(source.morphAttributes.position).toBeUndefined();
    expect(skirt.geometry.morphAttributes.normal).toHaveLength(skirt.morphTargetInfluences!.length);
    let disposed=0;
    skirt.geometry.addEventListener('dispose',()=>disposed++);
    folds.dispose();
    expect(disposed).toBe(1);
  });
});
