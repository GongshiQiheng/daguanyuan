import {readFileSync} from 'node:fs';
import {Box3,Mesh,PerspectiveCamera,Raycaster,Scene,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stillPhase} from '../src/repertory/stagePhase';
import {makeWitnessProps} from '../src/repertory/WitnessProps';
import {palm,readActor} from './performerFixture';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cases=[
 ['001.revisit','moment','huoqi'],['006.into-town','moment','baner'],
 ['006.into-town','dust','baner'],['006.into-town','corner','baner'],
 ['006.revisit','moment','baner'],['039.harvest','moment','baner'],
] as const;
function plan(code:string,beat:string,compact=false,omit?:string){
 const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
 const entry=scene.beats.find(b=>b.id===beat)!;
 const available=new Set(entry.actors.map(a=>a.id).filter(id=>id!==omit));
 return stagePlan(scene,entry,available,compact)!;
}
const actor=(p:Performance,id:string)=>p.visible.find(a=>a.id===id)!;
const mark=(p:Performance,id:string,t:number)=>actorMark(p,actor(p,id),t);
const separation=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);

describe('witness entrances',()=>{
 it.each(cases)('separates the cast of %s / %s at rest, on entry and throughout each walk', (code,b,id)=>{
  for(const compact of [false,true]){
   const p=plan(code,b,compact);
   expect(p.visible[0].id).toBe(id==='huoqi'?'zhenshiyin':'liulaolao');
   expect(actor(p,id)).toBeDefined();
   for(const t of [...Array.from({length:101},(_,i)=>i/100),stillPhase(p)]){
    const marks=p.visible.map(a=>actorMark(p,a,t));
    for(const [i,m] of marks.entries()){
     expect(Number.isFinite(m.yaw+m.stride+m.look+m.nod)).toBe(true);
     for(const other of marks.slice(i+1))expect(separation(m,other)).toBeGreaterThan(.58);
    }
   }
   const limited=plan(code,b,compact,id);
   expect(limited.away).toContain(id);
   expect(limited.visible[0]).toEqual(p.visible[0]);
  }
 });
 it('ends the lantern shot on departure and does not return the witness or cast a missing daughter',()=>{
  const p=plan('001.revisit','moment');
  expect(mark(p,'huoqi',.48).nod).toBeGreaterThan(.3);
  expect(mark(p,'huoqi',.26).yaw).toBeLessThan(0);
  expect(mark(p,'huoqi',.92).yaw).toBeGreaterThan(1);
  expect(mark(p,'huoqi',1).x-mark(p,'huoqi',.5).x).toBeGreaterThan(.6);
  expect(plan('001.revisit','no-news').visible.map(a=>a.id)).toEqual(['zhenshiyin']);
 });
 it('keeps the pair on the street side and carries both marks across the cut to the corner',()=>{
  const dust=plan('006.into-town','dust'),corner=plan('006.into-town','corner');
  for(const id of ['liulaolao','baner']){
   const end=mark(dust,id,1),start=mark(corner,id,0);
   for(const key of ['x','z','yaw','look','nod','stride'] as const)expect(end[key]).toBeCloseTo(start[key],6);
   for(const p of [dust,corner])for(let i=0;i<=100;i++)expect(mark(p,id,i/100).z).toBeGreaterThan(-.1);
  }
  expect(mark(dust,'baner',.5).yaw).toBeLessThan(-1);
  expect(mark(dust,'baner',.89).stride).toBeGreaterThan(.8);
 });
 it('separates the surprise at the clock from the later reception, and the return visit from both',()=>{
  const clock=plan('006.revisit','moment'),harvest=plan('039.harvest','moment');
  expect(mark(clock,'liulaolao',.52).nod).toBeLessThan(-.3);
  expect(mark(clock,'baner',.86).z).toBeLessThan(mark(clock,'baner',.42).z);
  for(const id of ['pinger','zhouruijia']){
   expect(mark(clock,id,.5).stride).toBe(0);
   expect(Math.abs(mark(clock,id,1).x)).toBeGreaterThan(Math.abs(mark(clock,id,.5).x)+.45);
  }
  expect(mark(harvest,'pinger',.1).stride).toBeGreaterThan(.85);
  expect(mark(harvest,'liulaolao',.1).stride).toBeLessThan(.1);
  expect(mark(harvest,'baner',.2).stride).toBe(0);
 });
});

