import {readFileSync,readdirSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import {Matrix4,SkinnedMesh,type Object3D} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {WebGLObjects} from 'three/src/renderers/webgl/WebGLObjects.js';
import {GLTFLoader} from 'three-stdlib';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';

const folder='public/models/characters-stream/';

// Parse the delivered scene hierarchy, skin and binary inverse bind matrices.
// The vertex buffers and materials are immaterial to Three's bone update pass.
async function rig(file:string) {
  const bytes=readFileSync(folder+file);
  const end=20+bytes.readUInt32LE(12);
  const {asset,scene,scenes,nodes,meshes,skins,buffers,bufferViews,accessors}=JSON.parse(bytes.subarray(20,end).toString());
  for(const node of nodes)if(node.skin===undefined)delete node.mesh;
  const loader=new GLTFLoader();
  loader.register(parser=>{
    parser.loadBuffer=async()=>bytes.buffer.slice(bytes.byteOffset+end+8,bytes.byteOffset+bytes.byteLength);
    return {name:'RigTest',loadMesh:async()=>new SkinnedMesh()};
  });
  const json=JSON.stringify({asset,scene,scenes,nodes,meshes,skins,buffers,bufferViews,accessors});
  return (await loader.parseAsync(json,'')).scene;
}
function sleeves(model:Object3D) {
  const found:SkinnedMesh[]=[];
  model.traverse(o=>{if(o instanceof SkinnedMesh)found.push(o)});
  return found;
}
function update(models:Object3D[]) {
  const info={render:{frame:0}};
  const store=new WebGLObjects({} as WebGLRenderingContext,{get:(o:SkinnedMesh)=>o.geometry,update(){}},{},info);
  const meshes=models.flatMap(sleeves);
  const skins=new Set(meshes.map(o=>o.skeleton));
  const textures=[...skins].map(skin=>skin.computeBoneTexture().boneTexture!);
  const before=textures.map(texture=>texture.version);
  const disposed=vi.fn();
  for(const texture of textures)texture.addEventListener('dispose',disposed);
  for(const model of models){
    const {bones}=sleeves(model)[0].skeleton;
    bones.forEach((bone,i)=>bone.rotation.x+=.2*i);
    model.updateMatrixWorld(true);
  }
  // Both colour and shadow passes visit both sleeves, but each skeleton
  // should be updated only once per frame.
  for(info.render.frame=1;info.render.frame<=3;info.render.frame++){
    for(const mesh of meshes){store.update(mesh);store.update(mesh)}
  }
  const writes=textures.reduce((sum,texture,i)=>sum+texture.version-before[i],0);
  const transforms=meshes.map(o=>o.skeleton.boneMatrices.slice());
  const bytes=textures.reduce((sum,t)=>sum+t.image.data.byteLength,0);
  models.forEach(disposeActorRig);
  expect(disposed).toHaveBeenCalledTimes(skins.size);
  return {writes,transforms,bytes};
}

it('updates one bone texture per actor per frame with unchanged sleeve transforms in the poetry club',async()=>{
  const original=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
  const scene=original.scenes.find((s:{id:string})=>s.id==='original80.037.poetry-club');
  const ids:string[]=scene.beats.find((b:{id:string})=>b.id==='gather').actors.map((a:{id:string})=>a.id);
  const models=await Promise.all(ids.map(id=>rig(id+'-low.glb')));
  expect(models).toHaveLength(7);
  const baseline=update(models.map(clone));
  const shared=update(models.map(cloneActorRig));
  expect([baseline.writes,shared.writes]).toEqual([42,21]);
  expect([baseline.bytes,shared.bytes]).toEqual([14336,7168]);
  expect(shared.transforms).toEqual(baseline.transforms);
});

it('only shares within one instance across all delivered rigs, including high and period outfits',async()=>{
  for(const file of readdirSync(folder).filter(f=>f.endsWith('.glb'))){
    const source=await rig(file);
    const first=cloneActorRig(source),second=cloneActorRig(source);
    const [a,b]=sleeves(first);
    expect(a.skeleton,file).toBe(b.skeleton);
    for(const other of [second,source]){
      const otherSkin=sleeves(other)[0].skeleton;
      expect(otherSkin,file).not.toBe(a.skeleton);
      expect(otherSkin.bones.some(bone=>a.skeleton.bones.includes(bone)),file).toBe(false);
    }
    const held=sleeves(second)[0].skeleton.computeBoneTexture();
    disposeActorRig(first);
    expect(held.boneTexture,file).not.toBeNull();
    disposeActorRig(second);
    expect(held.boneTexture,file).toBeNull();
  }
});

it('keeps independent skins and different bind matrices separate even on the same source bones',async()=>{
  const model=await rig('daiyu-low.glb');
  const [a,b]=sleeves(model);
  for(const [skeleton,matrix] of [
    [a.skeleton.clone(),new Matrix4()],
    [a.skeleton,new Matrix4().makeTranslation(0,.3,0)],
  ] as const){
    b.bind(skeleton,matrix);
    const [left,right]=sleeves(cloneActorRig(model));
    expect(left.skeleton).not.toBe(right.skeleton);
  }
});
