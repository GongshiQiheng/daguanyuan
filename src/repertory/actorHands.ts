import {MathUtils,Matrix4,Quaternion,Vector3} from 'three';
import {manner} from './actorDelivery';
import {silkBrush} from './actorInscription';
import {chestTipping} from './chestMotion';
import type {Contact} from './movement';
import {morph,reach,type Rig} from './rig';
import {between,ease,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';

// Distances from the shoulder line to the wrist, before the actor's own
// height scale. Reserve these poses for empty hands on a standing actor.
type Sleeves={lower:XYZ;upper:XYZ;raised:XYZ;direction:XYZ};
const close:Sleeves={
  lower:[-.084,-.311,.197],upper:[.086,-.221,.263],
  raised:[.123,-.139,.232],direction:[-.69,.68,.22],
};
const quiet:Sleeves={
  lower:[-.115,-.339,.211],upper:[.096,-.264,.291],
  raised:[.154,-.209,.311],direction:[-.79,.27,.59],
};
const open:Sleeves={
  lower:[-.136,-.376,.201],upper:[.116,-.278,.288],
  raised:[.205,-.18,.338],direction:[-.42,.23,.87],
};
const command:Sleeves={
  lower:[-.094,-.294,.196],upper:[.093,-.208,.269],
  raised:[.219,-.121,.315],direction:[-.55,.41,.73],
};
const parts:Record<string,Sleeves>={
  daiyu:close,baochai:quiet,baoyu:open,wangxifeng:command,
  tanchun:command,xiangyun:open,xiren:quiet,qingwen:command,pinger:quiet,
  xiaohong:close,zijuan:close,xueyan:quiet,liwan:quiet,yingchun:close,
  yuanyang:close,yinger:close,jiamu:quiet,wangfuren:quiet,
};

// Hand axes in the streamed rigs are -Y for the fingers and -Z for the
// palm. Fix the wrist independently of the forearm's elbow pole.
function palmAxes(tip:Vector3,palm:Vector3){
  const y=tip.normalize().negate(),z=palm.projectOnPlane(y).normalize().negate();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z));
}
export function orient(tip:XYZ,palm:XYZ){
  return palmAxes(new Vector3(...tip),new Vector3(...palm));
}

const writingGrip=orient([-.268,.07,.961],[-.963,-.003,-.268]);
const upright=new Vector3(0,1,0);

// The local anchor lies in the gap between the opposing thumb and
// index finger of the streamed hand, measured from the wrist joint.
export function writeOnSilk(rig:Rig,t:number){
  const {tip,hold}=silkBrush(t);
  const target=new Vector3(...hold);
  const axis=target.clone().sub(new Vector3(...tip)).normalize();
  const pose=new Quaternion().setFromUnitVectors(upright,axis).multiply(writingGrip);
  const offset=new Vector3(0,-.1056,-.033).applyQuaternion(pose);
  target.addScaledVector(offset,-rig.body.getWorldScale(new Vector3()).x);
  placeWrist(rig,'right',target,new Vector3(1,-.15,-.891),pose);
  morph(rig.rightHand,'grasp',.75);
}

