import {readdirSync} from 'node:fs';
import {Mesh,MeshStandardMaterial,ShaderLib,type WebGLRenderer} from 'three';
import {readModel,surface} from './siteActorFixture';
import {expect,it,vi} from 'vitest';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {finishActor} from '../src/repertory/actorFinish';
import {morph,rigOf} from '../src/repertory/rig';
import {viewResources} from '../src/repertory/viewResources';
import {freeHands} from '../src/repertory/actorHands';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {resetStudyHands} from '../src/repertory/visitBambooHands';
import {applyHandPose} from '../src/scene/characterHands';

function shaderFor(mesh:Mesh){
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  if(!(mesh.material instanceof MeshStandardMaterial))throw Error(mesh.name);
  mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

const wardrobe=readdirSync('public/models/characters-stream')
  .filter(name=>name.endsWith('.glb')).map(name=>name.slice(0,-4));
const embroidered=new Set([
  'baoyu','baochai','daiyu','wangxifeng','qingwen','xiaohong','zhuier','tanchun','xiangyun','xiren',
  'zijuan','pinger','liwan','yingchun','xichun','jiamu','yuanyang','baoqin','xiangling','wangfuren',
]);

it.each(wardrobe)('fits a private copy of the shipped %s rig and retires its resources',async key=>{
  const id=key.split('-')[0],outfit=key.replace(/-low$/,'');
  const source=await readModel(key),model=cloneActorRig(source);
  const face=source.getObjectByName(id+'_face') as Mesh;
  const neutral=face.geometry.attributes.position.array.slice();
  const original=face.geometry.morphAttributes.position!.length;
  const handles=viewResources();
  handles.prepare(model);
  const finish=finishActor(model,id,outfit),rig=rigOf(model,id);
  const get=(part:string)=>model.getObjectByName(id+'_'+part) as Mesh;
  expect(model.children.length).toBe(source.children.length);
  const copy=get('face');
  expect(copy.geometry.morphAttributes.position).toHaveLength(original+1);
  expect(copy.morphTargetDictionary?.round).toBe(original);
  expect(get('brows').morphTargetDictionary?.question).toBeDefined();
  const generated=copy.geometry.morphAttributes.position![original].array;
  expect(generated.every(Number.isFinite)).toBe(true);
  expect(generated.some(value=>Math.abs(value)>.0002)).toBe(true);
  const faceShader=shaderFor(copy),eyeShader=shaderFor(get('rightEye'));
  expect(faceShader.fragmentShader).toContain('samplerFeeling');
  expect(eyeShader.fragmentShader).toContain('samplerPupil');
  morph(rig.face,'blink',.42);morph(rig.face,'sorrow',.29);
  rig.rightEye.rotation.y=.13;
  finish.update(.42,false,.71);
  expect(faceShader.uniforms.samplerFeeling.value.toArray()).toEqual([.29,0,.42,.71]);
  expect(faceShader.uniforms.samplerJaw.value).toBe(0);
  morph(rig.face,'speak',.117);finish.update(.43,false);
  expect(faceShader.uniforms.samplerJaw.value).toBe(.117);
  expect(eyeShader.uniforms.samplerPupil.value.x).toBeCloseTo(.13*.59);
  for(const side of ['left','right']){
    const hand=get(side+'Hand'),unpainted=source.getObjectByName(hand.name) as Mesh;
    expect(hand.geometry.attributes.color).not.toBe(unpainted.geometry.attributes.color);
    expect(hand.geometry.attributes.position).toBe(unpainted.geometry.attributes.position);
    expect(hand.geometry.morphAttributes.normal![0].array.every(Number.isFinite)).toBe(true);
  }
  const old=get('left_continuousSleeve');
  const coat=get('body_Woven_silk');
  const trimmed=outfit===id&&embroidered.has(id);
  if(trimmed){
    expect(old.geometry.attributes.samplerBand.array.every(Number.isFinite)).toBe(true);
    expect(shaderFor(old).uniforms.samplerThread).toBeDefined();
  }else expect(old.geometry.attributes.samplerBand).toBeUndefined();
  const panel=shaderFor(coat);
  const texture=panel.uniforms.samplerPlum?.value;
  const release=texture&&vi.spyOn(texture,'dispose');
  expect(!!texture).toBe(id===outfit&&['baoyu','daiyu','baochai','wangxifeng','qingwen'].includes(id));
  if(texture){
    expect(shaderFor(old).uniforms.samplerPlum.value).toBe(texture);
    expect(coat.geometry.attributes.samplerSprig.array.every(Number.isFinite)).toBe(true);
    expect((source.getObjectByName(coat.name) as Mesh).geometry.attributes.samplerSprig).toBeUndefined();
  }
  finish.dispose();handles.dispose();disposeActorRig(model);
  if(release)expect(release).toHaveBeenCalledTimes(1);
  expect(face.geometry.morphAttributes.position).toHaveLength(original);
  expect(face.morphTargetDictionary?.round).toBeUndefined();
  expect(face.geometry.attributes.position.array.every((value,i)=>value===neutral[i])).toBe(true);
});

const gestures=['daiyu','baochai','baoyu','wangxifeng','tanchun','xiangyun','xiren','qingwen','pinger','xiaohong',
  'zijuan','xueyan','liwan','yingchun','yuanyang','yinger','jiamu','wangfuren'];
it.each([...gestures.map(id=>id+'-low'),'daiyu','baochai','baoyu','wangxifeng'])(
  'keeps both palms and the opposite sleeve clear through a gesture on %s',async key=>{
    const id=key.split('-')[0],model=await readModel(key),rig=rigOf(model,id);
    fitPairCostume(model,id);
    const get=(part:string)=>surface(model.getObjectByName(id+'_'+part) as Mesh);
    const left=get('leftHand'),right=get('rightHand');
    const l=get('left_continuousSleeve'),r=get('right_continuousSleeve');
    const garment=['body_Woven_silk','skirt_Woven_silk','ming_11_front1','ming_11_front','ming_1_front','ming_material']
      .filter(part=>model.getObjectByName(id+'_'+part)).map(get);
    const errors:string[]=[];
    for(let i=-6;i<=8;i++){
      resetStudyHands(rig);
      for(const limb of ['leftArm','rightArm','leftForearm','rightForearm','leftHand','rightHand'])rig[limb].rotation.set(0,0,0);
      applyHandPose(rig,'wait',0,false,0,true);
      expect(freeHands(rig,id,Math.max(0,i)/8,0,Math.min(1,1+i/7))).toBe(true);
      for(const limb of ['leftArm','rightArm','leftForearm','rightForearm']){
        rig['cloth_'+limb].quaternion.copy(rig[limb].quaternion);
      }
      model.updateMatrixWorld(true);
      if(i===-6)garment.forEach(part=>part.pose());
      if(i<=0){left.pose();l.pose()}
      right.pose();r.pose();
      if(left.touches(right.g))errors.push('palms '+i);
      if(l.touches(r.g))errors.push('sleeves '+i);
      if(left.touches(r.g))errors.push('left palm in right sleeve '+i);
      if(right.touches(l.g))errors.push('right palm in left sleeve '+i);
      if(garment.some(part=>part.touches(left.g)||part.touches(right.g)))errors.push('jacket or hem '+i);
    }
    expect(errors).toEqual([]);
  });
