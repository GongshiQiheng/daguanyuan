import {createRequire} from 'node:module';
import {expect,it} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import repertory from '../data/canon/repertory.json';
import type {RepertoryScene} from '../src/repertory/data';
import {stagePlan,viewAt,type Performance,type XYZ} from '../src/repertory/director';
import {kneeFrame} from '../src/repertory/floorPose';
import {rigOf,reach} from '../src/repertory/rig';
import {rainMark,rainContacts,rainAngle,rainMoment,readingLight,rockSeats,stringBreak} from '../src/repertory/rainActions';
import {createRainProps} from '../src/repertory/RainProps';

function plan(id:string,index=0){
  const scene=repertory.scenes.find(s=>s.id===id) as RepertoryScene;
  const beat=scene.beats[index];
  return stagePlan(scene,beat,new Set(beat.actors.map(a=>a.id)),false)!;
}
const visit=plan('original80.045.revisit'),delivery=plan('original80.045.delivery');
const suggest=plan('original80.045.swallows'),confide=plan('original80.045.swallows',1);
const listen=plan('cheng120.087.revisit');
const scores=[visit,delivery,suggest,confide,listen];

it('keeps the food a proposal until night, the messenger off stage and the musician unseen',()=>{
  expect(scores.map(rainMoment)).toEqual(['lamp','parcels','suggest','confide','listen']);
  expect(scores.map(p=>p.night)).toEqual([true,true,false,false,true]);
  expect(delivery.visible.map(a=>a.id)).toEqual(['daiyu']);
  expect(delivery.beat.voices).toContain('hengwupo');
  expect(listen.visible.map(a=>a.id)).toEqual(['miaoyu','baoyu']);
  for(const p of [suggest,confide]){
    const {root}=createRainProps(p);
    expect(root.children).toEqual([]);
  }
  expect(rainMoment({...visit,scene:{...visit.scene,id:'saved.045.revisit'}})).toBeUndefined();
  expect(rainMoment({...visit,beat:delivery.beat})).toBeUndefined();
});

it('draws rain outside the moon window and rewinds the three lightweight sets',()=>{
  for(const p of [visit,delivery,listen]){
    const {root,update,dispose}=createRainProps(p);
    let vertices=0,draws=0;
    root.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.LineSegments){
        draws++;
        vertices+=o.geometry.attributes.position.count;
        expect(o.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
      }
    });
    expect(draws).toBeLessThan(13);
    expect(vertices).toBeLessThan(60000);
    expect(!!root.getObjectByName('two-sealed-parcels')).toBe(p===delivery);
    expect(!!root.getObjectByName('indoor-lamp')).toBe(p===visit);
    expect(!!root.getObjectByName('two-rock-seats')).toBe(p===listen);
    const streaks=root.getObjectByName('rain-outside') as T.LineSegments|undefined;
    expect(!!streaks).toBe(p!==listen);
    const frames=[.55,.287,1,.055,.55].map(t=>{
      update(t);root.updateMatrixWorld(true);
      const mats:number[][]=[];
      root.traverse(n=>mats.push(n.matrixWorld.toArray()));
      const a=streaks?.geometry.attributes.position;
      if(a)for(let i=0;i<a.count;i++)if(a.getZ(i)>=-2.41)throw new Error('Rain in study');
      return {mats,drops:a?.array.slice()};
    });
    expect(frames.at(-1)).toEqual(frames[0]);
    dispose();
  }
});

