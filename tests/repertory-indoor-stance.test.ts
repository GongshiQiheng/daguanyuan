import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {floorPose,prepareFolds} from '../src/repertory/floorPose';
import {fallingSilk} from '../src/repertory/fallingSilk';
import {footfalls,prepareFootwork} from '../src/repertory/footwork';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {readActor} from './performerFixture';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const all=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
function plan(beat:string){
  const scene=data.scenes.find(s=>s.id.endsWith(beat==='laugh'?'040.granny-banquet':'074.search-chest'))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,all,false)!;
}

async function performer(score:Performance,id:string,detail=false){
  const {root,rig}=readActor(id,id,detail),actor=score.visible.find(a=>a.id===id)!;
  const doc=await io.read('public/models/characters-stream/'+id+(detail?'':'-low')+'.glb');
  function restore(part:string){
    const name=id+'_'+part,old=root.getObjectByName(name)!;
    const mesh=doc.getRoot().listNodes().find(n=>n.getName()===name)!.getMesh()!;
    const prim=mesh.listPrimitives()[0],geometry=new BufferGeometry();
    geometry.setIndex(Array.from(prim.getIndices()!.getArray()!));
    geometry.setAttribute('position',new Float32BufferAttribute(prim.getAttribute('POSITION')!.getArray()!,3));
    if(part.endsWith('Hand')){
      const grasp=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
      const delta=new Float32BufferAttribute(prim.listTargets()[grasp].getAttribute('POSITION')!.getArray()!,3);
      delta.name='grasp';geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[delta];
    }
    const result=new Mesh(geometry);
    result.name=name;result.position.copy(old.position);result.quaternion.copy(old.quaternion);result.scale.copy(old.scale);
    old.parent!.add(result);old.removeFromParent();
    if(part.endsWith('Hand'))rig[part]=result;
    return result;
  }
  const shoes=[restore('leftLeg_Woven_silk'),restore('rightLeg_Woven_silk')];
  const heels=[rig.leftLeg,rig.rightLeg].map(leg=>new Vector3(0,-leg.position.y,.062));
  const robe=id==='daiyu'||id==='wangxifeng'?['body_Woven_silk','ming_11_front','ming_11_front1'].map(restore)
    :[restore('skirt_Woven_silk')];
  const source=robe.map(m=>m.geometry);
  const hands=id==='qingwen'?[restore('leftHand'),restore('rightHand')]:[];
  const coat=id==='qingwen'?restore('body_Woven_silk'):undefined;
  const folds=prepareFolds(root,id,floorPose(score,id)!);
  const detach=prepareFootwork(rig,score,actor);
  function pose(t:number,still=false){
    folds.update(score.beat.id,t);
    poseActor(rig,root,score,actor,t,still,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
    return heels.map((heel,i)=>heel.clone().applyMatrix4(shoes[i].matrixWorld));
  }
  function release(){detach?.();folds.dispose()}
  return {root,rig,shoes,robe,source,hands,coat,pose,release};
}

function bottom(mesh:Mesh){
  const v=new Vector3();
  let y=Infinity;
  for(let k=0;k<mesh.geometry.attributes.position.count;k++)
    y=Math.min(y,mesh.getVertexPosition(k,v).applyMatrix4(mesh.matrixWorld).y);
  return y;
}

describe('banquet and chest stances on the delivered meshes',()=>{
  it.each([
    ['laugh','baoyu'],['laugh','daiyu'],['laugh','xiangyun'],['laugh','jiamu'],
    ['open','xiren'],['open','wangxifeng'],['empty','qingwen'],
  ])('plants a shoe without sinking the hem in %s, %s',async(beat,id)=>{
    const p=plan(beat);
    for(const detail of ['baoyu','daiyu','wangxifeng'].includes(id)?[false,true]:[false]){
      const {root,rig,robe,shoes,source,pose,release}=await performer(p,id,detail);
      const moving=['baoyu','xiren','qingwen'].includes(id);
      let prev=pose(0),slide=0,low=1,high=0,hem=1;
      for(let j=0;j<=240;j++){
        const t=j/240,now=pose(t),soles=shoes.map(bottom);
        slide=Math.max(slide,Math.min(...now.map((v,i)=>v.distanceTo(prev[i]))));
        low=Math.min(low,...soles);high=Math.max(high,Math.min(...soles));
        prev=now;
        if(j%6===0)hem=Math.min(hem,...robe.map(bottom));
        if(j===132&&id==='daiyu')expect(rig.body.rotation.x).toBeGreaterThan(.20);
        if(j===192&&id==='baoyu')expect(root.position.y).toBeCloseTo(-.18);
      }
      if(moving)expect(footfalls(p,id)!.length).toBeGreaterThan(1);
      if(id==='xiren')expect(footfalls(p,id)!.length).toBeLessThanOrEqual(8);
      expect(slide).toBeLessThan(.001);
      expect(low).toBeGreaterThan(.0005);
      expect(high).toBeLessThan(.003);
      expect(hem).toBeGreaterThan(.025);
      const snapshot=()=>[...shoes,...robe,rig.head].flatMap(m=>[...m.matrixWorld.elements,
        ...((m as Mesh).morphTargetInfluences??[])]);
      pose(.415,true);
      const still=snapshot();
      pose(.92);pose(.074);pose(.415,true);
      expect(snapshot()).toEqual(still);
      let disposed=0;
      robe.forEach((m,i)=>{
        expect(m.geometry).not.toBe(source[i]);
        expect(source[i].morphAttributes.position).toBeUndefined();
        m.geometry.addEventListener('dispose',()=>disposed++);
      });
      release();
      expect(disposed).toBe(robe.length);
    }
  });

  it('keeps the fingers on the wooden base as it lifts, with the coat and skirt outside the case',async()=>{
    const p=plan('empty'),{hands,coat,robe,pose,release}=await performer(p,'qingwen');
    const set=await readSet(p.set),caseRoot=set.root.getObjectByName('lockbox')!,silk=fallingSilk();
    const timber:Mesh[]=[];
    caseRoot.traverse(o=>{if(o instanceof Mesh&&o.name==='cedar')timber.push(o)});
    expect(timber).toHaveLength(1);
    const wood=timber[0],tree=new MeshBVH(wood.geometry),local=new Matrix4(),v=new Vector3();
    const skirt=robe[0],fabric=new BufferGeometry().setIndex(skirt.geometry.index);
    const cloth=skirt.geometry.getAttribute('position').clone();
    fabric.setAttribute('position',cloth);
    for(let j=0;j<=145;j++){
      const t=j/200;
      pose(t);set.pose(p,t);set.root.updateMatrixWorld(true);
      silk.update(t);silk.geometry.computeBoundingBox();
      const nearest=silk.geometry.boundingBox!.min.z;
      const inverse=wood.matrixWorld.clone().invert();
      for(const hand of hands){
        expect(bottom(hand)).toBeGreaterThan(.01);
        // The plinth's lower and rear faces are y=.012 and z=.417.
        // Measure the fingertips in that frame through the whole rotation.
        let gap=Infinity,ahead=-Infinity;
        for(let i=0;i<hand.geometry.attributes.position.count;i++){
          hand.getVertexPosition(i,v).applyMatrix4(hand.matrixWorld);
          ahead=Math.max(ahead,v.z);
          v.applyMatrix4(inverse);
          gap=Math.min(gap,Math.max(Math.abs(v.x)-.5455,.417-v.z,.012-v.y,v.y-.228));
        }
        expect(nearest-ahead).toBeGreaterThan(.08);
        if(t<.055||t>.495)continue;
        expect(gap).toBeGreaterThan(-.005);
        expect(gap).toBeLessThan(.005);
      }
      if(j%4)continue;
      for(let i=0;i<cloth.count;i++){
        skirt.getVertexPosition(i,v);cloth.setXYZ(i,v.x,v.y,v.z);
      }
      fabric.computeBoundingBox();
      expect(tree.intersectsGeometry(fabric,local.multiplyMatrices(inverse,skirt.matrixWorld))).toBe(false);
      expect(tree.intersectsGeometry(coat!.geometry,local.multiplyMatrices(inverse,coat!.matrixWorld))).toBe(false);
    }
    fabric.dispose();silk.dispose();set.dispose();release();
  });
});
