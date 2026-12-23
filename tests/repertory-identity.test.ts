import {createRequire} from 'node:module';
import {expect,it} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import cast from '../data/canon/repertory.json';
import type {RepertoryScene} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {createIdentityProps} from '../src/repertory/IdentityProps';
import {hidesJade,identityContacts,identityFrame,identityMark,identityMoment,inspection,jewels,pairedSwords} from '../src/repertory/identityActions';
import {reach,rigOf} from '../src/repertory/rig';

const ids=['original80.008.revisit','original80.066.swords','original80.066.return-gift','cheng120.095.revisit','cheng120.103.revisit'];
const score=(id:string,compact=false)=>{
  const s=cast.scenes.find(s=>s.id===id) as RepertoryScene;
  return stagePlan(s,s.beats[0],new Set(s.beats[0].actors.map(a=>a.id)),compact)!;
};
it('limits jewellery and stage props to the reviewed editions, scenes and beats',()=>{
  const p=score(ids[0]);
  expect(['baoyu','baochai','yinger'].map(id=>hidesJade(p,id,.4))).toEqual([true,true,false]);
  expect(jewels(.1).lift).toBe(0);
  expect(jewels(.81).lift).toBe(1);
  for(const scene of cast.scenes){
    const match=identityMoment({...p,scene:scene as RepertoryScene});
    expect(!!match).toBe(ids.includes(scene.id));
  }
  const saved={...p,scene:{...p.scene,id:'saved.008.revisit'}};
  expect(hidesJade(saved,'baoyu',.4)).toBe(false);
  expect(identityFrame(saved,.4,'wide',1.3)).toBeUndefined();
  expect(identityContacts(saved,'baoyu',.4)).toEqual([]);
  expect(identityMark(saved,p.visible[0],.4)).toBeUndefined();
});
it('uncovers paired blades for the gift only, then puts them away before hanging',()=>{
  expect(pairedSwords(false,.439).draw).toBeGreaterThan(.18);
  for(let i=0;i<=100;i++){
    const gift=pairedSwords(false,i/100),back=pairedSwords(true,i/100);
    if(gift.hung)expect(gift.draw).toBe(0);
    expect(back.draw).toBe(0);
    expect(back.hung).toBe(false);
  }
  expect(inspection(score(ids[3]),.55).aided).toBe(true);
  expect(inspection(score(ids[3],true),.55).aided).toBe(false);
});

it.each(ids)('builds a small deterministic assembly and rewinds the camera in %s',id=>{
  const p=score(id),asset=createIdentityProps(p),meshes:T.Mesh[]=[];
  asset.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
  expect(meshes.length).toBeGreaterThan(0);
  expect(meshes.length).toBeLessThan(15);
  let vertices=0;
  for(const o of meshes){
    const a=o.geometry.getAttribute('position');
    expect(a.array.every(Number.isFinite)).toBe(true);
    vertices+=a.count;
  }
  expect(vertices).toBeLessThan(125000);
  const snapshots=[.55,.89,0,.62,1,.55].map(t=>{
    asset.update!(t);
    asset.root.updateMatrixWorld(true);
    const poses=p.visible.map(a=>identityMark(p,a,t));
    expect(poses.every(Boolean)).toBe(true);
    const camera=identityFrame(p,t,'director',1.5)!;
    expect([...camera.eye,...camera.aim,camera.fov].every(Number.isFinite)).toBe(true);
    const transforms=meshes.map(m=>m.matrixWorld.toArray());
    expect(transforms.flat().every(Number.isFinite)).toBe(true);
    return {camera,poses,transforms};
  });
  expect(snapshots.at(-1)).toEqual(snapshots[0]);
  asset.dispose();
});

async function skeleton(io:NodeIO,id:string){
  const doc=(await io.read('public/models/characters/'+id+'-low.glb')).getRoot();
  const holder=new T.Group(),nodes=doc.listNodes();
  const links=nodes.map(node=>{
    const o=new T.Group();
    o.name=node.getName();
    o.userData=node.getExtras();
    o.position.fromArray(node.getTranslation());
    o.quaternion.fromArray(node.getRotation());
    o.scale.fromArray(node.getScale());
    return o;
  });
  const part=(n:typeof nodes[number])=>links[nodes.indexOf(n)];
  for(const n of nodes)for(const child of n.listChildren())part(n).add(part(child));
  for(const n of doc.listScenes()[0].listChildren())holder.add(part(n));
  return {holder,rig:rigOf(holder,id)};
}

it('keeps the palms on the props without stretching the actual low-poly actor rigs',async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const errors:Record<string,{mm:number;time:number}>={};
  let grips=0;
  for(const p of [...ids.map(id=>score(id)),score(ids[3],true)])for(const a of p.visible){
    if(a.id==='zhenshiyin')continue;
    const {holder,rig}=await skeleton(io,a.id);
    for(let i=0;i<=200;i++){
      const t=i/200,mark=identityMark(p,a,t)!;
      holder.position.set(mark.x,0,mark.z);
      holder.rotation.y=mark.yaw;
      rig.body.rotation.y=.064*mark.look;
      for(const {side,point,weight} of identityContacts(p,a.id,t)){
        if(weight<.995)continue;
        const target=new T.Vector3(...point);
        reach(rig,side,target,1);
        const fore=rig[side+'Forearm'];
        const palm=fore.localToWorld(new T.Vector3(0,fore.userData.handAnchorY,0));
        const mm=1000*palm.distanceTo(target);
        const label=[p.scene.id,a.id,side].join('/');
        if(mm>1&&mm>(errors[label]?.mm??0))errors[label]={mm,time:t};
        grips++;
      }
    }
  }
  expect(grips).toBeGreaterThan(1500);
  expect(errors).toEqual({});
});