async function load(io:NodeIO,id:string){
  const doc=(await io.read('public/models/characters/'+id+'-low.glb')).getRoot();
  const holder=new T.Group(),nodes=doc.listNodes();
  const linked=new Map(nodes.map(n=>{
    const o=new T.Group();
    o.name=n.getName();o.userData=n.getExtras();
    o.position.fromArray(n.getTranslation());
    o.quaternion.fromArray(n.getRotation());
    o.scale.fromArray(n.getScale());
    return [n,o];
  }));
  for(const [n,o] of linked)for(const child of n.listChildren())o.add(linked.get(child)!);
  for(const n of doc.listScenes()[0].listChildren())holder.add(linked.get(n)!);
  const hand=nodes.find(n=>n.getName()===id+'_rightHand')!.getMesh()!.listPrimitives()[0];
  return {holder,rig:rigOf(holder,id),hand};
}
it('checks actual palm reach, flame clearance and hand screening against the low detail rigs',async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const errors:Record<string,number>={};
  let clearance=Infinity,screen=0,face=Infinity,shadedFrames=0;
  for(const p of scores)for(const a of p.visible){
    const {holder,rig,hand}=await load(io,a.id);
    for(let i=0;i<=120;i++){
      const t=i/120,mark=rainMark(p,a,t)!;
      const rising=p===listen&&a.id==='miaoyu'?kneeFrame('rise',p.beat.id,t):null;
      const seated=p===visit&&a.id==='daiyu'||p===listen&&a.id==='baoyu';
      const look=mark.look+(a.targetId?(a.id==='baochai'?.47:-.47):0);
      holder.position.set(mark.x,-(rising?.drop??(seated?.305:0)),mark.z);
      holder.rotation.y=mark.yaw;
      rig.body.position.set(0,rising?.height??0,rising?.depth??0);
      rig.body.rotation.set(rising?.lean??0,rising?0:.064*look,0,'YXZ');
      rig.head.rotation.set(mark.nod+(seated?.048:0),look,0);
      for(const {side,point,weight,curl} of rainContacts(p,a.id,t)){
        if(weight<.995)continue;
        const goal=new T.Vector3(...point);
        reach(rig,side,goal,1);
        const fore=rig[side+'Forearm'];
        const palm=fore.localToWorld(new T.Vector3(0,fore.userData.handAnchorY,0));
        const mm=1000*palm.distanceTo(goal);
        const k=p.id+'/'+a.id+'/'+side;
        if(mm>1)errors[k]=Math.max(errors[k]??0,mm);
        if(p===visit&&a.id==='baoyu'&&side==='right'){
          const {flame,cheek,cover}=readingLight(t);
          const ray=new T.Line3(new T.Vector3(...flame),new T.Vector3(...cheek));
          const pos=hand.getAttribute('POSITION')!,delta=hand.listTargets()[0].getAttribute('POSITION')!;
          let obstruction=Infinity;
          for(let j=0;j<pos.getCount();j++){
            const v=new T.Vector3(...pos.getElement(j,[])).addScaledVector(new T.Vector3(...delta.getElement(j,[])),curl!);
            rig.rightHand.localToWorld(v);
            clearance=Math.min(clearance,v.distanceTo(ray.start));
            face=Math.min(face,v.distanceTo(ray.end));
            obstruction=Math.min(obstruction,v.distanceTo(ray.closestPointToPoint(v,true,new T.Vector3())));
          }
          if(cover>.99){screen=Math.max(screen,obstruction);shadedFrames++}
        }
      }
    }
  }
  expect(errors).toEqual({});
  expect(shadedFrames).toBeGreaterThan(25);
  expect(clearance).toBeGreaterThan(.066);
  expect(face).toBeGreaterThan(.066);
  expect(screen).toBeLessThan(.016);
});

function project(p:Performance,t:number,aspect:number,point:XYZ){
  const frame=viewAt(p,t,aspect,'director');
  const camera=new T.PerspectiveCamera(frame.fov,aspect,.04,125);
  camera.position.fromArray(frame.eye);camera.lookAt(...frame.aim);
  camera.updateMatrixWorld();
  return new T.Vector3(...point).project(camera);
}
it('frames the speaker or prop on wide and narrow stages, with Baoyu left behind after the break',()=>{
  const checks:[Performance,number,XYZ][]=[
    [visit,.578,readingLight(.578).flame],[visit,.578,readingLight(.578).shade],[visit,.578,readingLight(.578).cheek],
    // Top of Baoyu's bun in the raised-lamp pose, measured on his stage rig.
    [visit,.54,[-.238,1.696,.063]],[visit,.836,[-.223,1.482,.041]], [delivery,.124,[-1.197,1.543,-1.179]],
    [delivery,.524,[-.24,1.012,.276]],[delivery,.89,[.239,1.413,0]],
    [suggest,.293,[.36,1.409,.09]],[confide,.903,[-.368,1.449,.06]],
    [listen,.121,[.47,1.202,1.339]],[listen,.46,[-.372,1.12,1.15]],
    [listen,.643,[-.36,1.26,1.23]],[listen,.967,[.379,1.19,1.36]],
  ];
  for(const [p,t,point] of checks)for(const ratio of [.52,.77,1.33,1.79,2.17]){
    const {x,y,z}=project(p,t,ratio,point);
    expect(Math.max(Math.abs(x),Math.abs(y)),p.id+' '+t+' '+ratio).toBeLessThan(.88);
    expect(z).toBeLessThan(1);
  }
  const a=listen.visible[0];
  expect(rainMark(listen,a,stringBreak)!.x).toBeCloseTo(rockSeats[0][0]);
  expect(kneeFrame('rise','moment',stringBreak).drop).toBeCloseTo(.305);
  expect(kneeFrame('rise','moment',.705).drop).toBeCloseTo(0);
  const out=rainMark(listen,a,.99)!;
  const offscreen=project(listen,.99,2.17,[out.x,1.23,out.z]);
  expect(offscreen.z>1||offscreen.x < -1.1).toBe(true);
  expect(rainAngle(listen,.178,'director',1.55)!.eye[2]).toBeGreaterThan(2.5);
  expect(rainAngle(listen,.437,'director',1.55)!.eye[2]).toBeLessThan(0);
});
