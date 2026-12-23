/** Chapter 47, a single straight pass in metres. Both the horse and Xue Pan
 * derive from the same sampled beat so that pausing and seeking never drift. */
import * as THREE from 'three';
import { morph, reach, type Rig } from './rig';

const TAU = Math.PI * 2;
const cycleLength = 2.92;
const stance = .31;
const waistPivot = .842;
const seat = 1.434;
const footLevel = .812;
const ease = (x:number) => {
  const u = THREE.MathUtils.clamp(x, 0, 1);
  return u*u*(3-2*u);
};

export function rideMark(t:number) {
  // The visible ten metres take 1.8 seconds. Leave enough distance after
  // the pass for the entire tail to clear a wide, panning camera.
  return {x:THREE.MathUtils.clamp((.55-t)*10/.3,-8,8), z:-.87, yaw:-Math.PI/2};
}

export function rideFrame(t:number) {
  const mark=rideMark(t);
  const phase=-mark.x/cycleLength+.026;
  const pulse=TAU*phase;
  // Lowest between the landing and push-off of each diagonal pair.
  const bob=-.034*Math.cos(2*(pulse-Math.PI*stance));
  const lean=.169+.043*Math.sin(2*pulse+.3);
  const neck=.038*Math.sin(2*pulse-.45);
  return {...mark,phase,bob,lean,neck,seat:seat+bob,sole:footLevel+bob};
}
export type RideFrame=ReturnType<typeof rideFrame>;

export function reinGrip(frame:RideFrame,side:number) {
  return new THREE.Vector3(side*.146,frame.seat+.242+.016*Math.sin(2*TAU*frame.phase),.395);
}

/** A diagonal trot. While the hoof bears weight, world displacement
 * cancels exactly. The wrist bends forward and the hock bends back. */
export function hoofPath(frame:RideFrame,side:number,front:boolean) {
  const phase=frame.phase+((side>0)===front?0:.5);
  const p=phase-Math.floor(phase);
  const swing=Math.max(0,(p-stance)/(1-stance));
  const lift=Math.sin(Math.PI*swing)**2;
  const dz=cycleLength*(stance*.5-p+ease(swing));
  const toe=.63*lift*(1.35-swing);
  const x=side*(front?.159:.174);
  const hoof=new THREE.Vector3(x,(front?.208:.152)*lift,(front?.573:-.567)+dz);
  const fetlock=new THREE.Vector3(x,hoof.y+.145,hoof.z-.056-.071*toe);
  // Work back up the chain from the planted hoof. The upper segment
  // folds the other way from the carpus/hock, avoiding stretched bones.
  const hip=new THREE.Vector3(x,frame.bob+(front?1.146:1.185),front?.539:-.566);
  const a=front?.403:.446, b=front?.357:.383, thigh=front?.421:.463;
  const drop=fetlock.y-hip.y, extension=fetlock.z-hip.z;
  const span=Math.hypot(drop,extension);
  const reach=Math.max(span-thigh+.002,a+b-(front?.006:.046)-(front?.186:.129)*lift);
  const u=(thigh*thigh+span*span-reach*reach)/(2*span);
  const h=(front?-1:1)*Math.sqrt(Math.max(0,thigh*thigh-u*u));
  const upper=new THREE.Vector3(x,hip.y+(drop*u+extension*h)/span,
    hip.z+(extension*u-drop*h)/span);
  const dy=fetlock.y-upper.y, depth=fetlock.z-upper.z;
  const distance=Math.hypot(dy,depth);
  const along=(a*a-b*b+distance*distance)/(2*distance);
  const bend=(front?1:-1)*Math.sqrt(Math.max(0,a*a-along*along));
  const joint=new THREE.Vector3(x,upper.y+(dy*along+depth*bend)/distance,
    upper.z+(depth*along-dy*bend)/distance);
  return {hoof,fetlock,joint,upper,toe,grounded:p<=stance};
}

/** Only replace the instance's robe. Its points are in the source author's
 * arbitrary merged-mesh transform. Make the cut in metre coordinates, then
 * return to the same local space, leaving the shared model reusable. */
export function prepareRider(model:THREE.Object3D) {
  const skirt=model.getObjectByName('xuepan_skirt');
  const local=new THREE.Vector3();
  const copies:THREE.BufferGeometry[]=[];
  model.updateMatrixWorld(true);
  skirt?.traverse(mesh=>{
    if(!(mesh instanceof THREE.Mesh))return;
    const geo:THREE.BufferGeometry=mesh.geometry.clone();
    const p=geo.getAttribute('position');
    const toLocal=mesh.matrixWorld.clone().invert();
    for(let i=0;i<p.count;i++){
      local.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      const {x,y,z}=local;
      const v=THREE.MathUtils.clamp((1.044-y)/.957,0,1);
      const bend=ease(v/.48);
      const front=ease((z+.15)/.30);
      const sides=ease(Math.abs(x)/(.144+.044*v));
      // Fill both bent thighs, letting the centre hem rise over the pommel.
      local.y=y+v*.454+.349*v*(1-sides)+.012*v*Math.cos(x*53);
      local.x=x*(1+bend*(1.31-.515*v));
      local.z=z+bend*((front-.5)*.346+.036+v*.035);
      local.applyMatrix4(toLocal);
      p.setXYZ(i,local.x,local.y,local.z);
    }
    p.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    mesh.geometry=geo;
    copies.push(geo);
  });
  return ()=>copies.forEach(geo=>geo.dispose());
}

/** Apply after the normal speaking pose and before copying sleeve rotations.
 * The robe and feet stay on the saddle even as the torso bends at the hips. */
export function rideXuepan(rig:Rig,root:THREE.Group,t:number) {
  const frame=rideFrame(t);
  root.position.set(frame.x,frame.seat-waistPivot,frame.z);
  root.rotation.set(0,frame.yaw,0);
  const {body,head,skirt}=rig;
  const scale=body.parent?.scale.y??1;
  const pivot=new THREE.Vector3(0,waistPivot/scale,0);
  body.rotation.set(frame.lean,0,.018*Math.sin(frame.phase*TAU),'YXZ');
  body.position.copy(pivot).sub(pivot.clone().applyQuaternion(body.quaternion));
  const inverse=body.quaternion.clone().invert();
  skirt.quaternion.copy(inverse);
  skirt.position.copy(body.position).negate().applyQuaternion(inverse);
  head.rotation.set(-frame.lean*.66,-.25*Math.sin(frame.phase*1.71+.91),-.025);
  for(const sign of [-1,1]){
    const side=sign<0?'left':'right';
    const leg=rig[side+'Leg'];
    leg.quaternion.copy(inverse);
    leg.position.set(sign*.351/scale,(frame.sole-root.position.y)/scale+.658,.053/scale)
      .sub(body.position).applyQuaternion(inverse);
    const grip=reinGrip(frame,sign);
    grip.y-=root.position.y;
    reach(rig,side,root.localToWorld(grip),1);
    morph(rig[side+'Hand'],'grasp',.94);
  }
}
