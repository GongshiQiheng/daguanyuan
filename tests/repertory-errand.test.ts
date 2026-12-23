import {stillPhase} from '../src/repertory/stagePhase';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,Euler,PerspectiveCamera,Quaternion,Triangle,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt,type Performance} from '../src/repertory/director';
import {applause,cashAt,cordHalf,divan,errandContacts,errandFrame,errandMark,errandScene} from '../src/repertory/errandActions';
import {sits} from '../src/repertory/movement';
import {poseActor} from '../src/repertory/poseActor';
import {stageCues} from '../src/repertory/sound';
import {business} from '../src/repertory/stageActions';
import {costume,type Lens} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,id:string,compact=false){
  const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
  return stagePlan(scene,scene.beats.find(b=>b.id===id)!,available,compact)!;
}
const cues=[
  ['023.moving-in','choose','daiyu'],['023.moving-in','agree','baoyu'],['023.moving-in','moment','jiamu'],
  ['039.revisit','story','liulaolao'],['039.revisit','aside','baoyu'],
  ['039.revisit','coins','mingyan'],['039.revisit','moment','mingyan'],
];

function performers(p:Performance){
  return p.visible.map(a=>{
    const {rig,root}=readActor(a.id,costume(p.scene,p.beat.id,a.id));
    const phase=[...a.id].reduce((n,c)=>n+c.charCodeAt(0),0)%7;
    return {a,rig,root,phase,pose:(t:number,still=false)=>poseActor(rig,root,p,a,t,still,phase,null,null)};
  });
}

// Staggered wrists cannot be checked by projecting onto a common plane.
// Measure the nearest surface and reject vertices inside the opposite hand.
function handClearance(points:Vector3[],faces:Triangle[]){
  const tmp=new Vector3(),normal=new Vector3(),toPoint=new Vector3();
  const nearby=faces.map(face=>({face,bounds:new Box3().setFromPoints([face.a,face.b,face.c]).expandByScalar(.01)}));
  let minimum=Infinity,inside=0;
  for(const point of points){
    let nearest=Infinity,depth=0;
    for(const {face,bounds} of nearby){
      if(!bounds.containsPoint(point))continue;
      face.closestPointToPoint(point,tmp);
      const distance=point.distanceTo(tmp);
      if(distance>=nearest)continue;
      nearest=distance;
      depth=toPoint.subVectors(point,tmp).dot(face.getNormal(normal));
    }
    if(nearest<.01)inside=Math.min(inside,depth);
    minimum=Math.min(minimum,nearest);
  }
  expect(minimum).toBeLessThan(.003);
  expect(inside).toBeGreaterThan(-.002);
}

