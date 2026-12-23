import {readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Node} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,Euler,Matrix4,Quaternion} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {expect,it} from 'vitest';
import {handPose} from '../src/scene/characterHands';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const path='public/models/characters-stream/';

function surface(node:Node,grasp?:number){
  const mesh=node.getMesh()!,p=mesh.listPrimitives()[0],g=new BufferGeometry();
  const points=p.getAttribute('POSITION')!.getArray()!.slice();
  g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
  g.setAttribute('position',new BufferAttribute(points,3));
  if(grasp!==undefined){
    const index=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
    const curl=p.listTargets()[index].getAttribute('POSITION')!.getArray()!;
    for(let i=0;i<points.length;i++)points[i]+=grasp*curl[i];
  }else g.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
  g.boundsTree=new MeshBVH(g);
  return g;
}

function turn(node:Node,x=0,y=0,z=0){
  const q=new Quaternion().setFromEuler(new Euler(x,y,z));
  node.setRotation([q.x,q.y,q.z,q.w]);
}

it('keeps relaxed hands clear of the tunic, pleats and mantle across a step',async()=>{
  const files=readdirSync(path).filter(f=>f.endsWith('.glb'));
  expect(files).toContain('baoyu-snow-low.glb');
  const rest=handPose('wait',0,false);
  // Mid-stride can be more restrictive than either end of the swing
  // when the fingertips pass the turned edge of the short jacket.
  const walking=[{pose:rest,skirt:0},...Array.from({length:17},(_,i)=>{
    const stride=(i-8)/8;
    return {pose:handPose('move',Math.asin(stride)/8,true),skirt:.014*Math.abs(stride)};
  })];
  // The garden walk uses a longer stride and the ordinary costume.
  const garden=[...walking,...Array.from({length:23},(_,i)=>{
    const stride=(i-11)/11;
    return {pose:handPose('wait',0,true,-.11*stride),skirt:.020*Math.abs(stride)};
  })];
  for(const file of files){
    const poses=file.replace(/-low\.glb$/,'').includes('-')?walking:garden;
    const nodes=(await io.read(path+file)).getRoot().listNodes();
    const panels=nodes.filter(n=>n.getMesh()&&/_(body_Woven_silk|skirt_Woven_silk|ming_11_front1)$/.test(n.getName()))
      .map(n=>({name:n.getName(),tree:surface(n).boundsTree!,
        skirtJoint:n.getName().endsWith('_skirt_Woven_silk')?n.getParentNode():null,
        initial:new Matrix4().fromArray(n.getWorldMatrix())}));
    expect(panels.length,file).toBeGreaterThan(0);
    const hands=nodes.filter(n=>/_(left|right)Hand$/.test(n.getName()));
    expect(hands,file).toHaveLength(2);
    for(const node of hands){
      const side=node.getName().endsWith('leftHand')?'left':'right';
      const fore=node.getParentNode()!,upper=fore.getParentNode()!;
      const grasp=rest[`${side}Grasp`];
      const hand=surface(node,grasp);
      for(const {pose,skirt} of poses){
        const arm=pose[`${side}Arm`],elbow=pose[`${side}Forearm`];
        turn(upper,arm.x,0,arm.z);turn(fore,elbow.x);turn(node,0,pose[`${side}Hand`].y);
        const world=new Matrix4().fromArray(node.getWorldMatrix());
        for(const {tree,name,skirtJoint,initial} of panels){
          // Pull the hand back into the stationary skirt frame without
          // rebuilding its triangle tree on every step.
          let frame=world;
          if(skirtJoint){
            turn(skirtJoint,skirt);
            frame=new Matrix4().fromArray(skirtJoint.getWorldMatrix()).invert().premultiply(initial).multiply(world);
          }
          const hit=tree.closestPointToGeometry(hand,frame,undefined,undefined,0,.002);
          if(hit)expect(hit.distance,[file,side,name,arm.x].join(' ')).toBeGreaterThan(.002);
        }
      }
    }
  }
},30000);
