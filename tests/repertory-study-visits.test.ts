import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Euler,MathUtils,Mesh,PerspectiveCamera,Quaternion,Ray,Vector3} from 'three';
import {expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {brushHold,brushTip} from '../src/repertory/movement';
import {splitChapter} from '../src/repertory/reading';
import {basketAt,basketShot,handleHeight,hook,studyAngle} from '../src/repertory/studyVisitsCamera';
import {basketHolds,pinch} from '../src/repertory/studyVisitsActions';
import {basketStand,willowBasket} from '../src/repertory/studyVisitsBasket';
import {freshInk,poems} from '../src/repertory/StudyVisits';
import {inkAt,pageY,titleMarks,titleShot} from '../src/repertory/studyVisitsPen';
import {readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
function score(key:string,compact=false){
  const [id,beat]=key.split('/'),scene=data.scenes.find(s=>s.id===id)!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,ids,compact)!;
}
const flowers=score(basketShot),title=score(titleShot);
function player(id:string,high=false){
  const {root,rig}=readActor(id,id,high);
  function play(p:Performance,t:number,still=false){
    const actor=p.visible.find(a=>a.id===id)!;
    poseActor(rig,root,p,actor,t,still,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
  }
  const grip=(side:'left'|'right')=>rig[side+'Hand'].localToWorld(pinch.clone().add(
    new Vector3(0,rig[side+'Forearm'].userData.handAnchorY+.065,0)));
  const eyes=[rig.leftEye,rig.rightEye];
  const centre=()=>eyes[0].getWorldPosition(new Vector3()).lerp(eyes[1].getWorldPosition(new Vector3()),.5);
  const error=(target:Vector3)=>Math.max(...eyes.map(eye=>MathUtils.radToDeg(
    eye.getWorldDirection(new Vector3()).angleTo(target.clone().sub(eye.getWorldPosition(new Vector3()))))));
  return {rig,play,grip,centre,error};
}

it('keeps the willow arch in the hands of Ying’er, Daiyu or Zijuan at both handovers',()=>{
  const actors=flowers.visible.map(a=>({id:a.id,...player(a.id)}));
  expect(actors.map(a=>a.id)).toEqual(['yinger','daiyu','zijuan']);
  expect(score(basketShot,true).visible.map(a=>a.id)).toEqual(actors.map(a=>a.id));
  const previous=new Map<string,{grip:Vector3;elbow:Quaternion}>();
  let gap=0,speed=0,bend=0,turn=0;
  const count=360;
  for(let i=0;i<=count;i++){
    const t=i/count,point=new Vector3(...basketAt(t));
    let held=false;
    for(const {id,grip,play,rig} of actors){
      play(flowers,t);
      for(const {side,x,weight} of basketHolds(id,t)){
        const key=id+side,now=grip(side),elbow=rig[side+'Forearm'].quaternion.clone();
        const prev=previous.get(key);
        if(prev){
          speed=Math.max(speed,now.distanceTo(prev.grip)*count/6);
          turn=Math.max(turn,MathUtils.radToDeg(elbow.angleTo(prev.elbow))*count/6);
        }
        previous.set(key,{grip:now,elbow});
        const down=new Vector3(0,-1,0);
        bend=Math.max(bend,MathUtils.radToDeg(down.angleTo(down.clone().applyQuaternion(rig[side+'Hand'].quaternion))));
        if(weight<1-1e-6)continue;
        held=true;
        gap=Math.max(gap,now.distanceTo(point.clone().add(new Vector3(x,handleHeight(x),0))));
      }
    }
    expect(held).toBe(true);
  }
  expect(speed).toBeLessThan(1.95);
  expect(turn).toBeLessThan(510);
  expect(bend).toBeLessThan(77);
  // The hand sizes and scales on the three delivered GLBs differ slightly.
  expect(gap).toBeLessThan(.006);
  const basket=willowBasket(),stand=basketStand();
  try{
    const [x,y,z]=basketAt(1);
    expect(x).toBeCloseTo(hook[0]);
    expect(z).toBeCloseTo(hook[2]);
    expect(y+handleHeight(0)-hook[1]).toBeCloseTo(.006,4);
    for(const obj of [basket,stand]){
      expect(obj.geometry.attributes.position.count).toBeLessThan(70000);
      expect(obj.geometry.attributes.normal.array.every(Number.isFinite)).toBe(true);
    }
  }finally{
    for(const obj of [basket,stand]){obj.geometry.dispose();obj.material.dispose()}
  }
});

it('follows the flowers, the one speaking and the hook after a seek',()=>{
  const [maid,owner,receiver]=flowers.visible.map(a=>player(a.id));
  for(const t of [.7,.227,.56,.903,.457]){
    for(const who of [maid,owner,receiver])who.play(flowers,t);
    const cluster=new Vector3(...basketAt(t));cluster.y+=.229;
    if(t===.227||t===.457)expect(owner.error(cluster)).toBeLessThan(10);
    if(t===.56)expect(maid.error(owner.centre())).toBeLessThan(6);
    if(t===.7)expect(owner.error(receiver.centre())).toBeLessThan(6);
    if(t===.903)expect(receiver.error(new Vector3(...hook))).toBeLessThan(6);
  }
  const first=owner.grip('right');
  owner.play(title,.797);
  owner.play(flowers,.457);
  expect(first.distanceTo(owner.grip('right'))).toBeLessThan(1e-7);
});

it('copies the five source poems only from the checked chapter and named beat paragraphs',()=>{
  const text=readFileSync('data/canon/corpus/chapters/064.txt','utf8');
  const digest=createHash('sha256').update(text).digest('hex');
  expect('chapterSha256' in title.scene&&title.scene.chapterSha256).toBe(digest);
  const {paragraphs}=splitChapter(64,text);
  const verses=poems(title,paragraphs);
  expect(verses.map(v=>v.name)).toEqual(['西施','虞姬','明妃','綠珠','紅拂']);
  expect(verses.map(v=>v.text.length)).toEqual([28,28,28,28,28]);
  expect(poems(title,{...paragraphs,'collated-064-p0014':''})).toEqual([]);
  expect(poems({...title,beat:{...title.beat,paragraphIds:[]}},paragraphs)).toEqual([]);
  expect(poems(flowers,paragraphs)).toEqual([]);
});

it('draws only the traversed parts of the twenty strokes and lifts the nib in between',()=>{
  const {geometry,update}=freshInk();
  try{
    expect(titleMarks).toHaveLength(20);
    let previous=0,maxSpeed=0,maxDistance=0,prev:Vector3|undefined;
    for(let i=0;i<=1400;i++){
      const t=i/1400;
      update(t);
      const n=geometry.drawRange.count;
      const {line,progress}=inkAt(t);
      const tip=new Vector3(...brushTip(title,t));
      if(n>previous&&progress<1&&progress>0&&line<titleMarks.length){
        const at=(k:number)=>new Vector3().fromBufferAttribute(geometry.attributes.position,k);
        const end=at(n-1).lerp(at(n-2),.5);
        maxDistance=Math.max(maxDistance,end.distanceTo(tip));
      }
      if(prev)maxSpeed=Math.max(maxSpeed,prev.distanceTo(tip)*200);
      prev=tip;
      expect(n).toBeGreaterThanOrEqual(previous);
      expect(tip.y).toBeGreaterThanOrEqual(pageY);
      previous=n;
    }
    expect(maxSpeed).toBeLessThan(1.35);
    expect(maxDistance).toBeLessThan(.001);
    expect(previous).toBe(geometry.attributes.position.count);
    update(0);
    expect(geometry.drawRange.count).toBe(0);
  }finally{geometry.dispose()}
});

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

it.each([false,true])('fits the brush between the curled fingers and rests the other hand on the paper, detail %s',async high=>{
  const {rig,grip,play,error}=player('baoyu',high);
  const doc=await io.read('public/models/characters-stream/baoyu'+(high?'':'-low')+'.glb');
  function fingers(side:'left'|'right'){
    const h=rig[side+'Hand'] as Mesh;
    const model=doc.getRoot().listNodes().find(n=>n.getName()===h.name)!.getMesh()!;
    const key=(model.getExtras().targetNames as string[]).indexOf('grasp');
    const primitive=model.listPrimitives()[0],positions=primitive.getAttribute('POSITION')!;
    const curl=primitive.listTargets()[key].getAttribute('POSITION')!;
    const points=Array.from({length:positions.getCount()},(_,i)=>({
      base:new Vector3().fromArray(positions.getElement(i,[])),
      bend:new Vector3().fromArray(curl.getElement(i,[])),
    }));
    h.morphTargetDictionary={grasp:0};h.morphTargetInfluences=[0];
    return {indices:primitive.getIndices()!.getArray()!,
      posed:()=>points.map(v=>v.base.clone().addScaledVector(v.bend,h.morphTargetInfluences![0]).applyMatrix4(h.matrixWorld))};
  }
  const left=fingers('left'),right=fingers('right');
  const axis=new Vector3(0,1,0).applyEuler(new Euler(.036,0,-.176));
  let gripGap=0,look=0,maxBend=0;
  for(let i=0;i<=180;i++){
    const t=i/180;
    play(title,t);
    const marker=new Vector3(...brushHold(title,t));
    gripGap=Math.max(gripGap,grip('right').distanceTo(marker));
    look=Math.max(look,error(new Vector3(...brushTip(title,t))));
    const down=new Vector3(0,-1,0);
    maxBend=Math.max(maxBend,MathUtils.radToDeg(down.angleTo(down.clone().applyQuaternion(rig.rightHand.quaternion))));
    if(i%10)continue;
    const fingers=right.posed();
    if(t>.227&&t<.723){
      const eye=new Vector3(...studyAngle(titleShot,t,1.95).eye);
      const nib=new Vector3(...brushTip(title,t)).addScaledVector(axis,.043);
      const ray=new Ray(nib,eye.sub(nib).normalize());
      const ix=right.indices,hit=new Vector3();
      let occluded=false;
      for(let j=0;j<ix.length;j+=3){
        if(ray.intersectTriangle(fingers[ix[j]],fingers[ix[j+1]],fingers[ix[j+2]],false,hit)){
          occluded=true;break;
        }
      }
      expect(occluded).toBe(false);
    }
    const edge=[Infinity,Infinity];
    for(const v of fingers){
      const d=v.sub(marker);
      const side=d.dot(axis)>0?1:0;
      edge[side]=Math.min(edge[side],d.cross(axis).length());
    }
    // The shaft is about 7 mm in radius at this height.
    expect(Math.min(...edge)).toBeGreaterThan(.0064);
    expect(Math.max(...edge)).toBeLessThan(.009);
    const support=left.posed().filter(v=>v.x>-.172&&v.x<.254&&v.z>.61&&v.z<.882);
    const y=Math.min(...support.map(v=>v.y));
    expect(y).toBeGreaterThan(.78);
    expect(y).toBeLessThan(.783);
  }
  expect(gripGap).toBeLessThan(.0001);
  expect(maxBend).toBeLessThan(41);
  expect(look).toBeLessThan(20);
});

it('keeps the three written characters above the subtitles in both views and aspect ratios',()=>{
  for(const aspect of [.46,1.95])for(const t of [.397,.673,.944,1]){
    for(const {eye,aim,fov} of [studyAngle(titleShot,t,aspect),viewAt(title,t,aspect,'director')]){
      const camera=new PerspectiveCamera(fov,aspect,.02,30);
      camera.position.set(...eye);camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const marks=titleMarks.flat().map(p=>new Vector3(...p).project(camera));
      expect(Math.max(...marks.map(p=>Math.abs(p.x)))).toBeLessThan(.93);
      expect(Math.max(...marks.map(p=>p.y))).toBeLessThan(.78);
      expect(Math.min(...marks.map(p=>p.y))).toBeGreaterThan(-.54);
    }
  }
});
