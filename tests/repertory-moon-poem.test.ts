import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {footfalls} from '../src/repertory/footwork';
import {floorPose,prepareFolds} from '../src/repertory/floorPose';
import {moonExpression} from '../src/repertory/moonPoem';
import {craneFlight,hurledStone,moonPoem,stageWaterY,stonePickup,stoneRelease,stoneSplash,verseClap} from '../src/repertory/craneFlight';
import {whiteCrane} from '../src/repertory/WhiteCrane';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const scene=data.scenes.find(s=>s.id===moonPoem)!;
const [water,crane,verse]=scene.beats.map(b=>stagePlan(scene,b,new Set(['daiyu','xiangyun']),false)!);
const levels=[stageWaterY,-.145];
function player(id:string,high=false){
  const {root,rig}=readActor(id,id,high);
  function play(p:Performance,t:number,waterY=stageWaterY,still=false){
    poseActor(rig,root,p,p.visible.find(a=>a.id===id)!,t,still,actorPhase(id),null,null,waterY);
    root.updateMatrixWorld(true);
  }
  function snapshot(){
    return [root,rig.body,rig.head,rig.leftEye,rig.rightEye,rig.leftHand,rig.rightHand,rig.leftLeg,rig.rightLeg]
      .flatMap(n=>n.matrixWorld.toArray());
  }
  function error(target:Vector3){
    return Math.max(...[rig.leftEye,rig.rightEye].map(eye=>eye.getWorldDirection(new Vector3())
      .angleTo(target.clone().sub(eye.getWorldPosition(new Vector3())))));
  }
  return {rig,root,play,snapshot,error};
}

// Use Xiangyun's actual grip shape for the pebble and both hands at the clap.
async function performer(){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=await io.read('public/models/characters-stream/xiangyun-low.glb');
  const actor=player('xiangyun'),{root,rig}=actor;
  function restore(part:string){
    const name='xiangyun_'+part,old=root.getObjectByName(name)!;
    const model=doc.getRoot().listNodes().find(n=>n.getName()===name)!.getMesh()!;
    const prim=model.listPrimitives()[0],geometry=new BufferGeometry();
    geometry.setIndex(Array.from(prim.getIndices()!.getArray()!));
    geometry.setAttribute('position',new Float32BufferAttribute(prim.getAttribute('POSITION')!.getArray()!,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(prim.getAttribute('NORMAL')!.getArray()!,3));
    if(part.endsWith('Hand')){
      const grasp=(model.getExtras().targetNames as string[]).indexOf('grasp');
      const delta=new Float32BufferAttribute(prim.listTargets()[grasp].getAttribute('POSITION')!.getArray()!,3);
      delta.name='grasp';geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[delta];
    }
    const mesh=new Mesh(geometry);
    mesh.name=name;mesh.position.copy(old.position);mesh.quaternion.copy(old.quaternion);mesh.scale.copy(old.scale);
    old.parent!.add(mesh);old.removeFromParent();
    if(part.endsWith('Hand'))rig[part]=mesh;
    return mesh;
  }
  const left=restore('leftHand'),right=restore('rightHand'),skirt=restore('skirt_Woven_silk');
  const folds=prepareFolds(root,'xiangyun',floorPose(water,'xiangyun')!);
  return {...actor,left,right,skirt,folds};
}

function surface(mesh:Mesh){
  const geometry=new BufferGeometry().setIndex(mesh.geometry.index);
  const source=mesh.geometry.getAttribute('position'),pos=new Float32BufferAttribute(new Float32Array(source.count*3),3);
  geometry.setAttribute('position',pos);
  const v=new Vector3();
  let bottom=Infinity;
  for(let j=0;j<source.count;j++){
    mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);
    bottom=Math.min(bottom,v.y);pos.setXYZ(j,v.x,v.y,v.z);
  }
  return {geometry,bottom};
}

