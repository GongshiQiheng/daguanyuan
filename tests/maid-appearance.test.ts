import {describe,expect,it} from 'vitest';
import {Color,DoubleSide,Mesh,MeshStandardMaterial,Ray,ShaderLib,SkinnedMesh,type WebGLRenderer} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {characters} from '../config/character-extras.json';
import {finishActor} from '../src/repertory/actorFinish';
import {finishMaidSilk} from '../src/repertory/actorMaidSilk';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {morph,rigOf} from '../src/repertory/rig';
import {viewResources} from '../src/repertory/viewResources';
import {readModel} from './siteActorFixture';

const hues={xiren:0xc67e78,zijuan:0x695483,sheyue:0x82a4b5,xiaohong:0xb35445};
type Maid=keyof typeof hues;
const names=Object.keys(hues) as Maid[];
const coat='body_Woven_silk',left='left_continuousSleeve',right='right_continuousSleeve';
function uniforms(mesh:Mesh){
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  if(!(mesh.material instanceof MeshStandardMaterial))throw Error(mesh.name);
  mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader.uniforms;
}

describe('household witnesses on the streamed rigs',()=>{
  it.each(names)('distinguishes %s while preserving thread, skinning and shared geometry',async id=>{
    const source=await readModel(id+'-low'),model=cloneActorRig(source),view=viewResources();
    const get=(name:string)=>model.getObjectByName(id+'_'+name) as Mesh;
    const raw=(name:string)=>source.getObjectByName(id+'_'+name) as Mesh;
    const shirt=raw(coat).geometry.attributes.color,saved=shirt.array.slice();
    view.prepare(model);
    const prepared=get(coat).material;
    finishMaidSilk(model,id,id+'-winter');
    expect(get(coat).geometry.attributes.color).toBe(shirt);
    const finish=finishActor(model,id);
    try{
      const old=new Color(),now=new Color(),base=new Color(characters[id].robe),trim=new Color(characters[id].trim);
      for(const name of [coat,left,right]){
        const mesh=get(name),g=mesh.geometry,original=raw(name).geometry;
        const colors=g.attributes.color;
        finishMaidSilk(model,id,id);
        expect(g.attributes.color).toBe(colors);
        expect(g.index).toBe(original.index);
        if(name!==coat){
          expect(mesh).toBeInstanceOf(SkinnedMesh);
          expect(g.attributes.skinIndex).toBe(original.attributes.skinIndex);
          expect(g.attributes.skinWeight).toBe(original.attributes.skinWeight);
        }
        let ground=0,stitches=0,invalid=0;
        for(let i=0;i<colors.count;i++){
          old.fromBufferAttribute(original.attributes.color,i);
          now.fromBufferAttribute(colors,i);
          if(![now.r,now.g,now.b].every(n=>n>=0&&n<=1))invalid++;
          if(old.getHex()===base.getHex()&&now.getHex()===hues[id])ground++;
          if(old.getHex()===trim.getHex()&&now.equals(old))stitches++;
        }
        expect(invalid).toBe(0);
        expect(ground).toBeGreaterThan(40);
        expect(stitches).toBeGreaterThan(150);
      }
      expect(get(coat).material).toBe(prepared);
      expect(get(left).geometry.attributes.color).not.toBe(get(right).geometry.attributes.color);
      expect((get(left) as SkinnedMesh).skeleton).toBe((get(right) as SkinnedMesh).skeleton);
      expect(shirt.array).toEqual(saved);
    }finally{finish.dispose();view.dispose();disposeActorRig(model)}
  });

  it.each(['xiren','sheyue'])('locates the nostrils and synchronises the lids on %s',async id=>{
    const model=cloneActorRig(await readModel(id+'-low')),view=viewResources();
    view.prepare(model);
    const finish=finishActor(model,id),rig=rigOf(model,id);
    try{
      const face=rig.face as Mesh,skin=uniforms(face),lashes=uniforms(rig.lashes as Mesh);
      const head=new MeshBVH(face.geometry.clone()),ray=new Ray();
      const depth=(x:number,y:number)=>{
        ray.origin.set(x*.001,y*.001,.25);
        ray.direction.set(0,0,-1);
        return head.raycastFirst(ray,DoubleSide)!.point.z*1000;
      };
      const {x,y,w:tip}=skin.noseProfile.value;
      for(const side of [-1,1]){
        const base=depth(side*x,y);
        expect(depth(0,tip)-base).toBeGreaterThan(10);
        expect(depth(side*x,y+3)-base).toBeGreaterThan(6);
      }
      expect(skin.lidOpening).toBe(lashes.lidOpening);
      finish.update(0,false);
      const open=skin.lidOpening.value;
      expect(open).toBeGreaterThan(.001);
      rig.rightEye.rotation.x=.13;
      finish.update(.2,false);
      expect(skin.lidOpening.value).toBeLessThan(open);
      morph(rig.face,'blink',1);
      morph(rig.face,'speak',.21);
      finish.update(.25,false);
      expect(lashes.lidOpening.value).toBe(0);
      expect(skin.samplerJaw.value).toBe(.21);
    }finally{finish.dispose();view.dispose();disposeActorRig(model)}
  });
});