// As the loose fingers curl over the turning case, their pads project a
// few mm beyond the old palm-only contact. Measure away from its back
// face in the rotating frame. Let both hands open on the throw and hang
// apart at unequal heights while Qingwen faces the search party.
export function turnTrunk(rig:Rig,t:number,contacts:Contact[]){
  const {angle}=chestTipping(t);
  const recoil=ease(t,.536,.623),lower=ease(t,.629,.892);
  for(const {side,point,weight,curl=.82} of contacts){
    const edge=side==='left'?
      .0052*between(t,.318,.408,.044)+.002*between(t,.408,.457,.019)+.00281*between(t,.459,.534,.032):
      .0007*between(t,.339,.381,.016)+.0045*between(t,.45,.522,.038);
    const grip=new Vector3(...point);
    grip.y+=Math.sin(angle)*edge;grip.z-=Math.cos(angle)*edge;
    reach(rig,side,grip,weight);
    morph(rig[side+'Hand'],'grasp',curl+.057*(1-ease(t,.269,.294)));
  }
  if(!recoil)return;
  for(const side of ['left','right'] as const){
    const s=side==='left'?-1:1;
    const thrown=orient([s*.183,.24,.93],[-s*.14,-.95,.25]);
    const rest=orient([s*.061,-.89,.45],[-s*.75,-.24,-.3]);
    const wrist=new Vector3(s*(.322-.068*lower),1.037-(s<0?.197:.126)*lower,.178-.115*lower);
    placeWrist(rig,side,wrist,new Vector3(s*.74,-1,-.37),thrown.slerp(rest,lower),recoil);
    morph(rig[side+'Hand'],'grasp',MathUtils.lerp(contacts[0]?.curl??.11,.048+.523*lower,recoil));
  }
}

const support=orient([.58,.453,.699],[.2,1,.3]);

// During the first second of delivery the upper hand keeps the grip.
// Support the hanging silk from below with the other fingertips, then
// slip out of the way before the cloth crosses to Daiyu.
export function supportFolds(rig:Rig,t:number){
  const wrist=new Vector3(-.405,.838+.008*Math.sin(t*13),.159-.052*ease(t,.07,.14));
  placeWrist(rig,'left',wrist,new Vector3(-.41,-1,-.38),support,1-ease(t,.138,.245));
}

// No held papers, props or hand contacts in these standing replies.
export const speakingGestures=new Set([
  'original80.027.messenger/moment','original80.032.confidant/advice',
  'original80.037.poetry-club/gather','original80.040.granny-banquet/plan',
  'original80.055.allowance/moment','original80.074.search-bamboo/search',
  'cheng120.092.revisit/moment','cheng120.096.switch/idea','cheng120.100.revisit/moment',
]);

export function freeHands(rig:Rig,id:string,accent:number,breath:number,weight=1,lower=0){
  const part=parts[id];
  if(!part||weight<=0)return false;
  const note=manner(id);
  const shape=rig.body.getWorldQuaternion(new Quaternion());
  const lift=MathUtils.clamp(accent,0,1);
  for(const side of ['left','right'] as const){
    const left=side==='left',sign=left?-1:1;
    const slide=left?0:lift;
    const point=new Vector3(...(left?part.lower:part.upper));
    point.lerp(new Vector3(...part.raised),slide);
    if(!left&&lower)point.lerp(new Vector3(.214,-.463,.119),lower);
    // Swing out past the opposite fingers before coming back across.
    point.x+=.31*note.tilt+sign*(.048*Math.sin(Math.PI*slide)+.042*Math.sin(Math.PI*weight));
    point.y+=rig[side+'Arm'].position.y+.004*breath;
    const tip=left?new Vector3(.94,-.19,.32):new Vector3(-.93,-.27,.22);
    tip.lerp(new Vector3(...part.direction),slide);
    const palm=left?new Vector3(.26,.16,-1):new Vector3(-.23,-.48,-1);
    palm.lerp(part===close?new Vector3(-.43,.23,-1):new Vector3(-.61,.82,-.25),slide);
    if(!left&&lower){
      tip.lerp(new Vector3(-.115,-.976,.195),lower);
      palm.lerp(new Vector3(-1,.084,.26),lower);
    }
    // The GLB hand's origin is the elbow. Solve its actual wrist pivot
    // before aiming the fingers (-Y) and the palm (-Z) independently.
    const pose=palmAxes(tip,palm).premultiply(shape);
    placeWrist(rig,side,rig.body.localToWorld(point),new Vector3(sign*.37,-1,-.27),pose,weight);
    morph(rig[side+'Hand'],'grasp',MathUtils.lerp(.25,(left?.336:.313)-.155*slide,weight));
  }
  return true;
}
