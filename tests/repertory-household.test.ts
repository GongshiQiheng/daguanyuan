import {expect,it} from 'vitest';
import {Vector3} from 'three';
import catalogue from '../data/canon/repertory.json';
import type {RepertoryScene} from '../src/repertory/data';
import {stagePlan,viewAt} from '../src/repertory/director';
import {bangleAt,promise,school} from '../src/repertory/household';
import {lyingDown} from '../src/repertory/blocking';
import {sits} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {palm,readActor} from './performerFixture';
import {paintPanorama} from '../src/repertory/panorama';
import {reedBank} from '../src/repertory/Smartweed';

function plan(sceneId:string,compact=false){
  const scene=catalogue.scenes.find(s=>s.id===sceneId) as RepertoryScene;
  return scene.beats.map(b=>stagePlan(scene,b,new Set(scene.characterIds),compact)!);
}

it.each([false,true])('gives the three students different turns, keeping the messenger off stage (compact %s)',compact=>{
  const shots=plan(school,compact);
  expect(shots.every(p=>p.night&&p.set==='chamber')).toBe(true);
  expect(shots.map(p=>p.visible.map(a=>a.id).join(' '))).toEqual([
    'baoyu xiren','baoyu xiren','baoyu xiren sheyue','baoyu xiren sheyue','baoyu xiren','baoyu xiren',
  ]);
  expect(shots.flatMap(p=>p.visible.filter(a=>a.cue==='talk').map(a=>a.id))).toEqual(['baoyu','xiren','sheyue','sheyue','baoyu']);
  expect(shots.reduce((ms,p)=>ms+p.beat.durationMs,0)).toBe(45000);
  for(const p of shots)for(const lens of ['wide','director','portrait'] as const){
    const camera=viewAt(p,.51,compact?1.1:1.78,lens);
    expect([...camera.eye,...camera.aim,camera.fov].every(Number.isFinite)).toBe(true);
  }
});

it('slides the same bangle along the real forearm, holds its rim and keeps it with the giver after the refusal',()=>{
  const player=readActor('wangxifeng'),guest=readActor('liulaolao');
  const shots=plan(promise);
  let maxSlip=0,maxStep=0,clearance=Infinity;
  let previous:Vector3|undefined;
  for(const p of shots){
    const [giver,visitor]=p.visible;
    expect(p.set).toBe('rest');
    expect(p.night).toBe(false);
    expect(p.visible.map(a=>a.id)).toEqual(['wangxifeng','liulaolao']);
    expect(lyingDown(p,giver.id)).toBe(true);
    expect(sits(p,visitor)).toBe(true);
    const sample=(t:number)=>{
      poseActor(player.rig,player.root,p,giver,t,false,actorPhase(giver.id),null,null);
      poseActor(guest.rig,guest.root,p,visitor,t,false,actorPhase(visitor.id),null,null);
      return bangleAt(player.rig.rightForearm,p.beat.id,t);
    };
    for(let i=0;i<=150;i++){
      const state=sample(i/150);
      if(previous)maxStep=Math.max(maxStep,previous.distanceTo(state.center));
      previous=state.center;
      if(state.grip===1){
        maxSlip=Math.max(maxSlip,palm(player.rig,'left').distanceTo(state.hand));
        expect(state.hand.distanceTo(state.center)).toBeCloseTo(.049,3);
      }
      if(state.free===0){
        const joint=player.rig.rightForearm.getWorldPosition(new Vector3());
        const ray=palm(player.rig,'right').sub(joint).normalize();
        expect(ray.dot(new Vector3(0,0,1).applyQuaternion(state.angle))).toBeCloseTo(1,5);
      }
      for(const side of ['left','right'] as const)
        clearance=Math.min(clearance,state.center.distanceTo(palm(guest.rig,side)));
      if(p.beat.id==='decline')expect(state.offer).toBe(1);
      if(p.beat.id==='answer')expect(state.offer).toBe(0);
    }
    previous=undefined;
    const first=sample(.37);sample(.93);sample(.04);
    expect(sample(.37).center.distanceTo(first.center)).toBeLessThan(.00001);
  }
  expect(maxSlip).toBeLessThan(.003);
  expect(maxStep).toBeLessThan(.037);
  expect(clearance).toBeGreaterThan(.094);
});

it('keeps the ink-wash horizon and smartweed geometries finite, compact and indexed',()=>{
  const layers=[paintPanorama('moon'),paintPanorama('warm'),paintPanorama('cold'),reedBank()];
  for(const g of layers){
    const position=g.getAttribute('position');
    expect(position.count).toBeLessThan(65535);
    expect(g.index!.count/3).toBeLessThan(61000);
    expect(g.index!.array.every(i=>i>=0&&i<position.count)).toBe(true);
    expect(g.boundingSphere!.radius).toBeLessThan(104);
    expect(position.count).toBe(g.getAttribute('color').count);
    for(const x of Object.values(g.attributes))expect(x.array.every(Number.isFinite)).toBe(true);
    g.dispose();
  }
});
