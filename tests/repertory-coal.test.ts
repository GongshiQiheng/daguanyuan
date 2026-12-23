import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,it,expect,vi} from 'vitest';
import {coalBrazier,manuscriptFurniture} from '../src/repertory/coalBrazier';
import {brazierPoint,coalAt} from '../src/repertory/coalFire';
import {remnantHeat,singedPaper} from '../src/repertory/coalPaper';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {burning,rescueAt} from '../src/repertory/manuscript';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {readActor,palm} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const scene=book.scenes.find(s=>s.id==='cheng120.097.revisit')!;
const cuts=scene.beats.map(b=>stagePlan(scene,b,available,false)!);
const [opening,cloth,pages,rescue]=cuts;
const v=()=>new T.Vector3();

// Animate the actual sleeve vertices from the streamed GLB. The wrist
// anchor alone cannot tell us whether the draping cuff enters the coals.
function sleeve(doc:Document,root:T.Group,name:string){
  const node=doc.getRoot().listNodes().find(n=>n.getName()===name)!;
  const skin=node.getSkin()!,bind=skin.getInverseBindMatrices()!,part=node.getMesh()!.listPrimitives()[0];
  const bones=skin.listJoints().map((joint,i)=>({
    node:root.getObjectByName(joint.getName())!,inverse:new T.Matrix4().fromArray(bind.getElement(i,[])),
  }));
  const base=part.getAttribute('POSITION')!,joints=part.getAttribute('JOINTS_0')!,weight=part.getAttribute('WEIGHTS_0')!;
  const points=Array.from({length:base.getCount()},(_,i)=>({
    p:v().fromArray(base.getElement(i,[])),indices:joints.getElement(i,[]),weights:weight.getElement(i,[]),
  }));
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(points.length*3),3);
  g.setAttribute('position',pos);g.setIndex(Array.from(part.getIndices()!.getArray()!));
  const temp=v(),out=v();
  return ()=>{
    const matrices=bones.map(b=>b.node.matrixWorld.clone().multiply(b.inverse));
    points.forEach(({p,indices,weights},i)=>{
      out.set(0,0,0);
      weights.forEach((w,k)=>{if(w)out.addScaledVector(temp.copy(p).applyMatrix4(matrices[indices[k]]),w)});
      pos.setXYZ(i,out.x,out.y,out.z);
    });
    g.computeBoundingBox();
    return g;
  };
}

describe('chapter 97, coals beneath the handkerchief and the manuscript',()=>{
  it('keeps the embers between cuts and flares only after each object lands',()=>{
    expect(cuts.map(c=>c.beat.id)).toEqual(['old-cloth','burn-cloth','burn-pages','remains']);
    for(const [i,cut] of cuts.slice(1).entries()){
      const a=coalAt(cuts[i],1),b=coalAt(cut,0);
      for(const k of ['s','height','light','heat','ash','withdraw'] as const)expect(a[k]).toBeCloseTo(b[k],9);
    }
    for(const cut of [cloth,pages]){
      expect(burning(cut,.55).fall).toBeLessThan(1);
      expect(coalAt(cut,.55).height).toEqual(coalAt(cut,0).height);
      expect(coalAt(cut,.66).height).toBeGreaterThan(.75);
    }
    expect(coalAt(pages,.66).height).toBeGreaterThan(coalAt(cloth,.66).height);
    expect(coalAt(rescue,.25).height).toEqual(0);
    expect(coalAt(rescue,1).ash).toEqual(1);
    expect(coalAt(rescue,1).light).toBeLessThan(coalAt(opening,0).light);
  });

  it('recreates the same twisting flames and ash after a seek, using three draws and one light',()=>{
    const fire=coalBrazier(),table=manuscriptFurniture();
    expect(fire.root.children).toHaveLength(4);
    const parts=[fire.bowl,fire.bed,fire.flames];
    expect(parts.reduce((n,p)=>n+(p.geometry.index??p.geometry.attributes.position).count/3,0)).toBeLessThan(12000);
    expect(fire.flames.material).toMatchObject({blending:T.NormalBlending,depthWrite:false,forceSinglePass:true});
    const {position,color}=fire.flames.geometry.attributes;
    const snapshot=()=>[position.array.slice(),color.array.slice(),fire.bed.geometry.attributes.color.array.slice()];
    fire.update(coalAt(opening,.5));
    const cold=snapshot();
    expect(fire.flames.visible).toBe(false);
    expect(Math.max(...cold[2])).toBeGreaterThan(1);
    fire.update(coalAt(pages,.671));
    const hot=snapshot();
    expect(fire.flames.visible).toBe(true);
    expect(Math.max(...hot[0])).toBeGreaterThan(.21);
    expect(color.itemSize).toBe(4);
    fire.update(coalAt(pages,.69));
    expect(position.array).not.toEqual(hot[0]);
    fire.update(coalAt(opening,.5));expect(snapshot()).toEqual(cold);
    fire.update(coalAt(pages,.671));expect(snapshot()).toEqual(hot);
    const released=[...parts,table.chest,table.hinge,table.rest,table.low].flatMap(m=>[
      vi.spyOn(m.geometry,'dispose'),vi.spyOn(m.material,'dispose'),
    ]);
    released.push(vi.spyOn(fire.glow,'dispose'));
    table.dispose();fire.dispose();
    for(const dispose of released)expect(dispose).toHaveBeenCalledOnce();
  });

  it('scorches the same paper surface and leaves a dim, mottled fragment',()=>{
    const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0];
    const paper=singedPaper(),scrap=remnantHeat();
    paper.surface.onBeforeCompile(shader,{} as T.WebGLRenderer);
    expect(shader.vertexShader).toContain('vSheet=position.xz');
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance+=live');
    for(const t of [1,0,.464,0]){paper.update(true,t);expect(shader.uniforms.coalTime.value).toBe(t)}
    const alpha=new Uint8Array(scrap.image.data.buffer).filter((_,i)=>i%4===3);
    expect(Math.max(...alpha)-Math.min(...alpha)).toBeGreaterThan(180);
    scrap.dispose();paper.surface.dispose();
  });

  it('keeps both of Xueyan’s sleeves clear and still lets her take the surviving paper',async()=>{
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const doc=await io.read('public/models/characters-stream/xueyan-low.glb');
    const {root,rig}=readActor('xueyan'),actor=rescue.visible.find(a=>a.id==='xueyan')!;
    const cuffs=['left','right'].map(side=>sleeve(doc,root,'xueyan_'+side+'_continuousSleeve'));
    const fire=coalBrazier(),fromWorld=new T.Matrix4().makeTranslation(...brazierPoint).invert();
    fire.update(coalAt(rescue,0));
    const flames=new MeshBVH(fire.flames.geometry),bed=new MeshBVH(fire.bed.geometry),rim=new MeshBVH(fire.bowl.geometry);
    for(let i=0;i<=60;i++){
      const t=i/100;
      poseActor(rig,root,rescue,actor,t,false,actorPhase(actor.id),null,null);
      root.updateMatrixWorld(true);
      fire.update(coalAt(rescue,t));
      if(fire.flames.visible)flames.refit();
      for(const cuff of cuffs){
        const mesh=cuff();
        for(const object of fire.flames.visible?[bed,rim,flames]:[bed,rim]){
          expect(object.intersectsGeometry(mesh,fromWorld),'sleeve at '+t).toBe(false);
        }
      }
      const r=rescueAt(t);
      if(r.grasp===1)expect(palm(rig,'left').distanceTo(v().fromArray(r.point))).toBeLessThan(.001);
    }
    fire.dispose();
  });
});
