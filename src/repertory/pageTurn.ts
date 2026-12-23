import {Euler,MathUtils,Quaternion,Vector3,type BufferAttribute,type InterleavedBufferAttribute,type Object3D} from 'three';
import {morph,type Rig} from './rig';
import {ease,mix} from './staging';

const down=new Vector3(0,-1,0);
const turnAt=(t:number,late:boolean)=>MathUtils.smoothstep(t,late?.68:.276,late?.9:.52);
const pageAngle=(turn:number)=>(Math.PI-.26)*turn+.13;
const bend=(angle:number,u:number,row:number)=>angle-.41*Math.sin(angle)*u+.082*row*Math.sin(angle);

// This is the original 12 by 4 leaf, including the late turn and the
// stationary insert. The fingertip samples the same curl at the near edge.
export function turnSheet(positions:BufferAttribute|InterleavedBufferAttribute,t:number,late=false){
  const angle=pageAngle(turnAt(t,late));
  for(let i=0;i<positions.count;i++){
    const u=(i%13)/12,z=(i/13)|0,theta=bend(angle,u,z/4);
    positions.setXYZ(i,.176*u*Math.cos(theta),.014+.176*u*Math.sin(theta),-.114+.057*z);
  }
}

const resting=new WeakMap<Object3D,Vector3>();
export function resetPageWrists(rig:Rig){
  if(!resting.has(rig.leftHand))return;
  for(const hand of [rig.leftHand,rig.rightHand]){
    const rest=resting.get(hand);
    if(rest)hand.position.copy(rest);
    resting.delete(hand);
  }
}

type Side='right'|'left';
// Hand meshes inherit the elbow transform, not an independent wrist.
// Swing around the anatomical wrist and solve the upper/lower arm to
// that point without changing the lengths or scaling the cuff.
function pointHand(rig:Rig,book:Object3D,side:Side,tip:Vector3,contact:Vector3,
  orientation:Quaternion,curl:number,pole:Vector3){
  const arm=rig[side+'Arm'],fore=rig[side+'Forearm'],hand=rig[side+'Hand'];
  const parent=arm.parent!;
  const wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
  const dest=contact.clone().sub(tip.clone().sub(wrist).applyQuaternion(orientation));
  const delta=parent.worldToLocal(book.localToWorld(dest)).sub(arm.position);
  const upper=fore.position.length(),lower=wrist.length();
  const d=MathUtils.clamp(delta.length(),Math.abs(upper-lower)+.001,upper+lower-.0001);
  const ray=delta.normalize(),along=(upper*upper-lower*lower+d*d)/(2*d);
  pole.addScaledVector(ray,-pole.dot(ray)).normalize();
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  const lowerQ=new Quaternion().setFromUnitVectors(down,ray.multiplyScalar(d).sub(elbow).normalize());
  arm.quaternion.setFromUnitVectors(down,elbow.normalize());
  fore.quaternion.copy(arm.quaternion).invert().multiply(lowerQ);
  hand.quaternion.copy(fore.getWorldQuaternion(new Quaternion())).invert()
    .multiply(book.getWorldQuaternion(new Quaternion())).multiply(orientation);
  if(!resting.has(hand))resting.set(hand,hand.position.clone());
  hand.position.copy(wrist).sub(wrist.clone().applyQuaternion(hand.quaternion));
  morph(hand,'grasp',curl);
}

// Only the original window tableau has this close view of the reader.
export function morningLeaf(rig:Rig,book:Object3D,t:number){
  const turn=turnAt(t,false),angle=pageAngle(turn),rise=Math.sin(Math.PI*turn);
  const back=ease(t,.554,.787),arc=Math.sin(Math.PI*back);
  const lift=1-ease(t,.083,.274),curl=.093*lift+.123*back;
  // Slide from the near corner towards the spine. At the top of the
  // arc the hand guides the sheet at 66 mm instead of reaching 176 mm.
  const u=.713+.132*lift-.258*rise-.16*turn;
  const theta=bend(angle,u,0);
  const tip=new Vector3(.176*u*Math.cos(theta),.014+.176*u*Math.sin(theta),-.125+.015*ease(t,.335,.388));
  // Let the middle finger start the turn, then the index takes the
  // near edge. Lift clear after the sheet lands and rest on the right.
  tip.x+=.0057*ease(t,.322,.369)*(1-ease(t,.366,.49));
  tip.y+=-.001+.003*turn;
  tip.x=mix(tip.x,.147,back);
  tip.y=mix(tip.y,.025,back)+.043*arc;
  tip.z+=.023*back;
  const yaw=-.319-.64*turn+.637*back;
  const twist=new Quaternion().setFromEuler(new Euler(-1.182-.132*rise-.099*arc,yaw,.126,'YXZ'));
  // Local contact pads measured on the streamed Daiyu hands, in metres.
  const index=new Vector3(-.026,-.362+.056*curl,-.008-.03*curl);
  pointHand(rig,book,'right',index,tip,twist,.09+curl,new Vector3(.571,-1,-.403));

  const cradle=new Quaternion().setFromEuler(new Euler(-2.005,.165,0,'YXZ'))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI));
  pointHand(rig,book,'left',new Vector3(.006,-.362,-.017),new Vector3(-.124,-.013,-.005),
    cradle,.164,new Vector3(-.461,-1,-.361));
}
