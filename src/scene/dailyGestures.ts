import {MathUtils, Vector3, type Object3D} from 'three';
import {morph, reach, type Rig} from '../repertory/rig';
import {dailyPose, type Station} from './dailySchedule';

type Pose = ReturnType<typeof dailyPose>;
const ease = MathUtils.smoothstep;

/** The needle, catching fingers and thread share one hoop-local frame.
 * Withdraw vertically before moving to the next point of the flower. */
export function dailyStitch(seconds:number,motion:boolean) {
  const phase=motion?seconds/2.4:.39;
  const u=phase%1;
  const rise=ease(u,.02,.43)-ease(u,.63,.98);
  const azimuth=2*Math.PI*(Math.floor(phase)+ease(u,.38,.67))/5;
  const point=new Vector3(.045+.024*Math.cos(azimuth),.018+.024*Math.sin(azimuth),.003);
  const tip=point.clone().add(new Vector3(.038*rise,0,.111*rise));
  const grip=tip.clone().add(new Vector3(.019,0,.046));
  const eye=tip.clone().add(new Vector3(.034,0,.082));
  return {point,tip,grip,eye,rise};
}

function attend(rig:Rig,amount:number,side:number) {
  rig.head.rotation.x+=.265*amount;
  rig.head.rotation.y*=1-amount;
  for(const eye of [rig.leftEye,rig.rightEye])if(eye){
    eye.rotation.x=.13*amount;
    eye.rotation.y=side*amount;
  }
}

/** Chapter 37, paragraph 11 has Tanchun hand her draft to Yingchun.
 * The return and repeated walk are staging for a continuous garden loop.
 * Sheet and grips share the courtyard frame, even as the giver turns away. */
export function dailyLeaf(stop: Station, seconds: number, motion: boolean) {
  const {position,yaw,restTime:t} = dailyPose(stop,seconds,0,motion);
  const [x,y,z] = position;
  const offer = ease(t,1.02,1.94)-ease(t,5.94,6.82);
  const read = ease(t,2.72,3.64)-ease(t,4.51,5.38);
  const center = new Vector3(
    x+.44*Math.sin(yaw)-.165*Math.cos(yaw),y+1.13,
    z+.44*Math.cos(yaw)+.165*Math.sin(yaw),
  );
  const partner=stop.companion!;
  center.lerp(new Vector3((partner[0]+x)/2,y+1.11,z+.165),offer)
    .lerp(new Vector3(partner[0]-.438,y+1.17,partner[2]+.165),read);
  const turn=(yaw-Math.PI/2)*(1-offer);
  const edge=new Vector3(.165*Math.cos(turn),0,-.165*Math.sin(turn));
  const grips=[center.clone().sub(edge),center.clone().add(edge)];
  const weights=[1-ease(t,2.28,2.71)+ease(t,5.06,5.45),ease(t,1.44,1.94)-ease(t,5.57,5.93)];
  return {center,turn,tilt:.24+read*.16,grips,weights};
}

/** Work in the rig's shoulder frame, then convert into the visible prop's
 * parent. A child's arms and book thus use the same authored scale. */