function performer(p:Performance,id:string,scene?:Scene){
 const {rig,root}=readActor(id);
 root.name='player-'+id;
 scene?.add(root);
 const a=actor(p,id);
 return (t:number,still=false)=>{
  poseActor(rig,root,p,a,t,still,actorPhase(id),null,null);
  const eye=rig.leftEye.getWorldPosition(new Vector3()).lerp(rig.rightEye.getWorldPosition(new Vector3()),.5);
  const gaze=rig.leftEye.getWorldDirection(new Vector3()).lerp(rig.rightEye.getWorldDirection(new Vector3()),.5).normalize();
  const head=rig.head.localToWorld(new Vector3(0,.057,.01));
  return {eye,gaze,head,left:palm(rig,'left'),right:palm(rig,'right'),lean:rig.body.rotation.x};
 };
}

describe('delivered witness joints',()=>{
 it.each([
  ['001.revisit','moment','huoqi',.33],['006.into-town','moment','baner',.36],
  ['006.into-town','dust','baner',.51],['039.harvest','moment','pinger',.49],
 ] as const)('meets the other face during %s / %s, including after a backward seek',(code,b,id,t)=>{
  const p=plan(code,b);
  const first=performer(p,p.visible[0].id),second=performer(p,id);
  const one=first(t),two=second(t);
  expect(one.gaze.dot(two.eye.clone().sub(one.eye).normalize())).toBeGreaterThan(.94);
  expect(two.gaze.dot(one.eye.clone().sub(two.eye).normalize())).toBeGreaterThan(.94);
  first(.99);second(0);
  for(const [before,after] of [[one,first(t)],[two,second(t)]]){
   for(const part of ['gaze','left','right'] as const)expect(before[part].distanceTo(after[part])).toBeLessThan(.00001);
  }
 });
 it.each(cases)('keeps the witnesses visible through the actual set in %s / %s',async(code,b,id)=>{
  const stage=await readSet(plan(code,b).set);
  const camera=new PerspectiveCamera(36,1.78,.04,125),ray=new Raycaster();
  try{
   for(const aspect of [.88,1.78]){
    const p=plan(code,b,aspect<1.4);
    const lead=performer(p,p.visible[0].id),other=performer(p,id);
    const surfaces:Mesh[]=[];
    // The return visit opens on the dates and pumpkin, then cuts to Liu.
    for(const t of [code==='039.harvest'?.15:0,.27,.49,.61,.75,.92,1,stillPhase(p)]){
     const first=lead(t,t===stillPhase(p)),second=other(t,t===stillPhase(p));
     stage.pose(p,t);stage.root.updateMatrixWorld(true);
     surfaces.length=0;
     stage.root.traverseVisible(o=>{if(o instanceof Mesh)surfaces.push(o)});
     const view=viewAt(p,t,aspect,'director',first.head);
     camera.position.fromArray(view.eye);
     camera.aspect=aspect;camera.fov=view.fov;camera.lookAt(...view.aim);
     camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
     for(const {eye} of [first,second]){
      const position=eye.clone().project(camera);
      expect(Math.abs(position.x)).toBeLessThan(.94);
      expect(Math.abs(position.y)).toBeLessThan(.75);
      ray.set(camera.position,eye.clone().sub(camera.position).normalize());
      ray.near=.04;ray.far=camera.position.distanceTo(eye)-.02;
      expect(ray.intersectObjects(surfaces,false)[0]?.object.name).toBeUndefined();
     }
     const portrait=new Vector3(...viewAt(p,t,aspect,'portrait',first.head).eye);
     ray.set(portrait,first.eye.clone().sub(portrait).normalize());
     for(const part of [second.eye,second.left,second.right]){
      if(part.distanceTo(portrait)<first.eye.distanceTo(portrait))expect(ray.ray.distanceToPoint(part)).toBeGreaterThan(.2);
     }
    }
   }
  }finally{stage.dispose()}
 });
});

function setUp(code:string,aspect:number){
 const scene=new Scene(),p=plan(code,'moment',aspect<1.4);
 const actors=new Map(p.visible.map(a=>[a.id,performer(p,a.id,scene)]));
 const item=makeWitnessProps(p)!;
 scene.add(item.root);
 const get=(name:string)=>item.root.getObjectByName(name)!;
 const at=(t:number)=>{
  const poses=new Map(Array.from(actors,([id,perform])=>[id,perform(t)]));
  item.update(scene,t);
  scene.updateMatrixWorld(true);
  const f=viewAt(p,t,aspect,'director',poses.get(p.visible[0].id)!.head);
  const camera=new PerspectiveCamera(f.fov,aspect,.04,125);
  camera.position.fromArray(f.eye);camera.lookAt(...f.aim);camera.updateMatrixWorld(true);
  return {pose:(id:string)=>poses.get(id)!,onscreen:(v:Vector3)=>{
    const a=v.clone().project(camera);
    expect(Math.abs(a.z)).toBeLessThan(1);
    expect(Math.abs(a.x)).toBeLessThan(.98);
    expect(Math.abs(a.y)).toBeLessThan(.95);
  }};
 };
 return {scene,p,get,at,item};
}