describe('chapter 76 at the water’s edge',()=>{
  it.each([['daiyu',false],['daiyu',true],['xiangyun',false]] as const)('continues the pose at both cuts and plants each turn (%s, detail %s)',(id,high)=>{
    const {rig,play,snapshot}=player(id,high);
    const feet=[rig.leftLeg,rig.rightLeg],hips=feet.map(leg=>leg.position.y);
    const soles=()=>feet.map((leg,j)=>leg.localToWorld(new Vector3(0,-hips[j],.067)));
    let last:number[]|undefined;
    for(const shot of [water,crane,verse]){
      play(shot,0);
      if(last)expect(Math.max(...snapshot().map((v,i)=>Math.abs(v-last![i])))).toBeLessThan(1e-7);
      let prev=soles(),slide=0;
      for(let i=1;i<=240;i++){
        play(shot,i/240);
        const current=soles();
        slide=Math.max(slide,Math.min(...current.map((v,j)=>v.distanceTo(prev[j]))));
        prev=current;
      }
      expect(slide).toBeLessThan(.001);
      if(shot===crane||id==='daiyu'&&shot===water||id==='xiangyun'&&shot===verse)
        expect(footfalls(shot,id)!.length).toBeGreaterThan(1);
      last=snapshot();
    }
    play(water,stonePickup,stageWaterY,true);
    const first=snapshot();
    play(verse,verseClap);play(crane,.781);play(water,stonePickup,stageWaterY,true);
    expect(snapshot()).toEqual(first);
  });

  it.each(levels)('finds the splash, tracks takeoff and waits for the reply at water level %s',waterY=>{
    const d=player('daiyu'),x=player('xiangyun');
    for(const actor of [d,x]){
      actor.play(water,1,waterY);
      expect(actor.error(new Vector3(...hurledStone(stoneSplash,waterY)))).toBeLessThan(.01);
      let error=0;
      for(let i=8;i<=100;i++){
        const t=i/100,p=craneFlight(t,waterY);
        actor.play(crane,t,waterY);
        error=Math.max(error,actor.error(new Vector3(p.x,p.y,p.z)));
      }
      expect(error).toBeLessThan(.01);
    }
    d.play(verse,.36,waterY);
    expect(d.rig.leftEye.getWorldDirection(new Vector3()).y).toBeGreaterThan(.45);
    expect(moonExpression('verse','daiyu',.36).voice).toBe(0);
    d.play(verse,.69,waterY);x.play(verse,.69,waterY);
    for(const [a,b] of [[d,x],[x,d]]){
      const face=b.rig.eyes.getWorldPosition(new Vector3());
      expect(a.error(face)).toBeLessThan(.08);
    }
    expect(moonExpression('verse','xiangyun',verseClap).sorrow).toBe(0);
    expect(moonExpression('verse','xiangyun',1).sorrow).toBeGreaterThan(.4);
  });

  it.each(levels)('matches the throwing velocity and clears the surface with both feet at %s',waterY=>{
    const point=(t:number)=>new Vector3(...hurledStone(t,waterY));
    const start=point(stoneRelease),end=point(stoneSplash),h=.00001;
    const before=start.clone().sub(point(stoneRelease-h)).divideScalar(5*h);
    const after=point(stoneRelease+h).sub(start).divideScalar(5*h);
    expect(before.distanceTo(after)).toBeLessThan(.01);
    const midpoint=point((stoneRelease+stoneSplash)/2);
    expect(midpoint.y-(start.y+end.y)/2).toBeCloseTo(9.81*(5*(stoneSplash-stoneRelease))**2/8,6);
    expect(end.distanceTo(new Vector3(-1.83,waterY,-3.03))).toBeLessThan(1e-8);
    const bird=whiteCrane(waterY),legs:Mesh[]=[];
    bird.root.traverse(o=>{if(o instanceof Mesh&&o.name==='crane-leg')legs.push(o)});
    expect(legs).toHaveLength(2);
    for(let i=0;i<=40;i++){
      bird.pose(i/200);bird.root.updateMatrixWorld(true);
      for(const leg of legs){
        const clearance=surface(leg).bottom-waterY;
        expect(clearance).toBeGreaterThan(0);
        if(i===0)expect(clearance).toBeLessThan(.019);
        if(i===40)expect(clearance).toBeGreaterThan(.4);
      }
    }
    bird.dispose();
  });

  it('lifts the pebble with closed fingers, opens at release and claps once after the second line',async()=>{
    const {rig,left,right,skirt,folds,play,error}=await performer();
    const samples=[stonePickup,.312,.38,.44,.49,.502,stoneRelease];
    for(const waterY of levels)for(const t of samples){
      play(water,t,waterY);folds.update('water',t);
      const stone=new Vector3(...hurledStone(t,waterY));
      expect(palm(rig,'right').distanceTo(stone)).toBeLessThan(.001);
      const hand=surface(right);
      expect(hand.bottom).toBeGreaterThan(.01);
      expect(surface(skirt).bottom).toBeGreaterThan(.017);
      const gap=new MeshBVH(hand.geometry).closestPointToPoint(stone)!.distance;
      expect(gap).toBeGreaterThan(.022);
      expect(gap).toBeLessThan(.033);
      if(t===stonePickup){
        expect(error(stone)).toBeLessThan(.025);
        expect(right.morphTargetInfluences![0]).toBeGreaterThan(.9);
      }
      if(t===stoneRelease)expect(right.morphTargetInfluences![0]).toBeLessThan(.6);
    }
    play(water,stoneRelease+.02);
    expect(palm(rig,'right').distanceTo(new Vector3(...hurledStone(stoneRelease)))).toBeGreaterThan(.09);
    expect(right.morphTargetInfluences![0]).toBeLessThan(.1);
    folds.dispose();
    for(const offset of [-.05,-.02,0,.027,.053,.154]){
      play(verse,verseClap+offset);
      const tree=new MeshBVH(surface(left).geometry),r=surface(right).geometry;
      r.boundsTree=new MeshBVH(r);
      const gap=tree.closestPointToGeometry(r,new Matrix4(),undefined,undefined,.0001,.06)?.distance??Infinity;
      if(offset===0){
        expect(gap).toBeGreaterThan(.0002);
        expect(gap).toBeLessThan(.003);
      }else expect(gap).toBeGreaterThan(.05);
    }
  });
});
