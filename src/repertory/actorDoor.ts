import {Mesh,Quaternion,Vector3} from 'three';
import {freeHands,orient} from './actorHands';
import {doorPosition} from './alternateDoor';
import {prepareLatchGrip} from './demoLatch';
import type {Performance} from './director';
import {morph,type Rig} from './rig';
import {between,ease} from './staging';
import {placeWrist} from './visitBambooHands';

const left=orient([.895,-.132,.164],[.1,.192,-.935]);
const right=orient([-.928,.028,.026],[-.12,.238,-.866]);
const release=orient([-.831,-.437,.023],[-.12,.248,-.866]);
const knuckles=orient([.1,.16,-.987],[-.91,-.61,.13]);
const wipe=orient([.58,.81,.017],[.096,.036,-1]);
const feel=orient([-.08,1,.088],[0,0,1]);
const leftFeel=orient([.08,1,.088],[0,0,1]);
const listen=orient([-.108,.986,.132],[-1,.089,.124]);
const up=new Vector3(0,1,0);

export const doorTap=(t:number)=>Math.max(0,Math.sin((t-.267)*Math.PI*13.2));

// The web rig has unshortened fingers. Fit only the opposed-thumb target
// to the lower rear edge, never the open palm or the kerchief grasp.
export function fitBolt(hand:Mesh,wrist:number,side:string){
  prepareLatchGrip(hand,wrist,side);
  const lift=hand.geometry.morphAttributes.position?.[hand.morphTargetDictionary?.lift??-1];
  if(!lift)return;
  const margin=side==='left'?.001:.0035;
  const offset=new Vector3(0,-margin,-margin).applyAxisAngle(new Vector3(1,0,0),-Math.PI-.205);
  for(let i=0;i<lift.count;i++){
    const amt=ease(wrist-hand.geometry.attributes.position.getY(i),0,.028);
    lift.setY(i,lift.getY(i)+offset.y*amt);
    lift.setZ(i,lift.getZ(i)+offset.z*amt);
  }
}

// A joint-only rig has no fingertip surface or opposed thumb. Keep its
// palm-anchor contacts, also when a replacement rig lacks a required shape.
export function hasFingers(rig:Rig){
  const {leftHand:l,rightHand:r}=rig;
  return l instanceof Mesh&&r instanceof Mesh&&
    l.morphTargetDictionary?.grasp!==undefined&&r.morphTargetDictionary?.grasp!==undefined;
}

// Separate the resting wrists in depth and height. Daiyu's left hand is
// already over the right, free to knock without passing through her sleeve.
function waitOutside(rig:Rig,b:string,t:number,garden:boolean){
  const first=b==='call-1',stay=b==='if-stay';
  const lift=first?ease(t,.107,.275)*(1-ease(t,.651,.885)):stay?1-ease(t,.032,.388):0;
  const startle=b==='reply-2'?between(t,.182,.79,.193):b==='laughter'?between(t,.022,.567,.227):0;
  const turn=rig.body.getWorldQuaternion(new Quaternion());
  const rest=(x:number,dy:number,z:number)=>rig.body.localToWorld(new Vector3(x,rig.leftArm.position.y+dy,z));
  const wipeAt=b==='laughter'?ease(t,.696,.835):0;
  const wrist=rest(-.123,-.235+.016*startle,.236);
  const pose=left.clone().premultiply(turn);
  if(wipeAt){
    const draw=ease(t,.836,.982);
    const cheek=rig.head.localToWorld(new Vector3(-.122-.034*draw,-.035-.022*draw,.1155+.024*draw));
    wrist.lerp(cheek,wipeAt).add(new Vector3(-.046,.016,.141).applyQuaternion(turn).multiplyScalar(4*wipeAt*(1-wipeAt)));
    pose.slerp(wipe.clone().premultiply(rig.head.getWorldQuaternion(new Quaternion())),wipeAt);
  }
  placeWrist(rig,'left',wrist,new Vector3(-.37-.396*wipeAt,-1,-.22-.224*wipeAt),pose);
  const free=ease(lift,.001,.413);
  const lower=rest(.123,-.318+.009*startle-.017*free,.239-.028*free);
  placeWrist(rig,'right',lower,new Vector3(.32,-1,-.11),right.clone().slerp(release,free).premultiply(turn));
  morph(rig.leftHand,'grasp',.231+.688*lift+.26*startle-.159*wipeAt);
  morph(rig.rightHand,'grasp',.237+.071*lift+.22*startle);
  if(lift>0){
    // Strike with the curled knuckles on the outer arc of the ring.
    // Only the closed gate placed against the courtyard has a 2cm setback.
    const away=first?1-doorTap(t):0;
    const wrist=new Vector3(.197+.14*lift*(1-lift),1.078+.014*away,.261+.064*away-(garden&&first?.02:0));
    placeWrist(rig,'left',wrist,new Vector3(-.41,-1,-.22),knuckles,lift);
  }
}

