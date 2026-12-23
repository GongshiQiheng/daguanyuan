import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Raycaster,Vector3} from 'three';
import {afterAll,describe,expect,it} from 'vitest';
import playhouses from '../config/playhouses.json';
import {readSet} from './setFixture';

const {root,dispose}=await readSet('lunargate');
root.updateMatrixWorld(true);
afterAll(dispose);
const {marks,reference,sha256,bytes}=playhouses.sets.lunargate;
const point=(p:number[])=>new Vector3().fromArray(p);
function hit(a:Vector3,b:Vector3){
 const delta=b.clone().sub(a),far=delta.length();
 return new Raycaster(a,delta.normalize(),0,far).intersectObject(root,true)[0];
}

describe('original morning screen test, decoded door and acting marks',()=>{
 it('marks a staged interpretation and keeps the delivered mesh self-contained',()=>{
  const file=readFileSync('public/models/playhouses/lunargate.glb');
  expect(file.length).toBe(bytes);
  expect(createHash('sha256').update(file).digest('hex')).toBe(sha256);
  const json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
  expect(json.images).toBeUndefined();
  expect(json.buffers).toHaveLength(1);
  expect(json.buffers[0].uri).toBeUndefined();
  expect(playhouses.interpretation).toBe('staged');
  expect(reference).toBe('xiaoxiangguan');
  expect(marks['garden.reference'].use).toBe('spatial inspiration only');
 });

 it('has a round through-opening with a masonry reveal and two pierced windows',()=>{
  expect(marks.threshold.position).toEqual([0,0,0]);
  const {radius,centerHeight}=marks.threshold;
  expect(radius+centerHeight).toBeCloseTo(2.55);
  for(const y of [.038,.413,1.2,1.7,2.42])for(const side of [-1,1]){
   const r=Math.sqrt(radius**2-(y-centerHeight)**2);
   const across=(x:number)=>hit(new Vector3(side*x,y,.277),new Vector3(side*x,y,-.277));
   expect(across(r-.019)).toBeUndefined();
   expect(across(r+.042)?.object.name).toBe('masonry');
  }
  for(const x of [-2.505,2.505]){
   expect(hit(new Vector3(x,1.417,.23),new Vector3(x,1.417,-.23))).toBeUndefined();
   expect(hit(new Vector3(x,1.574,.23),new Vector3(x,1.574,-.23))?.object.name).toBe('cedar');
  }
 });

 it('leaves room for the dress, the reverse glance and the bird on its actual branch',()=>{
  const source=point(marks.approach.position),end=point(marks.turn.position);
  for(const dx of [-.38,0,.38])for(const y of [.026,.71,1.634]){
   const offset=new Vector3(dx,y,0);
   expect(hit(source.clone().add(offset),end.clone().add(offset))).toBeUndefined();
  }
  for(const t of [0,.26,.5,.73,1]){
   const mark=source.clone().lerp(end,t);
   const ground=hit(mark.clone().setY(.034),mark.clone().setY(-.026));
   expect(ground?.object.name).toBe('masonry');
   expect(Math.abs(ground.point.y)).toBeLessThan(.01);
   for(const x of [-1.8,0,1.8])for(const z of [3.2,6]){
    const eye=mark.clone().setY(1.44);
    expect(hit(new Vector3(x,1.61,z),eye)).toBeUndefined();
   }
  }
  const perch=point(marks['bird.perch'].position);
  expect(perch.toArray()).toEqual([1.31,1.89,.66]);
  const bird=perch.clone().add(new Vector3(0,.086,0));
  const seat=hit(bird,perch.clone().setY(1.862));
  expect(seat?.object.name).toBe('leaf');
  expect(seat.point.distanceTo(perch)).toBeLessThan(.012);
  for(const x of [-1.8,0,1.8])expect(hit(new Vector3(x,1.72,3.2),bird)).toBeUndefined();
 });
});
