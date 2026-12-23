import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,Matrix4,Mesh,Scene,Vector3,type Object3D} from 'three';
import {describe,it,expect} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {makeHouseholdScene} from '../src/repertory/HouseholdScene';
import {householdRoom,rail} from '../src/repertory/householdProps';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {palm,readActor} from './performerFixture';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(name:string,beat:string){
  const s=data.scenes.find(s=>s.id.endsWith('.'+name))!;
  return stagePlan(s,s.beats.find(b=>b.id===beat)!,ids,false)!;
}
function player(p:Performance,id:string){
  const {rig,root}=readActor(id);
  const a=p.visible.find(v=>v.id===id)!;
  const face=Object.assign(rig.face,{morphTargetDictionary:{blink:0,sorrow:1,smile:2,surprise:3},morphTargetInfluences:[0,0,0,0]});
  function play(t:number){
    poseActor(rig,root,p,a,t,false,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
    return face.morphTargetInfluences.slice();
  }
  return {rig,root,play};
}

describe('only the room and moment currently on stage',()=>{
  it('clears the foreground writing desk and restores the same set after a cut',async()=>{
    const plain=await readSet('plain'),study=await readSet('scholar');
    try{
      for(const p of [shot('030.dismissal','wave-away'),shot('032.consolation','account'),
        shot('080.shelter','consent'),shot('103.companion','suspicion'),shot('110.mourning','plea')]){
        plain.pose(p,.55);
        for(const key of ['desk','paperwork','brush_rest'])expect(plain.root.getObjectByName(key)!.visible).toBe(false);
      }
      const desk=study.root.getObjectByName('desk')!,start=desk.position.clone();
      for(let i=0;i<3;i++){
        study.pose(shot('033.intercede','stop-blow'),.61);
        expect(desk.visible).toBe(true);
        expect(new Box3().setFromObject(desk).max.z).toBeLessThan(-.4);
        study.pose(shot('004.verdict','moment'),.45);
        expect(desk.position).toEqual(start);
      }
    }finally{plain.dispose();study.dispose()}
  });

  it('does not stage the clothes, paper figure, soup, accounts or later arrangements',()=>{
    for(const [code,beat] of [['032.consolation','offer-clothes'],['080.shelter','keep-her'],
      ['103.companion','suspicion'],['110.mourning','plea'],['111.loss','arrangements']]){
      const p=shot(code,beat);
      expect(householdRoom(p)).toBeDefined();
      const item=makeHouseholdScene(p);
      expect(item.root.children.map(c=>c.name)).toEqual(code==='103.companion'?['guest-side-table']:[]);
      item.dispose();
    }
  });

  it('batches each rigid piece, tracks the actual belt and releases every geometry',()=>{
    for(const [code,beat,names] of [
      ['030.dismissal','wave-away',['summer-couch','embroidered-purse']],
      ['033.distracted','dazed',['screen-door']],['033.intercede','stop-blow',['chair-back-and-rails']],
      ['103.companion','recall',['guest-side-table']],
    ] as const){
      const p=shot(code,beat),item=makeHouseholdScene(p),scene=new Scene();
      scene.add(item.root);
      expect(item.root.children.map(o=>o.name)).toEqual(names);
      let faces=0,disposed=0;
      item.root.traverse(o=>{
        if(!(o instanceof Mesh))return;
        faces+=o.geometry.getAttribute('position').count/3;
        o.geometry.addEventListener('dispose',()=>disposed++);
      });
      expect(faces).toBeLessThan(9000);
      if(code==='030.dismissal'){
        const actor=player(p,'baoyu');
        const bag=item.root.getObjectByName('embroidered-purse')!;
        scene.add(actor.root);
        for(const t of [.55,.07,.971,.25]){
          actor.play(t);item.update(scene,t);
          const tie=actor.rig.body.worldToLocal(bag.getWorldPosition(new Vector3()));
          expect(tie.distanceTo(new Vector3(.094,.991,.093))).toBeLessThan(.001);
        }
        actor.root.removeFromParent();item.update(scene,.8);
        expect(bag.visible).toBe(false);
      }
      item.dispose();
      expect(disposed).toBe(names.length);
    }
  });

  it('lets Jinchuan wake, wave, and close her eyes without losing the motion on seek',()=>{
    const actor=player(shot('030.dismissal','wave-away'),'jinchuan');
    expect(actor.play(.01)[0]).toBeGreaterThan(.9);
    const at=(t:number)=>{actor.play(t);return palm(actor.rig,'left')};
    const wave=at(.451);
    expect(wave.y).toBeGreaterThan(.93);
    expect(at(.59).distanceTo(wave)).toBeGreaterThan(.085);
    expect(actor.play(.94)[0]).toBeGreaterThan(.9);
    expect(at(.451).distanceTo(wave)).toBeLessThan(1e-7);
  });
});

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
async function hands(p:Performance,id:string){
  const actor=player(p,id),doc=await io.read('public/models/characters-stream/'+id+'-low.glb');
  function sample(side:'left'|'right'){
    const mesh=doc.getRoot().listNodes().find(n=>n.getName()===id+'_'+side+'Hand')!.getMesh()!;
    const part=mesh.listPrimitives()[0],index=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
    const pos=part.getAttribute('POSITION')!,grasp=part.listTargets()[index].getAttribute('POSITION')!;
    const hand=Object.assign(actor.rig[side+'Hand'],{morphTargetDictionary:{grasp:0},morphTargetInfluences:[0]});
    const points=Array.from({length:pos.getCount()},(_,i)=>({
      base:new Vector3().fromArray(pos.getElement(i,[])),delta:new Vector3().fromArray(grasp.getElement(i,[])),
    })).filter(v=>v.base.y<actor.rig[side+'Forearm'].userData.handAnchorY+.007);
    return ()=>points.map(({base,delta})=>base.clone().addScaledVector(delta,hand.morphTargetInfluences[0]).applyMatrix4(hand.matrixWorld));
  }
  return {...actor,doc,left:sample('left'),right:sample('right')};
}

// Apply the shipped inverse binds and the animated cloth skeleton. Measuring
// a rigid wrist alone misses the broad sleeve that Xiren is steadying.
function sleeve(doc:Document,root:Object3D){
  const node=doc.getRoot().listNodes().find(n=>n.getName()==='baoyu_left_continuousSleeve')!;
  const skin=node.getSkin()!,bind=skin.getInverseBindMatrices()!,part=node.getMesh()!.listPrimitives()[0];
  const pose=skin.listJoints().map((bone,i)=>root.getObjectByName(bone.getName())!.matrixWorld.clone()
    .multiply(new Matrix4().fromArray(bind.getElement(i,[]))));
  const pos=part.getAttribute('POSITION')!,joints=part.getAttribute('JOINTS_0')!,weight=part.getAttribute('WEIGHTS_0')!;
  return Array.from({length:pos.getCount()},(_,i)=>{
    const v=new Vector3().fromArray(pos.getElement(i,[])),out=new Vector3();
    const indices=joints.getElement(i,[]),weights=weight.getElement(i,[]);
    weights.forEach((w,j)=>{if(w)out.addScaledVector(v.clone().applyMatrix4(pose[indices[j]]),w)});
    return out;
  });
}
function closest(a:Vector3[],b:Vector3[]){
  let d=Infinity;
  for(const v of a)for(const w of b)d=Math.min(d,v.distanceToSquared(w));
  return Math.sqrt(d);
}

describe('contacts on the streamed hands and sleeve',()=>{
  it('has Baochai indicate her own robe while offering clothes that are not yet present',async()=>{
    const b=await hands(shot('032.consolation','offer-clothes'),'baochai');
    const nodes=b.doc.getRoot().listNodes();
    const toBody=new Matrix4().fromArray(nodes.find(n=>n.getName()==='baochai_body')!.getWorldMatrix()).invert();
    const robe:Vector3[]=[];
    for(const node of nodes){
      if(!node.getMesh()||!/_body_|_ming_/.test(node.getName()))continue;
      const matrix=toBody.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix()));
      const pos=node.getMesh()!.listPrimitives()[0].getAttribute('POSITION')!;
      for(let i=0;i<pos.getCount();i++){
        const point=new Vector3().fromArray(pos.getElement(i,[])).applyMatrix4(matrix);
        if(point.y>1.08&&point.z>.046&&point.x>-.045)robe.push(point);
      }
    }
    for(const t of [.28,.35,.46]){
      b.play(t);
      const fingers=b.right().map(v=>b.rig.body.worldToLocal(v));
      expect(closest(fingers,robe)).toBeLessThan(.005);
    }
  });
  it('rests the fingers at rail height while the other hand moves away',async()=>{
    const actor=await hands(shot('033.intercede','stop-blow'),'jiazheng');
    for(const t of [.02,.22,.41,.6,.85,.99]){
      actor.play(t);
      const railPoints=actor.right().map(point=>actor.root.worldToLocal(point))
        .filter(p=>Math.abs(p.x-rail.x)<.03&&p.z<rail.front);
      const gap=Math.min(...railPoints.map(p=>p.y+actor.root.position.y-rail.top));
      expect(Math.abs(gap)).toBeLessThan(.003);
      if(t===.6)expect(palm(actor.rig,'left').y).toBeGreaterThan(1);
    }
  });
  it('releases the opening hold as Yuanyang begins to speak',async()=>{
    const p=shot('110.mourning','plea');
    const y=await hands(p,'yuanyang'),f=await hands(p,'wangxifeng');
    for(const t of [0,.05,.1,.38,.55]){
      y.play(t);f.play(t);
      const gap=closest(y.left(),f.right());
      if(t<.11)expect(gap).toBeLessThan(.006);
      else expect(gap).toBeGreaterThan(.065);
    }
  });
  it('supports the hand and sleeve while Baoyu covers his eyes',async()=>{
    const p=shot('111.loss','grief');
    const b=await hands(p,'baoyu'),x=await hands(p,'xiren');
    for(const t of [.3,.41,.55,.72,.86,.98]){
      const face=b.play(t);x.play(t);
      expect(closest(b.left(),x.left())).toBeLessThan(.006);
      expect(closest(sleeve(b.doc,b.root),x.right())).toBeLessThan(.012);
      if(t<.4)expect(face[3]).toBeGreaterThan(.6);
      if(t>.8){
        expect(face[1]).toBeGreaterThan(.5);
        expect(palm(b.rig,'right').y).toBeGreaterThan(1.4);
      }
    }
  });
});
