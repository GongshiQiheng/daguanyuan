import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Group,MathUtils,Matrix4,PlaneGeometry,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {morning,morningPlan} from '../src/repertory/morning';
import {turnSheet} from '../src/repertory/pageTurn';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {readActor} from './performerFixture';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
type Side='left'|'right';
const name='daiyu';
function actor(detail:boolean){
  const {root,rig}=readActor(name,name,detail);
  const p=morningPlan(morning.beats.find(b=>b.id==='leaf')!,detail);
  const book=new Group();
  root.add(book);
  function play(t:number,score:Performance=p,still=false){
    const a=score.visible.find(a=>a.id===name)!;
    poseActor(rig,root,score,a,t,still,actorPhase(name),book,null);
    root.updateMatrixWorld(true);
  }
  function capture(){
    return [book,rig.leftHand,rig.rightHand,rig.leftForearm,rig.rightForearm].flatMap(o=>o.matrixWorld.toArray());
  }
  return {root,rig,book,play,capture};
}
type Actor=ReturnType<typeof actor>;
function hands(doc:Document,v:Actor,side:Side){
  const mesh=doc.getRoot().listNodes().find(n=>n.getName()===name+'_'+side+'Hand')!.getMesh()!;
  const part=mesh.listPrimitives()[0],index=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
  const pos=part.getAttribute('POSITION')!,grasp=part.listTargets()[index].getAttribute('POSITION')!;
  const hand=Object.assign(v.rig[side+'Hand'],{morphTargetDictionary:{grasp:0},morphTargetInfluences:[0]});
  const verts=Array.from({length:pos.getCount()},(_,i)=>({
    base:new Vector3().fromArray(pos.getElement(i,[])),delta:new Vector3().fromArray(grasp.getElement(i,[])),
  }));
  return ()=>{
    const toBook=v.book.matrixWorld.clone().invert().multiply(hand.matrixWorld);
    const tips:Vector3[]=[],wrist:Vector3[]=[];
    const all=verts.map(({base,delta})=>{
      const point=base.clone().addScaledVector(delta,hand.morphTargetInfluences[0]).applyMatrix4(toBook);
      if(base.y<-.34)tips.push(point);
      if(base.y>-.219)wrist.push(point);
      return point;
    });
    return {all,tips,wrist};
  };
}

// The cuff is skinned, not rigidly attached to the hand pivot. Measure
// the actual posed surface in book space using the shipped inverse binds.
function sleeve(doc:Document,v:Actor,side:Side){
  const node=doc.getRoot().listNodes().find(n=>n.getName()===name+'_'+side+'_continuousSleeve')!;
  const skin=node.getSkin()!,bind=skin.getInverseBindMatrices()!,part=node.getMesh()!.listPrimitives()[0];
  const bones=skin.listJoints().map((n,i)=>({node:v.root.getObjectByName(n.getName())!,
    inverse:new Matrix4().fromArray(bind.getElement(i,[]))}));
  const pos=part.getAttribute('POSITION')!,joints=part.getAttribute('JOINTS_0')!,weight=part.getAttribute('WEIGHTS_0')!;
  const vertices=Array.from({length:pos.getCount()},(_,i)=>({point:new Vector3().fromArray(pos.getElement(i,[])),
    indices:joints.getElement(i,[]),weights:weight.getElement(i,[])}));
  function cloud(){
    const transforms=bones.map(b=>v.book.matrixWorld.clone().invert().multiply(b.node.matrixWorld).multiply(b.inverse));
    return vertices.map(({point,indices,weights})=>{
      const out=new Vector3();
      weights.forEach((w,j)=>{if(w)out.addScaledVector(point.clone().applyMatrix4(transforms[indices[j]]),w)});
      return out;
    });
  }
  function connection(pts:Vector3[],wrist:Vector3[]){
    const geo=new BufferGeometry();geo.setIndex(Array.from(part.getIndices()!.getArray()!));
    geo.setAttribute('position',new Float32BufferAttribute(pts.flatMap(p=>p.toArray()),3));
    const surface=new MeshBVH(geo);
    const distance=Math.min(...wrist.map(pt=>surface.closestPointToPoint(pt)!.distance));
    geo.dispose();
    return distance;
  }
  return {cloud,connection};
}

// Conservative signed clearance against both tilted book blocks, from
// the bottom of the blue cover up to the printed face of each stack.
function clearance(points:Vector3[]){
  const axis=new Vector3(0,0,1);
  let min=Infinity;
  for(const v of points){
    const s=v.x<0?-1:1;
    const p=new Vector3(v.x-s*.089,v.y,v.z).applyAxisAngle(axis,-s*.119);
    min=Math.min(min,Math.max(Math.abs(p.x)-.0905,p.y-.011,-p.y-.0185,Math.abs(p.z)-.122));
  }
  return min;
}