describe('reported places and the two conversations',()=>{
  it('only stages the seven checked beats, with the same speakers on a phone',()=>{
    const seen:string[]=[];
    for(const s of data.scenes)for(const b of s.beats){
      const p=stagePlan(s,b,available,true);
      if(!p)continue;
      if(!errandScene(p)){
        expect(errandFrame(p,.55,'director',1)).toBeUndefined();
        expect(errandMark(p,p.visible[0],.55)).toBeUndefined();
        expect(errandContacts(p,p.visible[0].id,.55)).toEqual([]);
        continue;
      }
      seen.push(p.id);
      expect(p.visible).toEqual(b.actors);
      expect(p.set).toBe(['coins','reply'].includes(errandScene(p)!)?'court':'estate');
      expect(p.night).toBe(errandScene(p)==='reply');
    }
    expect(seen).toEqual(cues.map(([code,id])=>'original80.'+code+'/'+id));
    const coins=shot('039.revisit','coins');
    const absent={...coins,visible:coins.visible.slice(0,1)};
    expect(errandScene(absent)).toBeUndefined();
    expect(errandContacts(absent,'baoyu',.35)).toEqual([]);
  });

  it('turns the listeners successively toward an unseen messenger',()=>{
    const p=shot('023.moving-in','moment');
    const yaw=(id:string,t:number)=>actorMark(p,p.visible.find(a=>a.id===id)!,t).yaw;
    expect(p.visible.map(a=>a.id)).toEqual(['jiamu','baoyu','daiyu']);
    expect(yaw('jiamu',.1)).toBeLessThan(yaw('jiamu',0));
    expect(yaw('baoyu',.1)).toBe(yaw('baoyu',0));
    expect(yaw('baoyu',.3)).toBeLessThan(yaw('baoyu',0)-.8);
    expect(yaw('daiyu',.4)).toBeGreaterThan(yaw('daiyu',0)+.4);
  });

  it('seats the storyteller in front of the couch and leaves the others behind for the private question',()=>{
    const story=shot('039.revisit','story');
    expect(story.visible.every(a=>sits(story,a))).toBe(true);
    const marks=Object.fromEntries(story.visible.map(a=>[a.id,actorMark(story,a,.55)]));
    expect(marks.jiamu).toMatchObject(divan);
    expect(marks.liulaolao.z).toBeGreaterThan(marks.jiamu.z+.6);
    const aside=shot('039.revisit','aside');
    expect(aside.visible.map(a=>a.id)).toEqual(['baoyu','liulaolao']);
    const [boy,elder]=performers(aside);
    for(const t of [.23,.28,.33,.38]){
      boy.pose(t);elder.pose(t);
      const hand=elder.rig.leftForearm.worldToLocal(palm(boy.rig,'right'));
      expect(hand.y).toBeLessThan(-.11);
      expect(hand.y).toBeGreaterThan(-.225);
      expect(Math.hypot(hand.x,hand.z)).toBeGreaterThan(.049);
      expect(Math.hypot(hand.x,hand.z)).toBeLessThan(.111);
    }
    expect(errandContacts(aside,'baoyu',.7)).toEqual([]);
  });

  it.each(cues)('keeps %s / %s in reach at normal speed, on seek and on the still frame',(code,id)=>{
    const p=shot(code,id),cast=performers(p);
    let worst=0,count=0;
    for(let i=0;i<=241;i++){
      const still=i===241,t=still?stillPhase(p):((i*89)%241)/240;
      for(const {a,rig,pose} of cast){
        pose(t,still);
        const hands=business(p,a.id,t);
        expect(hands).toEqual(errandContacts(p,a.id,t));
        for(const c of hands){
          if(c.weight<.999)continue;
          const distance=palm(rig,c.side).distanceTo(new Vector3(...c.point));
          worst=Math.max(worst,distance);
          count++;
        }
      }
    }
    expect(count).toBeGreaterThan(45);
    expect(worst).toBeLessThan(.003);
  });

  it('matches the two claps to the actual open hand surfaces and to the sound',async()=>{
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    for(const [p,id,t] of [
      [shot('023.moving-in','agree'),'baoyu',applause.agree],
      [shot('039.revisit','moment'),'mingyan',applause.reply],
    ] as const){
      const {pose,rig,root,phase}=performers(p).find(c=>c.a.id===id)!;
      const claps=stageCues(p).filter(c=>c.sound==='clap');
      expect(claps.map(c=>c.at)).toEqual([t]);
      const doc=await io.read('public/models/characters-stream/'+id+'-low.glb');
      const hands=errandContacts(p,id,t);
      expect(hands.map(c=>c.side)).toEqual(['left','right']);
      pose(t);
      const [left,right]=hands.map(({side,curl})=>{
        const node=doc.getRoot().listNodes().find(n=>n.getName()===id+'_'+side+'Hand')!;
        const mesh=node.getMesh()!.listPrimitives()[0];
        const verts=mesh.getAttribute('POSITION')!.getArray()!;
        const delta=mesh.listTargets()[0].getAttribute('POSITION')!.getArray()!;
        const hand=rig[side+'Hand'];
        const points=Array.from({length:verts.length/3},(_,i)=>{
          const vertex=new Vector3().fromArray(verts,i*3);
          vertex.addScaledVector(new Vector3().fromArray(delta,i*3),curl!);
          return hand.localToWorld(vertex);
        });
        const indices=mesh.getIndices()!.getArray()!;
        const faces=Array.from({length:indices.length/3},(_,i)=>new Triangle(
          points[indices[i*3]],points[indices[i*3+1]],points[indices[i*3+2]]));
        const rotation=hand.getWorldQuaternion(new Quaternion());
        expect(new Vector3(0,-1,0).applyQuaternion(rotation).y).toBeGreaterThan(.6);
        return {points,faces,normal:new Vector3(0,0,-1).applyQuaternion(rotation)};
      });
      expect(left.normal.dot(right.normal)).toBeLessThan(-.75);
      handClearance(left.points,right.faces);
      handClearance(right.points,left.faces);
      for(const dt of [-.054,.068]){
        pose(t+dt);
        expect(palm(rig,'left').distanceTo(palm(rig,'right'))).toBeGreaterThan(.27);
      }
      pose(t);
      pose(.55,true);
      expect(rig.leftHand.position.length()+rig.rightHand.position.length()).toBe(0);
      pose(t);
      const next=shot('039.revisit','coins');
      poseActor(rig,root,next,next.visible.find(a=>a.id===id)!,0,false,phase,null,null);
      expect(rig.leftHand.position.length()+rig.rightHand.position.length()).toBe(0);
    }
  });

  it('passes the same cord between the two hands before Mingyan leaves',()=>{
    const p=shot('039.revisit','coins');
    expect(stageCues(p).filter(c=>c.sound==='coin').map(c=>c.at)).toEqual(expect.arrayContaining([.355,.468,.612]));
    for(let i=0;i<=200;i++){
      const t=i/200,money=cashAt(t);
      expect(money.owner).toBe(t<.468?'baoyu':'mingyan');
      expect(errandContacts(p,money.owner,t).some(c=>c.weight===1)).toBe(true);
      for(const s of [-1,1]){
        const knot=new Vector3(s*cordHalf,0,0).applyEuler(new Euler(money.sway,money.yaw,money.tilt,'YZX'))
          .add(new Vector3(...money.position));
        expect(knot.distanceTo(new Vector3(...(s<0?money.from:money.to)))).toBeLessThan(.0001);
      }
    }
    expect(cashAt(.434)).toMatchObject({giving:1,taking:1});
    const runner=p.visible.find(a=>a.id==='mingyan')!;
    expect(actorMark(p,runner,.611).stride).toBe(0);
    expect(actorMark(p,runner,.852).stride).toBeGreaterThan(.95);
    expect(cashAt(1).position[0]-cashAt(.72).position[0]).toBeGreaterThan(.7);
  });

  it.each(cues)('frames the main action in %s / %s at landscape and phone ratios',(code,id,lead)=>{
    let max=0;
    for(const aspect of [.46,.75,1.34,16/9]){
      const p=shot(code,id,aspect<1),cast=performers(p);
      for(const lens of ['director','wide','portrait'] as Lens[]){
        const camera=new PerspectiveCamera(35,aspect,.04,125);
        for(let i=0;i<=41;i++){
          const still=i===41,t=still?stillPhase(p):i/40;
          const view=viewAt(p,t,aspect,lens);
          camera.position.fromArray(view.eye);
          camera.lookAt(...view.aim);
          camera.fov=view.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
          const include=(point:Vector3)=>{
            const v=point.project(camera);
            max=Math.max(max,Math.abs(v.x),Math.abs(v.y));
          };
          for(const {a,pose,rig} of cast){
            if(lens==='portrait'&&a.id!==lead)continue;
            pose(t,still);
            // The director cuts in to the cord while both hands hold it.
            if(!(lens==='director'&&id==='coins'&&t>.14&&t<.7)){
              include(rig.head.localToWorld(new Vector3(0,.06,0)));
            }
            for(const grip of errandContacts(p,a.id,t))if(grip.weight>=.999)include(palm(rig,grip.side));
          }
          if(id==='coins'){
            const cash=cashAt(t);
            for(const s of [-1,1])include(new Vector3(s*.13,-.211,.04).add(new Vector3(...cash.position)));
          }
        }
      }
    }
    expect(max).toBeLessThan(.94);
  });
});
