import {Euler,Quaternion,Vector3} from 'three';
import {orient} from './actorHands';
import {edgeDown,fingersOff,recordDepth,recordFrame,type Bearer} from './appealRecord';
import {morph,type Rig} from './rig';
import {ease,mix} from './staging';
import {placeWrist} from './visitBambooHands';

const left=orient([Math.cos(.58),-.01,Math.sin(.58)],[0,-1,.487]);
const right=orient([-Math.cos(.58),-.01,Math.sin(.58)],[0,-1,.487]);
const quietLeft=orient([-.364,-.695,.60],[.38,-1,-.23]);
const quietRight=orient([-.68,-.36,-.539],[0,-1,.31]);

// Fit the crease into the thumb/index gaps of both delivered meshes.
// The auxiliary hand slips off first. The presenting wrist keeps the
// leading edge on the desk until the fingers are clear of the upper fold.
export function layRecord(rig:Rig,id:Bearer,t:number){
  const maid=id==='xiaohong',scale=maid?.938:1;
  const lean=ease(t,.543,.785)*(1-ease(t,.858,.994));
  const look=ease(t,.423,.739)*(1-ease(t,.845,.976));
  rig.body.rotation.x+=(maid?.069:.128)*lean;
  rig.body.rotation.z-=(maid?.078:.148)*lean;
  rig.body.rotation.y+=.111*lean;
  rig.head.rotation.x+=.233*look;
  rig.head.rotation.y+=.463*look;
  for(const eye of [rig.leftEye,rig.rightEye])if(eye){
    eye.rotation.x+=.155*look;
    eye.rotation.y+=.125*look;
  }
  for(const side of ['left','right'] as const){
    const near=side==='right';
    const {position,tilt,yaw,roll}=recordFrame(id,Math.min(t,near?edgeDown:.611));
    const pose=new Quaternion().setFromEuler(new Euler(tilt,yaw,roll,'YXZ'));
    const slip=near?ease(t,edgeDown,fingersOff):ease(t,.55,.611);
    const away=near?ease(t,fingersOff,.985):ease(t,.611,.757);
    const wrist=new Vector3(near?.122:-.157,.0338*scale,-recordDepth*.5-.0392*scale-.075*slip)
      .applyQuaternion(pose).add(new Vector3(...position));
    wrist.lerp(near?new Vector3(.502,maid?.958:1.01,.141):new Vector3(.427,maid?.899:.972,-.073),away);
    wrist.y+=(near?.064:.021)*4*away*(1-away);
    const palm=pose.multiply(near?right:left).slerp(near?quietRight:quietLeft,away);
    const pole=near?new Vector3(.92,.09,-1.18):new Vector3(-.92,.048,-.118);
    placeWrist(rig,side,wrist,pole,palm);
    morph(rig[side+'Hand'],'grasp',mix(.322,.168,away));
  }
}