describe('the single garden.morning/leaf insert',()=>{
  it.each([false,true])('keeps the previous page mesh and timing bit for bit (late %s)',late=>{
    const geometry=new PlaneGeometry(.18,.23,12,4),pos=geometry.getAttribute('position');
    for(const t of [0,.276,.383,.52,.68,.792,.9,1]){
      turnSheet(pos,t,late);
      const angle=(Math.PI-.26)*MathUtils.smoothstep(t,late?.68:.276,late?.9:.52)+.13;
      for(let i=0;i<pos.count;i++){
        const u=i%13/12,z=Math.floor(i/13);
        const theta=angle-.41*Math.sin(angle)*u+.082*(z/4)*Math.sin(angle);
        expect([pos.getX(i),pos.getY(i),pos.getZ(i)]).toEqual(
          [.176*u*Math.cos(theta),.014+.176*u*Math.sin(theta),-.114+.057*z].map(Math.fround));
      }
    }
    geometry.dispose();
  });
  it.each([false,true])('guides the leaf, keeps a hand under the binding and avoids the cuff (detail %s)',async detail=>{
    const v=actor(detail),doc=await io.read('public/models/characters-stream/daiyu'+(detail?'':'-low')+'.glb');
    const right=hands(doc,v,'right'),left=hands(doc,v,'left');
    const sleeveR=sleeve(doc,v,'right'),sleeveL=sleeve(doc,v,'left');
    const g=new PlaneGeometry(.18,.23,12,4),tree=new MeshBVH(g);
    let miss=0,under=0,penetration=0,sleeveGap=Infinity,support=0,wristGap=0;
    const trace=new Map<number,Vector3>();
    for(let i=0;i<=120;i++){
      const t=i/120;
      v.play(t);
      const rightHand=right(),leftHand=left(),r=sleeveR.cloud(),l=sleeveL.cloud();
      sleeveGap=Math.min(sleeveGap,clearance(r),clearance(l));
      if(i%10===0)wristGap=Math.max(wristGap,sleeveR.connection(r,rightHand.wrist),sleeveL.connection(l,leftHand.wrist));
      penetration=Math.min(penetration,clearance(rightHand.all),clearance(leftHand.all));
      support=Math.max(support,clearance(leftHand.tips));
      if(t>=.79)expect(clearance(rightHand.tips)).toBeLessThan(.002);
      if(t>.55)continue;
      turnSheet(g.getAttribute('position'),t);
      tree.refit();
      const nearest=rightHand.tips.map(p=>tree.closestPointToPoint(p)!).sort((a,b)=>a.distance-b.distance)[0];
      miss=Math.max(miss,nearest.distance);
      trace.set(i,nearest.point);
      for(const tip of rightHand.tips){
        if(tip.z<-.114)continue;
        const {point,distance}=tree.closestPointToPoint(tip)!;
        if(point.x*(tip.y-point.y)>(point.y-.014)*(tip.x-point.x))under=Math.max(under,distance);
      }
    }
    g.dispose();
    expect(trace.get(33)!.x).toBeGreaterThan(.11);
    expect(Math.abs(trace.get(48)!.x)).toBeLessThan(.038);
    expect(trace.get(48)!.y).toBeGreaterThan(.066);
    expect(trace.get(63)!.x).toBeLessThan(-.067);
    expect(miss).toBeLessThan(.0035);
    expect(under).toBeLessThan(.0016);
    expect(support).toBeLessThan(.002);
    expect(penetration).toBeGreaterThan(-.0005);
    expect(sleeveGap).toBeGreaterThan(.008);
    expect(wristGap).toBeLessThan(.002);
  });
  it('seeks both ways and restores wrist origins on the next ordinary reading shot',()=>{
    const v=actor(false);
    const same=(prior:number[])=>v.capture().forEach((n,i)=>expect(n).toBeCloseTo(prior[i],10));
    v.play(.417);
    const state=v.capture();
    v.play(.91);v.play(.023);v.play(.417);same(state);
    const data=JSON.parse(readFileSync('data/canon/repertory.json','utf8')) as Repertory;
    const scene=data.scenes.find(s=>s.id.endsWith('048.learn-poetry'))!,beat=scene.beats.find(b=>b.id==='review')!;
    const score=stagePlan(scene,beat,new Set(scene.characterIds),false)!;
    const clean=actor(false);
    clean.play(.311,score);v.play(.311,score);same(clean.capture());
    for(const side of ['leftHand','rightHand'])expect(v.rig[side].position.length()).toBe(0);
  });
});