export function poseDailyHands(rig: Rig, root: Object3D, object: Object3D, stop: Station,
  index: number, pose: Pose, seconds: number, motion: boolean) {
  const item=stop.objects[index], {voice,stride,speed}=pose;
  const t=motion?seconds:0;
  const shoulder=rig.leftArm.position.y;
  const point=(x:number,dy:number,z:number)=>rig.body.localToWorld(new Vector3(x,shoulder+dy,z));
  if(item==='none'&&stop.objects[0]==='basin'){
    const watch=ease(pose.restTime,.1,1.1)-ease(pose.restTime,2.4,3.27);
    rig.head.rotation.x+=.19*watch;
    for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.x=.105*watch;
  }
  if (item==='leaf' && root.parent) {
    const {grips,weights}=dailyLeaf(stop,seconds,motion);
    const side=index===0?'left':'right';
    reach(rig,side,root.parent.localToWorld(grips[index]),weights[index]);
    morph(rig[side+'Hand'],'grasp',.25+.23*weights[index]);
    rig.head.rotation.x+=.15*weights[index];
    return;
  }
  if (item==='none') {
    const folded=.93*(1-speed);
    reach(rig,'left',point(.024,-.327,.231),folded);
    reach(rig,'right',point(-.02,-.285,.261),folded*(1-voice));
    morph(rig.leftHand,'grasp',.26);
    morph(rig.rightHand,'grasp',.29);
    return;
  }

  const place=(target:Vector3)=>object.position.copy(root.worldToLocal(target));
  object.scale.copy(rig.body.getWorldScale(new Vector3()));
  if(item==='sprig') {
    const scent=ease(pose.restTime,1.02,2.23)-ease(pose.restTime,2.91,3.89);
    place(point(.189-.116*scent,-.255+.14*scent,.299-.063*scent));
    object.rotation.set(-.11*scent,-.39,.22+.12*scent);
    reach(rig,'right',object.localToWorld(new Vector3()),1);
    reach(rig,'left',point(.027,-.324,.219),1);
    morph(rig.rightHand,'grasp',.79);
    morph(rig.leftHand,'grasp',.28);
    attend(rig,.46*scent,.17);
    morph(rig.face,'smile',.24*scent);
    return;
  }
  if(item==='basin') {
    const present=ease(pose.restTime,1.03,2.05)-ease(pose.restTime,3.32,4.24);
    place(point(0,-.278+.073*present,.334+.065*present));
    object.rotation.set(.013*stride,0,.008*stride);
    for(const side of ['left','right'] as const){
      const x=side==='left'?-.157:.157;
      reach(rig,side,object.localToWorld(new Vector3(x,-.013,0)),1);
      morph(rig[side+'Hand'],'grasp',.52);
    }
    attend(rig,.29*speed+.55*present,.025);
    return;
  }
  if(item==='hoop'){
    const stitch=dailyStitch(seconds,motion);
    const focus=1-.58*voice-.38*pose.nod;
    place(point(-.024,-.255+.018*focus,.335));
    object.rotation.set(-1.17+.052*stitch.rise,.12,-.09,'YXZ');
    reach(rig,'left',object.localToWorld(new Vector3(-.129,0,0)),1);
    reach(rig,'right',object.localToWorld(stitch.grip),1);
    morph(rig.leftHand,'grasp',.58);
    morph(rig.rightHand,'grasp',.78);
    attend(rig,focus,.035+.52*stitch.point.x);
    return;
  }
  if (item==='volume'||item==='cup'||item==='fold'||item==='inked') {
    const book=item!=='cup';
    const raise=book?.012*Math.sin(t*1.7):voice*.09;
    place(point(0,-.225+raise,book?.36:.308));
    object.rotation.x=book?-.31+.027*Math.sin(t*1.5):0;
    for (const side of ['left','right'] as const) {
      const sign=side==='left'?-1:1;
      const grip=book?new Vector3(sign*.146,-.029,0):new Vector3(sign*.055,sign*.024-.014,0);
      reach(rig,side,object.localToWorld(grip),1);
      morph(rig[side+'Hand'],'grasp',book?.32:.55);
    }
    if(book) rig.head.rotation.x+=.23*(1-.78*voice)*(1-.6*speed);
  }
  if (item==='fan'||item==='lantern') {
    const fan=item==='fan';
    const wave=Math.sin(3.8*t+index)*(motion?1:0);
    const swing=.18*stride+.04*Math.sin(1.89*t);
    const target=fan?point(.235,-.237+.076*voice,.31+.046*wave):point(.254,-.278,.27+.06*stride);
    reach(rig,'right',target,1);
    morph(rig.rightHand,'grasp',.94);
    place(target);
    if(fan) object.rotation.set(.19*wave-.14,-.42,-.25+.18*wave);
    else object.rotation.set(swing,-.24,.035*Math.sin(1.36*t));
  }
}