describe.each([.88,1.78])('local objects and contacts at aspect %s',aspect=>{
 it('cuts from the moving dates and pumpkin to Liu and the responding maid',()=>{
  const {at,item,get}=setUp('039.harvest',aspect);
  try{
   for(const t of [0,.07,.139]){
    const {onscreen}=at(t);
    onscreen(new Vector3(-.232,.11,.847));
    for(let i=0;i<4;i++)onscreen(get('fallen-date-'+i).position);
   }
   const end=get('fallen-date-3').position.clone();
   at(0);
   expect(end.distanceTo(get('fallen-date-3').position)).toBeGreaterThan(.15);
   const {pose,onscreen}=at(.33);
   for(const id of ['liulaolao','baner','pinger'])onscreen(pose(id).eye);
  }finally{item.dispose()}
 });

 it('assigns the cup, silk and incense only to their actual bearers on each stage',()=>{
  const {p,get,at,item,scene}=setUp('053.revisit',aspect);
  try{
   const holders=aspect<1.4?['jiazhen','jiacong']:['jiazhen','jialian','jiacong','baoyu'];
   expect(p.visible.map(a=>a.id).sort()).toEqual([...holders,'jiajing'].sort());
   expect(item.root.children.filter(o=>o.name.startsWith('offering-'))).toHaveLength(holders.length);
   for(const t of [0,.18,.39,.55,.79,1,.42]){
    const {pose,onscreen}=at(t);
    for(const a of p.visible)onscreen(pose(a.id).eye);
    for(const id of holders){
     const {left,right}=pose(id),prop=get('offering-'+id);
     expect(prop.visible).toBe(true);
     expect(prop.position.distanceTo(left.clone().lerp(right,.5))).toBeLessThan(.0001);
     onscreen(prop.position);
    }
   }
   const high=get('offering-jiazhen').position.y;
   at(0);
   expect(high-get('offering-jiazhen').position.y).toBeGreaterThan(.21);
   scene.remove(scene.getObjectByName('player-jiacong')!);
   item.update(scene,.5);
   expect(get('offering-jiacong').visible).toBe(false);
  }finally{item.dispose()}
 });

 it('follows the fire, the question and the crouching witness without staging her answer',()=>{
  const {p,at,get,item}=setUp('058.revisit',aspect);
  try{
   expect(actor(p,'ouguan').cue).toBe('wait');
   at(.04).onscreen(get('paper-ash').position);
   for(const t of [.05,.36,.54,.632,.783,.974]){
    const {pose,onscreen}=at(t);
    const witness=pose('ouguan'),fire=get('live-ember');
    expect(witness.eye.y).toBeLessThan(.99);
    expect(witness.right.distanceTo(fire.position)).toBeLessThan(.0001);
    expect(get('tear-traces').position.distanceTo(witness.head)).toBeLessThan(.07);
    if(t<.67)onscreen(fire.position);
    if(t>.34&&t<.67)onscreen(pose('baoyu').eye);
    onscreen(witness.eye);
   }
  }finally{item.dispose()}
 });

 it('keeps both sedan chairs clear of one another and bows only after both arrivals',async()=>{
  const {p,at,get,item}=setUp('065.ceremony',aspect);
  expect(p.set).toBe('sedan');
  const set=await readSet(p.set);
  try{
   const second=get('small-sedan');
   const first=set.root.getObjectByName('palanquin')!;
   for(const t of [0,.15,.26,.43,.55,.68,.92,1]){
    const {pose,onscreen}=at(t);
    set.pose(p,t);set.root.updateMatrixWorld(true);
    const a=new Box3().setFromObject(first),b=new Box3().setFromObject(second);
    expect(a.intersectsBox(b)).toBe(false);
    for(const v of p.visible){
     onscreen(pose(v.id).eye);
     const m=actorMark(p,v,t),centre=new Vector3(m.x,.87,m.z);
     for(const box of [a,b])expect(box.distanceToPoint(centre)).toBeGreaterThan(.19);
    }
    if(t===.68){
     for(const id of ['youerjie','jialian']){
      expect(mark(p,id,t).stride).toBe(0);
      expect(pose(id).lean).toBeGreaterThan(.4);
     }
     expect(pose('youlaoniang').lean).toBeLessThan(.05);
    }else if(t<.53||t>.86)expect(pose('youerjie').lean).toBeLessThan(.03);
   }
   expect(mark(p,'youerjie',.15).stride).toBeGreaterThan(.9);
   expect(mark(p,'jialian',.15).stride).toBe(0);
  }finally{set.dispose();item.dispose()}
 });
});
