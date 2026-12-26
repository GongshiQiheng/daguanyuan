import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Group,Mesh,MeshStandardMaterial,Object3D,ShaderLib,type WebGLRenderer} from 'three';
import {GLTFLoader} from 'three-stdlib';
import {it,expect,vi} from 'vitest';
import {actorHeadFiles} from '../scripts/actorHeads';
import {DownloadQueue} from '../src/loading/assetDelivery';
import {actorFocus,headRoom,mountActorHead} from '../src/repertory/actorFocus';
import {finishActor} from '../src/repertory/actorFinish';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {viewResources} from '../src/repertory/viewResources';
import {morph,rigOf} from '../src/repertory/rig';
import {stagePlan} from '../src/repertory/stagePlan';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {readModel} from './siteActorFixture';
import type {Repertory} from '../src/repertory/data';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';

const files=actorHeadFiles(process.cwd());
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const book={...catalogue,fiction} as Repertory;
const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
const bytesOf=(a:ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);

function count(root:Object3D){
  let calls=0,triangles=0;
  root.traverseVisible(mesh=>{
    if(mesh instanceof Mesh){
      calls++;
      triangles+=mesh.geometry.index.count/3;
    }
  });
  return {calls,triangles};
}

it.each(files)('upgrades only $id’s cranium on the live rig and releases it without a second costume',async({id,source:bytes,entry})=>{
  expect(entry.bytes).toBeLessThan(900000);
  expect(entry.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
  expect(entry.path).toBe('assets/actor-head-'+id+'-'+entry.sha256.slice(0,20)+'.bin');
  const doc=await io.readBinary(bytes);
  expect(doc.getRoot().listTextures()).toHaveLength(0);
  expect(doc.getRoot().listSkins()).toHaveLength(0);
  expect(doc.getRoot().listMeshes()).toHaveLength(2);
  for(const ext of doc.getRoot().listExtensionsUsed())ext.dispose();
  const packet=(await new GLTFLoader().parseAsync(new Uint8Array(await io.writeBinary(doc)).buffer,'')).scene;
  const source=await readModel(id+'-low'),model=cloneActorRig(source),high=await readModel(id);
  for(const part of packet.children){
    expect(part).toBeInstanceOf(Mesh);
    const read=(part as Mesh).geometry,expected=(high.getObjectByName(part.name) as Mesh).geometry;
    expect(bytesOf(read.index!.array).equals(bytesOf(expected.index!.array))).toBe(true);
    for(const [name,a] of Object.entries(expected.attributes))
      expect(bytesOf(read.attributes[name].array).equals(bytesOf(a.array)),name).toBe(true);
    expect(read.morphAttributes.position?.length).toBe(expected.morphAttributes.position?.length);
    for(const [i,a] of (expected.morphAttributes.position??[]).entries())
      expect(bytesOf(read.morphAttributes.position![i].array).equals(bytesOf(a.array))).toBe(true);
  }
  const root=new Group(),view=viewResources();
  root.add(model);view.prepare(model);
  const finish=finishActor(model,id),rig=rigOf(model,id,false),before=count(model);
  const oldFace=rig.face,oldJoint=rig.head,hand=rig.rightHand;
  const old=source.getObjectByName(id+'_face') as Mesh;
  const attach=()=>mountActorHead({id,source,model,rig,finish},packet)!;
  const detach=attach();
  expect(rig.face).not.toBe(oldFace);
  expect(rig.head).toBe(oldJoint);
  expect(rig.rightHand).toBe(hand);
  expect((rig.face as Mesh).castShadow).toBe(false);
  expect((rig.face as Mesh).geometry.attributes.position.count).toBeGreaterThan(17500);
  expect(count(model).calls).toBe(before.calls);
  expect(count(model).triangles-before.triangles).toBeLessThan(49000);
  expect(old.geometry.attributes.rootShade).toBeUndefined();
  expect((packet.getObjectByName(id+'_face') as Mesh).geometry.attributes.rootShade).toBeUndefined();
  const release=vi.spyOn((rig.face as Mesh).geometry,'dispose');
  const s=book.scenes.find(s=>s.id==='original80.026.closed-door')!;
  if(id==='daiyu'){
    const p=stagePlan(s,s.beats[0],available,false)!;
    const at=()=>{
      poseActor(rig,root,p,p.visible[0],.305,false,actorPhase(id),null,null);
      root.updateMatrixWorld(true);
      return [rig.head.matrixWorld.toArray(),hand.matrixWorld.toArray(),(rig.face as Mesh).morphTargetInfluences];
    };
    const highPose=at();
    detach();
    expect(at()).toEqual(highPose);
  }else detach();
  expect(release).toHaveBeenCalledTimes(1);
  expect(rig.face).toBe(oldFace);
  expect(count(model)).toEqual(before);
  const replay=attach();replay();
  expect(count(model)).toEqual(before);
  expect(mountActorHead({id,source,model,rig,finish},new Group())).toBeUndefined();
  finish.dispose();view.dispose();disposeActorRig(model);
});

it('keeps ensembles, distant views, period costumes and high-detail originals out of the upgrade',()=>{
  let upgrades=0;
  for(const s of book.scenes){
    const alternatives=book.fiction!.variations.find(f=>f.sceneId===s.id)?.options.flatMap(o=>o.beats)??[];
    for(const b of [...s.beats,...alternatives]){
      const p=stagePlan(s,b,available,false);
      if(!p)continue;
      expect(actorFocus(p,'wide')).toBeUndefined();
      expect(actorFocus({...p,detail:true})).toBeUndefined();
      for(const lens of ['director','portrait'] as const){
        const chosen=p.visible.filter(a=>actorFocus(p,lens)===a.id&&costume(s,b.id,a.id)===a.id&&files.some(f=>f.id===a.id));
        expect(chosen.length).toBeLessThanOrEqual(p.visible.length>3?0:1);
        upgrades+=chosen.length;
      }
    }
  }
  expect(upgrades).toBeGreaterThan(30);
  const gl={capabilities:{maxTextureSize:8192},info:{render:{triangles:320000},memory:{textures:165}}} as WebGLRenderer;
  expect(headRoom(gl)).toBe(true);
  expect(headRoom(gl,4)).toBe(false);
  gl.info.render.triangles=2000000;
  expect(headRoom(gl)).toBe(false);
});

it('leaves the last network slot open and cancels an abandoned optional head',async()=>{
  const queue=new DownloadQueue(2),path=files[0].entry.path;
  let end!:(res:Response)=>void;
  const run=vi.fn(()=>Promise.resolve(new Response()));
  const base=queue.enqueue('models/characters-stream/daiyu-low.glb',()=>new Promise(accept=>{end=accept}));
  const leave=queue.reserveModel(path,true)!;
  const extra=queue.enqueue(path,run,undefined,true);
  expect(queue.snapshot().pending).toEqual([path]);
  leave();
  await expect(extra).rejects.toMatchObject({name:'AbortError'});
  expect(run).not.toHaveBeenCalled();
  end(new Response());
  await base;
});

function assemble(mesh:Mesh){
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  if(!(mesh.material instanceof MeshStandardMaterial))throw new Error(mesh.name);
  mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

it.each(['daiyu','baochai','qingwen','zijuan','xiaohong','zhuier'])(
  'lets $0 lower her eyes and gather her sleeve without changing the bind mesh',async id=>{
    const model=await readModel(id+'-low'),view=viewResources();
    view.prepare(model);
    const finish=finishActor(model,id),rig=rigOf(model,id,false);
    const part=(name:string)=>model.getObjectByName(id+'_'+name) as Mesh;
    const face=assemble(part('face')),lash=assemble(part('lashes'));
    const sleeve=part('left_continuousSleeve'),silk=assemble(sleeve);
    const original=bytesOf(sleeve.geometry.attributes.position.array);
    const snapshot=Buffer.from(original);
    try{
      expect(face.vertexShader).toContain('lidTravel*lidOpening');
      expect(face.fragmentShader).toContain('samplerSmile');
      expect(lash.uniforms.lidOpening).toBe(face.uniforms.lidOpening);
      expect(silk.vertexShader).toContain('silkLeft:silkRight');
      expect(silk.vertexShader.indexOf('silkLeft:silkRight')).toBeLessThan(silk.vertexShader.indexOf('#include <skinning_vertex>'));
      finish.update(0,false);
      const open=face.uniforms.lidOpening.value,still=silk.uniforms.silkLeft.value.clone();
      const other=silk.uniforms.silkRight.value.clone();
      rig.rightEye.rotation.x=.245;
      rig.leftForearm.rotation.x=-1.23;
      morph(rig.face,'smile',.368);
      finish.update(.6,false);
      expect(face.uniforms.samplerSmile.value).toBe(.368);
      expect(face.uniforms.lidOpening.value).toBeLessThan(open);
      expect(silk.uniforms.silkLeft.value.distanceTo(still)).toBeGreaterThan(.5);
      expect(silk.uniforms.silkRight.value).toEqual(other);
      morph(rig.face,'blink',1);
      finish.update(.73,false);
      expect(face.uniforms.lidOpening.value).toBeCloseTo(0,8);
      expect(original.equals(snapshot)).toBe(true);
    }finally{finish.dispose();view.dispose()}
  });
