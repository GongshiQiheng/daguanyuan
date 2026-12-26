import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,Matrix4,type Object3D} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {expect,it} from 'vitest';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {readActor} from './performerFixture';
import {duets,rehearsalSet} from './variantFixture';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
type Part={object:Object3D;geometry:BufferGeometry};
const file=(look:string,high:boolean)=>'public/models/characters-stream/'+look+(high?'':'-low')+'.glb';

// Restoring wrist angles on the real skeleton is not enough to test the
// tracing finger. Evaluate the authored grasp morph on the delivered hand
// triangles, and index the robe, collar and face in their own joint frames.
async function costumeParts(id:string,look:string,high:boolean){
  const {root,rig}=readActor(id,look,high);
  const doc=await io.read(file(look,high));
  const panels:Part[]=[],hands:Part[]=[],update:(()=>void)[]=[];
  for(const node of doc.getRoot().listNodes()){
    const mesh=node.getMesh(),name=node.getName();
    if(!mesh||!/(Hand|_face|body_Woven_silk|body_Polished_jade_and_enamel|body_Brushed_gold_thread|skirt_Woven_silk|ming_11_front1)$/.test(name))continue;
    const object=root.getObjectByName(name)!;
    const g=new BufferGeometry(),p=mesh.listPrimitives()[0];
    const initial=p.getAttribute('POSITION')!.getArray()!;
    const vertices=initial.slice();
    g.setAttribute('position',new BufferAttribute(vertices,3));
    g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
    g.boundsTree=new MeshBVH(g);
    const part={object,geometry:g};
    if(!name.endsWith('Hand')){panels.push(part);continue;}
    hands.push(part);
    const idx=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
    const curl=p.listTargets()[idx].getAttribute('POSITION')!.getArray()!;
    const grip=[0];
    Object.assign(object,{morphTargetDictionary:{grasp:0},morphTargetInfluences:grip});
    let previous=-1;
    update.push(()=>{
      if(grip[0]===previous)return;
      previous=grip[0];
      for(let i=0;i<vertices.length;i++)vertices[i]=initial[i]+previous*curl[i];
      g.computeBoundingBox();g.boundsTree!.refit();
    });
  }
  expect(hands,id).toHaveLength(2);
  expect(panels.length,id).toBeGreaterThan(2);
  return {root,rig,panels,hands,update(){
    root.updateMatrixWorld(true);
    for(const f of update)f();
  }};
}

it.each(duets)('fits the hands to the clothes and set at $id',async({shots})=>{
  const set=await rehearsalSet(shots[0]);
  const models=new Map<string,Awaited<ReturnType<typeof costumeParts>>>();
  const relative=new Matrix4();
  try{
    for(const p of shots){
      for(const a of p.visible){
        const look=costume(p.scene,p.beat.id,a.id);
        for(const high of [false,true]){
          const name=file(look,high);
          if(high&&!existsSync(name))continue;
          if(!models.has(name))models.set(name,await costumeParts(a.id,look,high));
          const {root,rig,hands,panels,update}=models.get(name)!;
          // Include the quick pass over the tabletop and the last step
          // beside the gatepost, not just the pose at the middle of a line.
          for(const t of [0,.117,.156,.175,.217,.37,.445,.55,.636,.774,.842,.868,.883,.893,.933,1]){
            const scene=set.at(p,t);
            poseActor(rig,root,p,a,t,t===.55,actorPhase(a.id),null,null);
            update();
            const clear=(hand:Part,object:Object3D,geometry:BufferGeometry)=>{
              relative.copy(object.matrixWorld).invert().multiply(hand.object.matrixWorld);
              if(geometry.boundsTree!.intersectsGeometry(hand.geometry,relative))
                throw Error([name,p.id,t,hand.object.name,'crosses',object.name].join(' '));
            };
            for(const hand of hands){
              for(const q of panels)clear(hand,q.object,q.geometry);
              for(const q of scene)clear(hand,q,q.geometry);
            }
            clear(hands[0],hands[1].object,hands[1].geometry);
            if(p.beat.id==='if-old-return'&&a.id==='baoyu'&&t===.445){
              const nearest=hands[1].geometry.boundsTree!.closestPointToGeometry(hands[0].geometry,relative);
              expect(nearest!.distance).toBeLessThan(.019);
            }
          }
        }
      }
    }
  }finally{
    set.dispose();
    for(const {hands,panels} of models.values())for(const part of [...hands,...panels])part.geometry.dispose();
  }
},10000);
