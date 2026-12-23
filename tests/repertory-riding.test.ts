import {createRequire} from 'node:module';
import {expect,it} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as THREE from 'three';
import {createRidingHorse} from '../src/repertory/RidingHorse';
import {hoofPath,prepareRider,reinGrip,rideFrame,rideMark,rideXuepan} from '../src/repertory/riding';
import {rigOf} from '../src/repertory/rig';

it('crosses behind Liu Xianglian at a trot, with no sliding during ground contact',()=>{
  expect(rideMark(.4).x).toBeCloseTo(5);
  expect(rideMark(.55).x).toBeCloseTo(0);
  expect(rideMark(.7).x).toBeCloseTo(-5);
  expect(rideMark(.755).x).toBeLessThan(-6.5);
  expect(rideMark(0).x).toBeGreaterThan(7);
  const last=new Map<string,number>();
  let slide=0,stretch=0,suspension=0,landing=0;
  for(let i=0;i<=900;i++){
    const frame=rideFrame(.4+.3*i/900);
    const feet=[];
    for(const side of [-1,1])for(const front of [true,false]){
      const k=side+'-'+front;
      const {grounded,hoof,upper,joint,fetlock}=hoofPath(frame,side,front);
      stretch=Math.max(stretch,Math.abs(upper.distanceTo(joint)-(front?.403:.446)),
        Math.abs(joint.distanceTo(fetlock)-(front?.357:.383)));
      if(!grounded){ last.delete(k);continue; }
      const x=frame.x-hoof.z;
      if(last.has(k))slide=Math.max(slide,Math.abs(x-last.get(k)!));
      else landing++;
      last.set(k,x);
      feet.push(side*(front?1:-1));
    }
    if(!feet.length)suspension++;
    else if(feet.length!==2||feet[0]!==feet[1])throw Error('invalid diagonal support at '+frame.phase);
  }
  expect(suspension).toBeGreaterThan(100);
  expect(landing).toBeGreaterThan(10);
  expect(slide).toBeLessThan(1e-6);
  expect(stretch).toBeLessThan(1e-6);
});

it('keeps all four assemblies finite and restores a pose after seeking',()=>{
  const horse=createRidingHorse();
  const parts:THREE.Mesh[]=[];
  horse.root.traverse(o=>{if(o instanceof THREE.Mesh)parts.push(o)});
  expect(parts).toHaveLength(4);
  expect(parts.reduce((n,o)=>n+o.geometry.index!.count/3,0)).toBeLessThan(25000);
  const legs=horse.root.getObjectByName('hooves-and-reins') as THREE.Mesh;
  const original=legs.geometry.getAttribute('position').array.slice();
  let lowest=Infinity,highest=-Infinity;
  for(let j=0;j<45;j++){
    horse.update(.48+j*.0025);
    horse.root.updateMatrixWorld(true);
    const p=legs.geometry.getAttribute('position');
    expect(p.array.every(Number.isFinite)).toBe(true);
    expect(legs.geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    let floor=Infinity;
    for(let i=0;i<p.count;i++)floor=Math.min(floor,p.getY(i));
    lowest=Math.min(lowest,floor);
    highest=Math.max(highest,floor);
  }
  expect(lowest).toBeCloseTo(0,5);
  expect(highest).toBeGreaterThan(.008);
  horse.update(.55);
  expect(legs.geometry.getAttribute('position').array).toEqual(original);
  horse.dispose();
});

it('fits the robe on a copy and aligns the actual Xue Pan rig with reins and stirrups',async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=(await io.read('public/models/characters/xuepan-low.glb')).getRoot();
  const holder=new THREE.Group(), model=new THREE.Group();
  holder.add(model);
  const nodes=doc.listNodes();
  const objects=nodes.map(node=>{
    const p=node.getMesh()?.listPrimitives()[0].getAttribute('POSITION');
    const o=p?new THREE.Mesh(new THREE.BufferGeometry()):new THREE.Group();
    if(p&&o instanceof THREE.Mesh)o.geometry.setAttribute('position',new THREE.BufferAttribute(p.getArray()!.slice(),3));
    o.name=node.getName();
    o.userData=node.getExtras();
    o.position.fromArray(node.getTranslation());
    o.quaternion.fromArray(node.getRotation());
    o.scale.fromArray(node.getScale());
    return o;
  });
  const object=(node:typeof nodes[number])=>objects[nodes.indexOf(node)];
  for(const node of nodes)for(const child of node.listChildren())object(node).add(object(child));
  for(const node of doc.listScenes()[0].listChildren())model.add(object(node));
  const rig=rigOf(model,'xuepan');
  const robe=rig.skirt.children.find(o=>o instanceof THREE.Mesh) as THREE.Mesh;
  const source=robe.geometry,initial=source.getAttribute('position').array.slice();
  const release=prepareRider(model);
  expect(robe.geometry).not.toBe(source);
  expect(source.getAttribute('position').array).toEqual(initial);
  const horse=createRidingHorse();
  let palmError=0,soleError=0;
  for(const t of [.55,.53,.565,.7,.4,.55]){
    const frame=rideFrame(t);
    horse.update(t);
    rideXuepan(rig,holder,t);
    holder.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      const side=sign<0?'left':'right';
      const fore=rig[side+'Forearm'];
      const palm=fore.localToWorld(new THREE.Vector3(0,fore.userData.handAnchorY,0));
      const target=horse.root.localToWorld(reinGrip(frame,sign));
      palmError=Math.max(palmError,palm.distanceTo(target));
      const boot=new THREE.Box3().setFromObject(rig[side+'Leg'],true);
      soleError=Math.max(soleError,Math.abs(boot.min.y-frame.sole));
    }
  }
  expect(palmError).toBeLessThan(.001);
  expect(soleError).toBeLessThan(.001);
  release();
  horse.dispose();
});
