import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Mesh,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {footfalls,prepareFootwork} from '../src/repertory/footwork';
import {morning,morningPlan,notes} from '../src/repertory/morning';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stageCues} from '../src/repertory/sound';
import {costume} from '../src/repertory/staging';
import {readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
 'draco3d.decoder':await createRequire(import.meta.url)('draco3dgltf').createDecoderModule(),
});
const steps=(p:Performance)=>stageCues(p).filter(c=>c.sound==='step'||c.sound==='crunch');
const other=(p:Performance)=>stageCues(p).filter(c=>c.sound!=='step'&&c.sound!=='crunch');
const morningShot=(beat:string,high=false)=>morningPlan(morning.beats.find(b=>b.id===beat)!,high);
function shot(code:string,beat='moment'){
 const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!,b=scene.beats.find(v=>v.id===beat)!;
 return stagePlan(scene,b,new Set(b.actors.map(a=>a.id)),false)!;
}
function prepare(p:Performance){
 for(const a of p.visible){
  const {rig}=readActor(a.id,costume(p.scene,p.beat.id,a.id),p.detail);
  prepareFootwork(rig,p,a)?.();
 }
}

// Measure real shoe vertices after the renderer's gaiter and leg transforms,
// independently of the route inversion used to schedule the sound.
async function shoes(p:Performance){
 const a=p.visible[0],{rig,root}=readActor(a.id,a.id,p.detail);
 const doc=await io.read('public/models/characters-stream/'+a.id+(p.detail?'':'-low')+'.glb');
 const boots=[rig.leftLeg,rig.rightLeg].map(leg=>{
  const primitive=doc.getRoot().listNodes().find(n=>n.getName()===leg.name+'_Woven_silk')!
    .getMesh()!.listPrimitives()[0];
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!,3));
  g.setIndex(Array.from(primitive.getIndices()!.getArray()!));
  const mesh=new Mesh(g);
  leg.add(mesh);
  return {mesh,height:leg.position.y};
 });
 const detach=prepareFootwork(rig,p,a)!;
 const point=new Vector3();
 function at(t:number){
  poseActor(rig,root,p,a,t,false,actorPhase(a.id),null,null);
  root.updateMatrixWorld(true);
  return boots.map(({mesh,height})=>{
   let sole=Infinity;
   for(let j=0;j<mesh.geometry.attributes.position.count;j++){
    mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld);
    sole=Math.min(sole,point.y);
   }
   const heel=new Vector3(0,-height,0).applyMatrix4(mesh.matrixWorld);
   return {sole,heel};
  });
 }
 return {at,detach};
}

