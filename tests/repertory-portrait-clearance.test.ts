import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,Matrix4,Mesh,Ray,Raycaster,Triangle,Vector3} from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import {beforeAll,describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {stillPhase} from '../src/repertory/stagePhase';
import {readSet} from './setFixture';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const sets=new Map<string,Triangle[]>();
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
beforeAll(async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  io.registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
});

// Use the actual two-sided geometry, including the edge and back of
// both doors. A single ray to the head pivot misses a covered cheek.
async function scenery(id:string){
  if(!sets.has(id)){
    const document=await io.read('public/models/playhouses/'+id+'.glb');
    const faces:Triangle[]=[];
    for(const node of document.getRoot().listNodes()){
      if(!node.getName().startsWith('set-'))continue;
      const transform=new Matrix4().fromArray(node.getWorldMatrix());
      for(const mesh of node.getMesh()?.listPrimitives()??[]){
        const xyz=mesh.getAttribute('POSITION')!.getArray()!;
        const points=Array.from({length:xyz.length/3},(_,i)=>new Vector3().fromArray(xyz,i*3).applyMatrix4(transform));
        const indices=mesh.getIndices()!.getArray()!;
        for(let i=0;i<indices.length;i+=3){
          faces.push(new Triangle(points[indices[i]],points[indices[i+1]],points[indices[i+2]]));
        }
      }
    }
    expect(faces.length).toBeGreaterThan(0);
    sets.set(id,faces);
  }
  return sets.get(id)!;
}

describe('portrait sight lines against delivered stage geometry',()=>{
  it('clears the rising chest lid and flying clothes as Qingwen empties the chest',async()=>{
    const scene=data.scenes.find(s=>s.id==='original80.074.search-chest')!;
    const p=stagePlan(scene,scene.beats.find(b=>b.id==='empty')!,available,false)!;
    const actor=p.visible[0];
    expect(actor.id).toBe('qingwen');
    const {root,rig}=readActor(actor.id,costume(scene,p.beat.id,actor.id));
    const stage=await readSet(p.set),ray=new Raycaster();
    // Only the closest hit can occlude the target. Index the real triangles
    // in mesh space once. Raycasting still follows every moving prop.
    ray.firstHitOnly=true;
    const versions=new Map<Mesh,number>();
    try{
      for(let i=0;i<=120;i++){
        const t=i/120,meshes:Mesh[]=[];
        stage.pose(p,t);
        stage.root.updateMatrixWorld(true);
        stage.root.traverseVisible(o=>{
          if(!(o instanceof Mesh))return;
          const {geometry}=o;
          const version=geometry.attributes.position.version;
          if(!versions.has(o)){
            geometry.boundsTree=new MeshBVH(geometry);
            o.raycast=acceleratedRaycast;
          }else if(versions.get(o)!==version)geometry.boundsTree.refit();
          versions.set(o,version);
          meshes.push(o);
        });
        poseActor(rig,root,p,actor,t,false,actorPhase(actor.id),null,null);
        const head=rig.head.localToWorld(new Vector3(0,.057,.01));
        const camera=new Vector3(...viewAt(p,t,1.78,'portrait',head).eye);
        const normal=rig.head.getWorldDirection(new Vector3());
        const eyes=[rig.leftEye,rig.rightEye].map(o=>o.getWorldPosition(new Vector3()).addScaledVector(normal,.015));
        const profile=[[0,.064,.134],[0,.033,.111],[.052,.084,.083],[-.052,.084,.083],
          [.068,.126,.061],[-.068,.126,.061],[0,.174,.09]].map(point=>rig.head.localToWorld(new Vector3().fromArray(point)));
        expect(meshes.length).toBeGreaterThan(0);
        for(const target of [...eyes,...profile]){
          ray.set(camera,target.clone().sub(camera).normalize());
          ray.far=camera.distanceTo(target)-.0005;
          const hit=ray.intersectObjects(meshes,false)[0];
          if(hit)throw Error('Occluded by '+hit.object.name+' at '+t);
        }
      }
    }finally{stage.dispose()}
  });

  it.each([
    ['001.revisit','moment',.32],['001.revisit','no-news',.24],
    ['003.revisit','laughter',.68],
    ['006.into-town','dust',.72],['006.into-town','corner',.78],
    ['030.revisit','trace',.83],['030.revisit','palm',.83],['030.revisit','rain',.82],
    ['066.revisit','salute',.58],
  ] as const)('keeps the eyes and profile visible for %s / %s',async(code,beat,minFacing)=>{
    const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
    const p=stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,false)!;
    const actor=p.visible[0],id=actor.id;
    const {root,rig}=readActor(id,costume(scene,beat,id));
    const samples=Array.from({length:62},(_,i)=>{
      const still=i===61,t=still?stillPhase(p):i/60;
      poseActor(rig,root,p,actor,t,still,actorPhase(id),null,null);
      const head=rig.head.localToWorld(new Vector3(0,.057,.01));
      const normal=rig.head.getWorldDirection(new Vector3());
      const eyes=[rig.leftEye,rig.rightEye].map(o=>o.getWorldPosition(new Vector3()).addScaledVector(normal,.015));
      const profile=[[0,.064,.134],[0,.033,.111],[.052,.084,.083],[-.052,.084,.083],
        [.068,.126,.061],[-.068,.126,.061],[0,.174,.09]].map(point=>rig.head.localToWorld(new Vector3().fromArray(point)));
      const camera=new Vector3(...viewAt(p,t,1.78,'portrait',head).eye);
      return {t,head,normal,camera,targets:[...eyes,...profile],hands:[palm(rig,'left'),palm(rig,'right')]};
    });
    // Cull only geometry outside the entire swept volume. Include the
    // final centimetres of the ray where faces can touch the door.
    const volume=new Box3().setFromPoints(samples.flatMap(s=>[s.camera,...s.targets]));
    const box=new Box3();
    const geometry=(await scenery(p.set)).filter(f=>volume.intersectsBox(box.setFromPoints([f.a,f.b,f.c])));
    const ray=new Ray(),hit=new Vector3();
    let worstFacing=1,handClearance=Infinity;
    for(const {camera,head,normal,targets,hands,t} of samples){
      worstFacing=Math.min(worstFacing,normal.dot(camera.clone().sub(head).normalize()));
      expect(camera.y).toBeGreaterThan(.07);
      for(const target of targets){
        ray.set(camera,target.clone().sub(camera).normalize());
        const length=camera.distanceTo(target);
        for(const f of geometry){
          if(ray.intersectTriangle(f.a,f.b,f.c,false,hit)&&hit.distanceTo(camera)<length-.0005)
            throw Error('Occluded face at '+p.id+' / '+t);
        }
        for(const hand of hands)if(camera.distanceTo(hand)<length){
          handClearance=Math.min(handClearance,ray.distanceToPoint(hand));
        }
      }
    }
    expect(worstFacing).toBeGreaterThan(minFacing);
    expect(handClearance).toBeGreaterThan(.055);
  });
});
