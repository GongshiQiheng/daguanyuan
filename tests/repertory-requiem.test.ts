import {expect,it} from 'vitest';
import {Vector3} from 'three';
import repertory from '../data/canon/repertory.json';
import type {RepertoryScene} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {cupRest,elegyAt,elegyHook,fireBowl,hibiscusScene,libationAt,requiemMark,shadowAt,silkRest} from '../src/repertory/requiem';
import {hibiscusBank} from '../src/repertory/hibiscus';
import {allowedRepertory} from '../src/repertory/reading';
import type {Repertory} from '../src/repertory/data';

const plan=(id:string,index=0)=>{
  const scene=repertory.scenes.find(s=>s.id==='original80.'+id) as RepertoryScene;
  const beat=scene.beats[index];
  return stagePlan(scene,beat,new Set(beat.actors.map(a=>a.id)),false)!;
};
const grove=plan('078.flower-spirit'),altar=plan('078.requiem'),drink=plan('078.revisit'),silhouette=plan('078.revisit',1),reveal=plan('079.revisit');

it('keeps the daytime account, moonlit ceremony, and the next chapter’s revelation separate',()=>{
  expect([grove,altar,drink,silhouette,reveal].map(hibiscusScene)).toEqual([true,true,true,true,true]);
  expect([grove,altar,drink,silhouette,reveal].map(p=>p.night)).toEqual([false,true,true,true,true]);
  expect(hibiscusScene(plan('079.match'))).toBe(false);
  expect(silhouette.visible.map(a=>a.id)).toEqual(['baoyu']);
  expect(reveal.visible.map(a=>a.id)).toEqual(['daiyu','baoyu']);
  const recent=allowedRepertory(repertory as Repertory,78).scenes.at(-1)!;
  expect(recent.id).toBe(silhouette.scene.id);
  expect(JSON.stringify(recent)).not.toMatch(/daiyu|黛玉/);
  expect(shadowAt(.59).enter).toBe(0);
  const entry=requiemMark(reveal,reveal.visible[0],0)!;
  expect(shadowAt(1).x).toBeCloseTo(entry.x,6);
  expect(shadowAt(1).z).toBeCloseTo(entry.z,6);
});

it('secures the scroll to its own branch before the silk offering and pours only after lifting the cup',()=>{
  expect(elegyAt(.25).edge[1]).toBeLessThan(elegyAt(0).edge[1]);
  expect(elegyAt(1).unroll).toBe(1);
  expect(elegyAt(.74).grasp).toBe(1);
  expect(elegyAt(1).grasp).toBe(0);
  expect(new Vector3(...elegyAt(.74).edge).distanceTo(new Vector3(...elegyHook))).toBeLessThan(.001);
  const start=libationAt(0),end=libationAt(1);
  expect(start.cup).toEqual(cupRest);
  expect(start.silk).toEqual(silkRest);
  expect(end.cup).toEqual(cupRest);
  expect(end.spent).toBe(1);
  expect(end.burn).toBe(1);
  let burn=0,spent=0;
  for(let i=0;i<=120;i++){
    const a=libationAt(i/120);
    expect(a.burn).toBeGreaterThanOrEqual(burn);
    expect(a.spent).toBeGreaterThanOrEqual(spent);
    if(a.burn>burn){
      expect(a.silk[0]).toBeCloseTo(fireBowl[0]);
      expect(a.silk[2]).toBeCloseTo(fireBowl[2]);
    }
    if(a.spent>spent){
      expect(a.pour).toBeGreaterThan(.15);
      expect(a.grasp).toBe(1);
      expect(a.burn).toBe(1);
      expect(a.lip[2]).toBeGreaterThan(.832);
    }
    burn=a.burn;spent=a.spent;
  }
});

it('uses a single repeatable indexed flower bank with an actual branch at the hook',()=>{
  const g=hibiscusBank(),replica=hibiscusBank();
  expect(g.index!.count/3).toBeGreaterThan(1000);
  expect(g.index!.count/3).toBeLessThan(45000);
  const pos=g.getAttribute('position');
  expect(g.index!.array.every(i=>i>=0&&i<pos.count)).toBe(true);
  for(const key of ['position','color','normal']){
    const a=g.getAttribute(key);
    expect(a.count).toBe(pos.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
    expect(a.array.every((v,i)=>replica.getAttribute(key).array[i]===v)).toBe(true);
  }
  const v=new Vector3(),hook=new Vector3(...elegyHook);
  let gap=Infinity;
  for(let i=0;i<pos.count;i++)gap=Math.min(gap,v.fromBufferAttribute(pos,i).distanceTo(hook));
  expect(gap).toBeLessThan(.018);
  expect(g.boundingSphere!.radius).toBeLessThan(3);
  g.dispose();replica.dispose();
});
