import {Euler,MathUtils,Quaternion,Vector3} from 'three';
import {orient} from './actorHands';
import {morph,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';
import {kettleDown,teaAt,teaBearing} from './visitTea';

type Tea=ReturnType<typeof teaAt>;
type Side='left'|'right';
type Hand={wrist:Vector3;pose:Quaternion;grasp:number};
const up=new Vector3(0,1,0);
function rest(point:XYZ,fingers:XYZ,palm:XYZ,curl=.21):Hand{
  return {wrist:new Vector3(...point),pose:orient(fingers,palm),grasp:curl};
}
function slide(a:Hand,b:Hand,t:number,arc=0,across=0,forward=0):Hand{
  if(!t)return a;
  if(t>=1)return b;
  const lift=4*t*(1-t);
  const wrist=a.wrist.lerp(b.wrist,t);
  wrist.y+=arc*lift;wrist.x+=across*lift;wrist.z+=forward*lift;
  return {wrist,pose:a.pose.slerp(b.pose,t),grasp:mix(a.grasp,b.grasp,t)};
}

// Align the fingertips to the curved stoneware, then turn the entire
// grip about the bowl centre. The two hand sizes have different pads.
function holdBowl(a:Tea,side:Side,q:boolean):Hand{
  const right=side==='right',s=right?1:-1;
  const lower=a.trust?1:a.swallow*(1-a.atMaid);
  const azimuth=q?(right?2.61+.82*lower:-.51):right?.35:-2.35;
  const turn=new Quaternion().setFromEuler(new Euler(-a.tilt,a.heading,0,'YXZ'))
    .multiply(new Quaternion().setFromAxisAngle(up,azimuth-a.heading-Math.PI/2));
  const wrist=new Vector3(q?.1545:.1709,-.009,-s*(q?.091:.106)).applyQuaternion(turn);
  wrist.add(new Vector3(...a.bowl));
  const pose=orient([-.54,-.135,s*.87],[-.895,.21,-s*.54]).premultiply(turn);
  return {wrist,pose,grasp:.68};
}
function holdKettle(a:Tea):Hand{
  // The bail rolls in the palm as the heavy body swings forward.
  const pose=orient([-.6873,-.7264,0],[.7264,-.6873,0]);
  const offset=new Vector3(0,-.129,-.0375).applyQuaternion(pose);
  return {wrist:new Vector3(...a.handle).sub(offset),pose,grasp:.67};
}

function hands(a:Tea,t:number,q:boolean,side:Side){
  const left=side==='left';
  const bowl=holdBowl(a,side,q);
  if(q){
    if(left){
      const pillow=rest([-.686,.657,-.038],[-.89,-.146,.22],[0,-1,.17],.121);
      if(!a.sip)return pillow;
      const take=ease(t,.313,.681)*(1-ease(t,.854,.978));
      return slide(pillow,bowl,take,.112,-.028,.276);
    }
    const lap=rest([-.249,.594,.175],[.711,-.24,.674],[0,-1,.06],.192);
    if(a.sip)return slide(lap,bowl,ease(t,.282,.482),.079,.02,-.061);
    if(a.trust)return slide(bowl,lap,ease(t,.041,.284),.091,-.012,-.113);
    return lap;
  }
  if(left){
    const wait=rest([.234,.636,.049],[-.622,-.171,.763],[0,-1,.08]);
    if(a.ask)return slide(wait,bowl,ease(t,.487,.938),.061,-.046);
    if(a.pour)return bowl;
    return slide(bowl,wait,a.trust?1:ease(t,.271,.383),.074,-.05);
  }
  const still=rest([.448,.764,.303],[-.66,-.20,.7],[-.24,-1,-.23],.31);
  if(a.ask)return slide(still,holdKettle(a),ease(t,.552,.943),.14,.039);
  const near=rest([.29,1.04,.413],[-.764,-.13,.448],[-.522,.062,-.92],.324);
  if(a.pour)return slide(holdKettle(a),near,ease(t,kettleDown,1),.125,.045,-.008);
  if(a.sip&&t<.087)return slide(near,bowl,ease(t,0,.087),.005,.043,.136);
  if(a.sip)return slide(bowl,still,ease(t,.548,.733),.106,-.025,.089);
  return still;
}

function elbow(a:Tea,t:number,q:boolean,side:Side){
  // Open the outer elbow to clear the rim as she raises her head.
  if(q)return side==='left'?new Vector3(.26-1.3*a.atMaid,-.86,-.32+.52*a.atMaid):
    new Vector3(.75,-.532,.173);
  if(side==='left')return new Vector3(-.63,-1,-.46);
  // Swing the wide sleeve around the bail. A curved path avoids the
  // shoulder-wrist axis where a straight interpolation flips the elbow.
  const rest=a.ask?1-ease(t,.62,.775):a.pour?0:a.sip?ease(t,.052,.213):1;
  const tip=a.pour?between(t,.096,kettleDown,.138):0;
  const pole=new Vector3(.254,.752,-.623).lerp(new Vector3(-.071,-.94,-.46),rest);
  pole.x+=1.32*rest*(1-rest);
  return pole.lerp(new Vector3(1.18,-.112,.14),tip);
}

export function actTea(rig:Rig,beat:string,id:string,t:number,still:boolean){
  const q=id==='qingwen',a=teaAt(beat,t);
  const {lean,turn,nod,contact}=teaBearing(beat,t,q);
  const pant=q&&a.ask?between(t,.05,.411,.097):0;
  rig.body.rotation.set(lean,0,0,'YXZ');
  rig.head.rotation.set(nod+.047*pant,turn,(q?-.069:.04)*(1-contact),'YXZ');
  const attention=q?(a.ask?ease(t,.512,.858):a.trust?1-ease(t,.117,.473):1):
    a.ask?ease(t,.322,.82):a.pour?1:1-a.exchange;
  for(const eye of [rig.leftEye,rig.rightEye]){
    eye.rotation.set(.201*attention*(1-contact)+(q?-.082:.066)*(1-attention),
      MathUtils.clamp((q?.179:-.186)*(1-attention),-.2,.2),0);
  }
  const tired=q&&a.sip?between(t,.752,.907,.061):0;
  const bitter=!q&&a.sip?between(t,.209,.352,.048):0;
  const blink=still?0:between(t,q?.339:.471,q?.379:.503,.014);
  for(const mesh of [rig.face,rig.brows,rig.lashes]){
    morph(mesh,'blink',Math.max(blink,.741*tired,.847*bitter,.56*pant));
    morph(mesh,'sorrow',q?.297+.182*pant-.135*a.swallow:.276+.183*bitter);
    morph(mesh,'surprise',q?.171*(1-attention):.078);
    morph(mesh,'smile',q&&a.trust?.157*(1-ease(t,.157,.704)):0);
    if(contact>.2)morph(mesh,'speak',.037);
  }
  for(const side of ['left','right'] as const){
    const {wrist,pose,grasp}=hands(a,t,q,side);
    placeWrist(rig,side,wrist,elbow(a,t,q,side),pose);
    morph(rig[side+'Hand'],'grasp',grasp);
  }
}
