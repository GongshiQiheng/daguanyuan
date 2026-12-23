import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {floorPose,kneeFrame,prepareFolds} from '../src/repertory/floorPose';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const roles=[
 ['067.questioning','moment','xinger','plead'],
 ['058.revisit','moment','ouguan','squat'],
 ['074.confirmation','moment','ruhua','appeal'],
 ['081.revisit','catch','daishu','net'],
 ['101.revisit','moment','wangxifeng','trip'],
] as const;

// Restore the actual streamed geometry on the same transform hierarchy
// used by the contact tests. Keep the glTF parent scales and mesh offsets.
async function performer(code:string,beat:string,id:string){
 const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
 const entry=scene.beats.find(b=>b.id===beat)!;
 const p=stagePlan(scene,entry,new Set(entry.actors.map(a=>a.id)),false)!;
 const a=p.visible.find(v=>v.id===id)!;
 const mode=floorPose(p,id)!;
 const {root,rig}=readActor(id);
 const doc=await io.read('public/models/characters-stream/'+id+'-low.glb');
 const pieces=doc.getRoot().listNodes().flatMap(node=>{
  const name=node.getName(),leg=name.includes('Leg_Woven_silk');
  if(!leg&&!name.includes('_skirt_Woven_silk')&&!name.includes('_ming_11_front')&&
     !(name.endsWith('_body_Woven_silk')&&(mode==='trip'||mode==='net'||mode==='appeal')))return [];
  const prim=node.getMesh()!.listPrimitives()[0],source=new BufferGeometry();
  source.setAttribute('position',new Float32BufferAttribute(prim.getAttribute('POSITION')!.getArray()!,3));
  source.setAttribute('normal',new Float32BufferAttribute(prim.getAttribute('NORMAL')!.getArray()!,3));
  source.setIndex(Array.from(prim.getIndices()!.getArray()!));
  const mesh=new Mesh(source,new MeshBasicMaterial({side:DoubleSide})),old=root.getObjectByName(name)!;
  mesh.name=name;mesh.position.copy(old.position);mesh.quaternion.copy(old.quaternion);mesh.scale.copy(old.scale);
  old.parent!.add(mesh);old.removeFromParent();
  if(mode==='appeal'&&name.endsWith('_body_Woven_silk'))return [];
  mesh.updateWorldMatrix(true,false);
  const rest=Array.from({length:source.attributes.position.count},(_,i)=>
   mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld));
  return [{mesh,source,rest,leg}];
 });
 const folds=prepareFolds(root,id,mode);
 function sample(t:number,still=false){
  folds.update(beat,t);
  poseActor(rig,root,p,a,t,still,actorPhase(id),null,null);
  const k=kneeFrame(mode,beat,t);
  expect(root.position.y).toBeCloseTo(-k.drop,6);
  expect(rig.body.rotation.x).toBeCloseTo(k.lean,6);
  // Actor-facing frame, retaining world height and the full torso hinge.
  root.position.x=root.position.z=0;root.rotation.set(0,0,0);root.updateMatrixWorld(true);
  return k;
 }
 return {mode,folds,sample,pieces,body:rig.body};
}

