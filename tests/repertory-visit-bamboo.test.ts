import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,MathUtils,Mesh,Triangle,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {bambooProps} from '../src/repertory/VisitBamboo';
import {booksShot,nameShot,gauzeShot,drapeGrip,drapePoint,silkPoint} from '../src/repertory/visitBambooMoves';
import {readActor,palm} from './performerFixture';
import {readSet} from './setFixture';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
function score(key:string){
  const [name,beat]=key.split('/'),scene=data.scenes.find(s=>s.id===name)!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,ids,false)!;
}
const books=score(booksShot),name=score(nameShot),gauze=score(gauzeShot);
function player(id:string,high=false){
  const {root,rig}=readActor(id,id,high);
  function pose(p:Performance,t:number,still=false){
    const a=p.visible.find(a=>a.id===id)!;
    poseActor(rig,root,p,a,t,still,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
  }
  const eyes=[rig.leftEye,rig.rightEye];
  const centre=()=>eyes[0].getWorldPosition(new Vector3()).lerp(eyes[1].getWorldPosition(new Vector3()),.5);
  const error=(target:Vector3)=>Math.max(...eyes.map(eye=>MathUtils.radToDeg(
    eye.getWorldDirection(new Vector3()).angleTo(target.clone().sub(eye.getWorldPosition(new Vector3()))))));
  return {rig,pose,centre,error};
}

async function hands(id:string,high=false){
  const actor=player(id,high);
  const doc=await io.read('public/models/characters-stream/'+id+(high?'':'-low')+'.glb');
  function vertices(side:'left'|'right'){
    const hand=actor.rig[side+'Hand'] as Mesh;
    const model=doc.getRoot().listNodes().find(n=>n.getName()===hand.name)!.getMesh()!;
    const index=(model.getExtras().targetNames as string[]).indexOf('grasp');
    const primitive=model.listPrimitives()[0],p=primitive.getAttribute('POSITION')!;
    const delta=primitive.listTargets()[index].getAttribute('POSITION')!;
    const points=Array.from({length:p.getCount()},(_,i)=>({
      base:new Vector3().fromArray(p.getElement(i,[])),curl:new Vector3().fromArray(delta.getElement(i,[])),
    }));
    hand.morphTargetDictionary={grasp:0};
    hand.morphTargetInfluences=[0];
    return ()=>points.map(v=>v.base.clone().addScaledVector(v.curl,hand.morphTargetInfluences![0]).applyMatrix4(hand.matrixWorld));
  }
  return {...actor,left:vertices('left'),right:vertices('right')};
}

// Measure actual curled fingers against the animated triangles near a
// particular hem or corner. A palm passing somewhere through the cloth
// would otherwise count as successfully raising its edge.
function contact(cloth:Mesh,points:Vector3[],target:Vector3){
  const p=cloth.geometry.getAttribute('position'),idx=cloth.geometry.getIndex()!.array;
  const tri=new Triangle(),near=new Vector3();
  const fingers=points.filter(v=>target.distanceTo(v)<.079);
  let gap=Infinity;
  for(let j=0;j<idx.length;j+=3){
    tri.a.fromBufferAttribute(p,idx[j]);
    if(target.distanceTo(tri.a)>.11)continue;
    tri.b.fromBufferAttribute(p,idx[j+1]);tri.c.fromBufferAttribute(p,idx[j+2]);
    for(const v of fingers)gap=Math.min(gap,tri.closestPointToPoint(v,near).distanceTo(v));
  }
  return gap;
}

describe('chapter 40 in the bamboo study',()=>{
  it.each([false,true])('supports the tray from below, clear of the bowl and desk, high=%s',async high=>{
    const actor=await hands('daiyu',high),props=bambooProps(books),study=await readSet('study');
    const tea=props.root.getObjectByName('covered-tea')!;
    study.pose(books,.5);
    const desk=new Box3().setFromObject(study.root.getObjectByName('desk')!,true);
    const heights:number[]=[];
    for(let k=0;k<=24;k++){
      const t=k/24;
      actor.pose(books,t);props.update(t);
      heights.push(tea.position.y);
      const bounds=new Box3().setFromObject(tea,true);
      expect(desk.min.z-bounds.max.z).toBeGreaterThan(.045);
      expect(tea.rotation.x).toBe(0);
      for(const pts of [actor.left(),actor.right()]){
        let closest=-Infinity;
        for(const pt of pts){
          pt.sub(tea.position);
          if(Math.hypot(pt.x,pt.z)<.141)closest=Math.max(closest,pt.y);
        }
        expect(closest).toBeGreaterThan(-.002);
        expect(closest).toBeLessThanOrEqual(.0001);
      }
    }
    expect(Math.max(...heights)-heights[0]).toBeGreaterThan(.085);
    props.dispose();study.dispose();
  });

  it('raises the curtain by the moving edge and follows the desk up to the books',async()=>{
    const actor=await hands('zijuan'),visitor=player('liulaolao'),props=bambooProps(books);
    const cloth=props.root.getObjectByName('lifted-curtain') as Mesh;
    for(const t of [.13,.23,.38,.52,.75,.896,.34]){
      actor.pose(books,t);props.update(t);
      expect(contact(cloth,actor.right(),new Vector3(...drapePoint(0,drapeGrip,t)))).toBeLessThan(.006);
      expect(drapePoint(0,0,t)).toEqual(drapePoint(0,0,0));
    }
    expect(drapePoint(0,drapeGrip,.47)[1]-drapePoint(0,drapeGrip,0)[1]).toBeGreaterThan(.25);
    visitor.pose(books,.379);
    expect(visitor.error(new Vector3(.385,.804,.741))).toBeLessThan(6);
    visitor.pose(books,.827);
    expect(visitor.error(new Vector3(-3.144,1.756,-.143))).toBeLessThan(6);
    expect(visitor.error(new Vector3(-2.16,1.756,-.68))).toBeLessThan(13);
    props.dispose();
  });

  it('directs the visitor from the speaker to Daiyu and clears previous wrist solves on a cut',()=>{
    const elder=player('jiamu'),guest=player('liulaolao'),girl=player('daiyu');
    elder.pose(name,.111);guest.pose(name,.111);
    expect(guest.error(elder.centre())).toBeLessThan(7);
    elder.pose(name,.444);girl.pose(name,.444);
    const finger=new Vector3(0,-1,0).transformDirection(elder.rig.rightHand.matrixWorld);
    const aim=girl.centre().sub(palm(elder.rig,'right'));
    expect(MathUtils.radToDeg(finger.angleTo(aim))).toBeLessThan(5);
    guest.pose(name,.581);girl.pose(name,.581);
    expect(guest.error(girl.centre())).toBeLessThan(7);
    const pose=()=>[elder,girl].flatMap(c=>['rightHand','leftHand','head','rightEye'].flatMap(k=>c.rig[k].matrixWorld.elements));
    guest.pose(name,.5);girl.pose(name,.444);
    const reference=pose();
    elder.pose(gauze,.792);girl.pose(books,.38,true);
    elder.pose(name,.444);girl.pose(name,.444);
    expect(pose()).toEqual(reference);
  });

  it.each([false,true])('opens a silver-red sample while the old pane stays green, high=%s',async high=>{
    const feng=await hands('wangxifeng',high),elder=await hands('jiamu');
    const props=bambooProps(gauze);
    const silk=props.root.getObjectByName('silver-red-sample') as Mesh;
    const old=props.root.getObjectByName('old-green-gauze')!;
    const fixed=old.position.clone();
    for(const t of [.227,.41,.56,.686,.92,.55]){
      props.update(t);feng.pose(gauze,t);elder.pose(gauze,t);
      for(const [side,u] of [['left',0],['right',1]] as const){
        expect(contact(silk,feng[side](),new Vector3(...silkPoint(u,0,t)))).toBeLessThan(.007);
      }
      if(t>.521&&t<.7){
        expect(contact(silk,elder.right(),new Vector3(...silkPoint(0,.429,t)))).toBeLessThan(.007);
        for(const actor of [elder,feng])expect(actor.error(new Vector3(...silkPoint(.24,.097,t)))).toBeLessThan(6);
      }
      expect(old.visible).toBe(true);
      expect(old.position).toEqual(fixed);
    }
    props.dispose();
  });
});