describe('shoe contacts and stage audio',()=>{
 it.each([false,true])('lands each gate step on the alternating shoe, detail %s',async high=>{
  const p=morningShot('enter',high);
  expect(footfalls(p,'daiyu')).toBeUndefined();
  const {at,detach}=await shoes(p),cues=steps(p);
  expect(cues).toHaveLength(13);
  const falls=footfalls(p,'daiyu')!;
  expect(cues.map(c=>c.at)).toEqual(falls.map(f=>f.at));
  const times=cues.map(c=>c.at*p.beat.durationMs);
  expect(times[1]-times[0]).toBeGreaterThan(times[4]-times[3]+50);
  expect(times.at(-1)!-times.at(-2)!).toBeGreaterThan(times[4]-times[3]+50);
  for(const [i,cue] of cues.entries()){
   const side=i%2?0:1;
   const before=at(cue.at-.021),on=at(cue.at),after=at(cue.at+.004);
   expect(before[side].sole).toBeGreaterThan(.004);
   expect(before[1-side].sole).toBeLessThan(.003);
   expect(on[side].sole).toBeLessThan(.003);
   expect(on[side].heel.distanceTo(after[side].heel)).toBeLessThan(1e-6);
   expect(cue.pan).toBeCloseTo(on[side].heel.x*.41,6);
  }
  expect(cues[0].level).toBeLessThan(cues[6].level);
  expect(cues.at(-1)!.level).toBeLessThan(cues[10].level);
  expect(cues[3].pitch).not.toBe(cues[4].pitch);
  at(.95);at(.01);
  expect(stageCues(p)).toEqual(cues);
  expect(footfalls(p,'daiyu')).toBe(falls);
  detach();
 });

 it('keeps the cue sheet independent of LOD and does not turn the reverse glance into a run',async()=>{
  for(const id of ['enter','listen','leaf']){
   const low=morningShot(id),high=morningShot(id,true),before=other(low);
   prepare(low);prepare(high);
   expect(stageCues(low)).toEqual(stageCues(high));
   expect(other(low)).toEqual(before);
   if(id==='leaf')expect(steps(low)).toHaveLength(0);
  }
  const p=morningShot('listen'),{at,detach}=await shoes(p);
  expect(stageCues(p).filter(c=>c.sound==='warble').map(c=>c.at)).toEqual(notes);
  expect(steps(p)).toHaveLength(1);
  const tap=steps(p)[0];
  expect(tap.level).toBeLessThan(.04);
  expect(at(tap.at-.037)[0].sole).toBeGreaterThan(.003);
  expect(at(tap.at)[0].sole).toBeLessThan(.003);
  detach();
 });

 it.each([['049.snow-gathering','moment'],['119.revisit','moment'],['074.search-chest','arrive']])(
  'thins overlapping performers without moving a contact in %s', (code,beat)=>{
   const p=shot(code,beat),before=other(p);
   prepare(p);
   const landings=p.visible.flatMap(a=>footfalls(p,a.id)??[]),cues=steps(p);
   expect(cues.length).toBeGreaterThan(3);
   expect(cues.length).toBeLessThan(landings.length);
   for(const [i,cue] of cues.entries()){
    if(i)expect((cue.at-cues[i-1].at)*p.beat.durationMs).toBeGreaterThanOrEqual(165);
    expect(cue.sound).toBe(code.startsWith('049')?'crunch':'step');
    expect(landings.some(f=>f.at===cue.at)).toBe(true);
    expect(cue.level).toBeLessThan(.14);
   }
   expect(other(p)).toEqual(before);
  });

 it('uses a quiet fallback without writing a speculative route or changing special cues',()=>{
  const p=morningShot('enter'),clone={...p};
  const fallback=steps(p);
  expect(fallback.length).toBeGreaterThan(0);
  expect(footfalls(p,'daiyu')).toBeUndefined();
  prepare(p);
  expect(steps(p)).not.toEqual(fallback);
  expect(steps(clone)).toEqual(fallback);
  for(const [code,beat] of [['047.revisit','moment'],['097.revisit','remains'],['023.moving-in','moment']]){
   const special=shot(code,beat),previous=stageCues(special);
   prepare(special);
   expect(other(special)).toEqual(previous.filter(c=>c.sound!=='step'));
   if(code.startsWith('047'))expect(stageCues(special)).toEqual(previous);
   if(code.startsWith('097'))expect(steps(special).filter(c=>c.at>.77).map(c=>c.at)).toEqual([.812,.916]);
  }
 });

 it('keeps a saved walk audible and independent from another performance of the same actor',()=>{
  const p=morningShot('enter');
  prepare(p);
  const saved:Performance={...p,id:'saved.4/enter',set:'study',scene:{
   ...data.scenes[0],id:'saved.4',origin:'saved',editionId:'original80',beats:[p.beat],
   shots:{enter:{location:'潇湘馆',placeId:'xiaoxiangguan'}},
  }};
  const guide=steps(saved);
  prepare(saved);
  expect(footfalls(saved,'daiyu')).toBeUndefined();
  expect(steps(saved)).toEqual(guide);
  expect(guide.length).toBeGreaterThan(0);
  expect(guide.every(c=>c.level<=.085)).toBe(true);
  expect(steps(p)).toHaveLength(13);
 });
});