export function doorHands(rig:Rig,p:Performance,id:string,t:number,breath:number,garden:boolean){
  if(p.scene.id==='original80.027.farewell'){
    if(id==='daiyu')waitOutside(rig,p.beat.id,t,garden);
    else return freeHands(rig,id,0,breath);
    return true;
  }
  if(p.scene.id!=='original80.026.closed-door')return false;
  const b=p.beat.id;
  if(id==='daiyu'){
    waitOutside(rig,b,t,garden);
    return true;
  }
  if(id==='qingwen'&&b==='call-2'){
    freeHands(rig,id,0,breath);
    const attend=between(t,.073,.957,.27);
    if(attend){
      rig.head.rotation.z-=attend*.083;
      const arc=.119*Math.sin(Math.PI*attend);
      const wrist=rig.rightForearm.localToWorld(new Vector3(0,rig.rightForearm.userData.handAnchorY+.065,0));
      const ear=rig.head.localToWorld(new Vector3(.145,-.059,.041));
      wrist.lerp(ear,attend).add(new Vector3(arc,0,arc).applyQuaternion(rig.body.getWorldQuaternion(new Quaternion())));
      const turn=rig.head.getWorldQuaternion(new Quaternion());
      const palm=rig.rightHand.getWorldQuaternion(new Quaternion()).slerp(turn.multiply(listen),attend);
      placeWrist(rig,'right',wrist,new Vector3(.37+.369*attend,-1,-.27),palm);
      morph(rig.rightHand,'grasp',.313-.267*attend);
    }
    return true;
  }
  if(id==='qingwen'&&(b==='if-voice'||b==='if-listen'||b==='if-own')){
    freeHands(rig,id,0,breath);
    const on=b==='if-own'?1-ease(t,.137,.747):ease(t,.639,.917);
    if(on){
      const wrist=new Vector3(.19,1.32+.022*(1-on),-.115-.215*(1-ease(on,.694,1)));
      placeWrist(rig,'right',wrist,new Vector3(.56,-1,-.17),feel,on);
      morph(rig.rightHand,'grasp',.313-.25*on);
    }
    return true;
  }
  if(id==='qingwen'&&b==='if-unbolt'){
    freeHands(rig,id,0,breath);
    const push=between(t,.423,.811,.102);
    if(!push)return true;
    const a=1.41*doorPosition(p,t)!;
    for(const side of ['left','right'] as const){
      const sign=side==='left'?-1:1;
      const spin=new Quaternion().setFromAxisAngle(up,-sign*a);
      const retreat=ease(t,.657,.738);
      const wrist=new Vector3(-.774*sign,1.241,-.115-.25*(1-push)).applyQuaternion(spin);
      wrist.x+=sign*1.04;
      wrist.lerp(new Vector3(.201*sign,1.15,-.818),retreat);
      placeWrist(rig,side,wrist,new Vector3(.56*sign,-1,-.17),spin.multiply(side==='left'?leftFeel:feel),push);
      morph(rig[side+'Hand'],'grasp',.313-.25*push);
    }
    return true;
  }
  return false;
}