describe('grounded garments measured on the delivered actors',()=>{
 it.each(roles)('%s/%s keeps %s on the floor throughout %s',async(code,beat,id,expected)=>{
  const {mode,folds,sample,pieces}=await performer(code,beat,id);
  expect(mode).toBe(expected);
  expect(pieces.filter(p=>p.leg)).toHaveLength(2);
  expect(pieces.filter(p=>!p.leg)).toHaveLength(mode==='trip'?3:mode==='net'?2:1);
  const point=new Vector3();
  let lowest=Infinity,soleGap=0,kneeGap=0,kneeHeight=0,hemGap=0;
  const geometries=pieces.map(p=>p.mesh.geometry);
  for(let i=0;i<=120;i++){
   const k=sample(i/120);
   for(const {mesh,leg,rest}of pieces){
    let sole=Infinity,knee=Infinity,hem=Infinity;
    for(let j=0;j<rest.length;j++){
     mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld);
     lowest=Math.min(lowest,point.y);
     if(!leg){hem=Math.min(hem,point.y);continue}
     if(rest[j].y<.065)sole=Math.min(sole,point.y);
     if(mode==='plead'&&k.drop>=.468&&rest[j].y>.20){
      knee=Math.min(knee,point.y);
      kneeHeight=Math.max(kneeHeight,point.y);
     }
    }
    if(leg)soleGap=Math.max(soleGap,sole);
    if(knee<Infinity)kneeGap=Math.max(kneeGap,knee);
    // Daishu's jacket lies over the skirt, its trim is well above the floor.
    if(k.drop>.468&&(mesh.name.includes('_skirt_')||mode==='trip'&&!leg))hemGap=Math.max(hemGap,hem);
   }
  }
  expect(lowest).toBeGreaterThan(-.001);
  expect(soleGap).toBeLessThan(.012);
  expect(hemGap).toBeLessThan(.055);
  if(mode==='plead'){
   expect(kneeHeight).toBeGreaterThan(.22);
   expect(kneeHeight).toBeLessThan(.285);
   expect(kneeGap).toBeLessThan(.012);
  }
  function snapshot(t:number){
   sample(t,true);
   return pieces.map(({mesh})=>[...mesh.morphTargetInfluences!,...mesh.matrixWorld.elements]);
  }
  const t=mode==='trip'?.47:mode==='plead'?.54:.82,at=snapshot(t);
  sample(.99);sample(.34);
  expect(snapshot(t)).toEqual(at);
  let disposed=0;
  pieces.forEach(({source,mesh},i)=>{
   expect(source.morphAttributes.position).toBeUndefined();
   expect(mesh.geometry).not.toBe(source);
   expect(mesh.geometry).toBe(geometries[i]);
   expect(mesh.morphTargetInfluences!.filter(w=>w>0).length).toBeLessThanOrEqual(2);
   expect(mesh.morphTargetInfluences!.reduce((s,w)=>s+w,0)).toBeCloseTo(1);
   if(mode==='plead')expect(mesh.geometry.morphAttributes.normal).toHaveLength(8);
   mesh.geometry.addEventListener('dispose',()=>disposed++);
  });
  folds.dispose();
  expect(disposed).toBe(pieces.length);
 });

 it.each([[0,.581],[2,.876],[3,.814]])('covers the seat or ankles from behind on actor %s',async(index,t)=>{
  const [code,beat,id]=roles[index],{mode,pieces,folds,sample}=await performer(code,beat,id);
  sample(t);
  const skirt=pieces.find(p=>p.mesh.name.includes('_skirt_'))!.mesh;
  const ray=new Raycaster(),point=new Vector3();
  ray.ray.direction.set(0,0,1);
  for(const {mesh,leg,rest}of pieces){
   if(!leg)continue;
   let tested=0,exposed=0;
   for(let i=0;i<rest.length;i++){
    if(rest[i].y<(mode==='plead'?.60:.135))continue;
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
    if(point.y<.03)continue;
    ray.ray.origin.copy(point);ray.ray.origin.z=-1;
    ray.far=point.z+1;
    tested++;
    if(!ray.intersectObject(skirt,false).length)exposed++;
   }
   expect(tested).toBeGreaterThan(5);
   expect(exposed).toBe(0);
  }
  folds.dispose();
 });

 it('keeps Ruhua’s pleats inside the embroidered jacket along the entire back trim',async()=>{
  const {folds,sample,pieces,body}=await performer('074.confirmation','moment','ruhua');
  const jacket=body.getObjectByName('ruhua_body_Woven_silk')!;
  const skirt=pieces.find(p=>!p.leg)!.mesh;
  for(const t of [.64,.71,.76,.801,.875,.92,.98]){
   sample(t);
   const scale=body.getWorldScale(new Vector3()).y;
   // Cast radially through the 8 mm strip above the jacket edge.
   for(let j=-8;j<=8;j++){
    const a=Math.PI*j/16,x=Math.sin(a),z=-Math.cos(a);
    const start=body.localToWorld(new Vector3(x*.21,.756,z*.21).divideScalar(scale));
    const ray=new Raycaster(start,new Vector3(-x,0,-z).transformDirection(body.matrixWorld));
    const outer=ray.intersectObject(jacket,false)[0],inner=ray.intersectObject(skirt,false)[0];
    expect(inner.distance-outer.distance).toBeGreaterThan(.003);
   }
  }
  folds.dispose();
 });
});
