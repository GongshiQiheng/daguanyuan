import {Matrix4,Quaternion,Vector3} from 'three';
import type {Performance} from './director';
import {flowerLot} from './movement';
import {pairHands,type Role} from './pairedActing';
import {morph,reach,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {variantDialogue} from './variantDialogue';
import {placeWrist} from './visitBambooHands';

type Palm=readonly [fingers:XYZ,normal:XYZ];
type Side='left'|'right';
// Directions in the actor's own frame. For the other hand reflect X.
// Keep an open invitation, a refusal and a downturned wrist distinct.
const open:Palm=[[-.34,.184,.923],[-.146,.961,-.11]];
const flat:Palm=[[-.39,-.062,.91],[-.171,-.95,.1]];
const stop:Palm=[[-.102,.951,.283],[-.16,-.13,.943]];
const chest:Palm=[[-.894,.214,.284],[-.086,.01,-.99]];
const hide:Palm=[[-.863,.486,.16],[-.041,.1,-.993]];
const count:Palm=[[-.22,.136,.94],[.315,-.886,.066]];
const down:Palm=[[-.472,-.836,.247],[-.22,-.26,-.89]];
const span:Palm=[[-.282,.078,.91],[-.946,-.044,-.291]];

const waiting:Record<string,Role>={
  baoyu:'guide',yuanchun:'command',qingwen:'guide',daiyu:'listen',
  baochai:'listen',liulaolao:'guide',yuanyang:'listen',wangxifeng:'peer',
  liwan:'listen',miaoyu:'listen',xiangyun:'guide',
};

// The reply starts late enough to read the exchange with the sound off.
// All movements are functions of the playhead, including the pauses.
export function variantGesture(p:Performance,rig:Rig,id:string,t:number){
  const line=variantDialogue(p,id);
  if(!line)return;
  const leads=id===line[0],motion=line[leads?3:4];
  const w=leads?between(t,.057,.956,.201):between(t,.287,.98,.214);
  const u=ease(t,leads?.24:.41,leads?.664:.771);
  const hang=between(t,.293,.812,.124);
  const holdsLot=id==='baoyu'&&p.scene.id==='original80.063.flower-lots';
  const swing=motion==='join'?.392*between(t,.539,1,.129)*Math.sin(.00815*t*p.beat.durationMs):0;
  const clock=motion==='lead'?Math.min(1,1.59*t):motion==='bow'?.168+.911*t:t;
  // Carry the original salute, lantern command and relaxed walking arms
  // across the cut. Only the hand in use leaves its habitual posture.
  pairHands(rig,waiting[id],clock,Math.sin(11*t),0,swing,motion==='lead'||motion==='bow');
  const hand=(side:Side,shape:Palm,x:number,dy:number,z:number,grasp=.143,weight=w)=>{
    if(weight<=0)return;
    const sign=side==='right'?1:-1;
    const y=new Vector3(...shape[0]).normalize().negate(),front=new Vector3(...shape[1]);
    y.x*=sign;front.x*=sign;
    const normal=front.projectOnPlane(y).normalize().negate();
    const tangent=new Vector3().crossVectors(y,normal);
    const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(tangent,y,normal));
    rotation.premultiply(rig.body.getWorldQuaternion(new Quaternion()));
    const arc=shape===hide||shape===down?4*weight*(1-weight):0;
    // Lift the tracing hand past the edge of the palm. Pass over the
    // folded sleeve when bringing a hand to the lips to hide a laugh.
    const cross=shape===down;
    const anchor=new Vector3(x+sign*(cross?.249:.137)*arc,
      rig[side+'Arm'].position.y+dy,z+(cross?-.012:.117)*arc);
    const pole=new Vector3(.64*sign,-1,shape===chest||shape===hide?.18:-.24);
    placeWrist(rig,side,rig.body.localToWorld(anchor),pole,rotation,weight);
    morph(rig[side+'Hand'],'grasp',mix(.265,grasp,weight));
  };
  switch(motion){
    case 'bow':rig.body.rotation.x+=.117*between(t,.151,.764,.241);break;
    case 'listen':
      rig.head.rotation.z-=.05*w;
      if(leads)hand('right',count,.179,-.092+.119*u,.305,.163,between(t,.458,.983,.153));
      break;
    case 'lintel':hand('right',open,.214,.129+.074*u,.315,.127,between(t,.086,.769,.194));break;
    case 'shy':hand('left',chest,-.113,-.166,.208,.36);break;
    case 'trace':{
      // A vertical stroke and two cross strokes over the left palm.
      const v=ease(t,.186,.31);
      const strokes=ease(t,.271,.397)-ease(t,.393,.455)+ease(t,.451,.539);
      hand('left',open,-.086,-.188,.294,.027,between(t,.006,.865,.144));
      hand('right',down,.011+.054*strokes,.009-.023*v-.012*strokes,.319-.012*strokes,.293,between(t,.046,.692,.16));
      break;
    }
    case 'lower':rig.body.rotation.x+=.022*u;break;
    case 'turn':rig.body.rotation.y+=.097*between(t,.008,.636,.244);break;
    case 'start':rig.body.rotation.x-=.026*w;hand('right',chest,.133,-.154,.218,.269);break;
    case 'lean':rig.body.rotation.x+=.084*w;break;
    case 'nod':rig.body.rotation.x+=.052*between(t,.407,.821,.169);break;
    case 'join':rig.body.rotation.x+=.042*between(t,.239,.523,.108);break;
    case 'appeal':
      hand('right',open,.153+.061*u,-.173+.046*u,.325,.038);
      hand('left',open,-.137-.073*u,-.146,.318,.035);
      break;
    case 'hesitate':
      if(holdsLot)rig.head.rotation.z+=.09*hang;
      else hand('right',stop,.183-.063*hang,-.114-.075*u,.279-.058*hang,.21);
      break;
    case 'laugh':case 'cover':{
      const laugh=motion==='laugh';
      rig.body.rotation.x+=(laugh?.101:.033)*w;
      rig.head.rotation.z+=(laugh?.079:.049)*w;
      // Give the moving chin a finger's breadth of room.
      const wrist=rig.body.worldToLocal(rig.head.localToWorld(new Vector3(.109,-.063+(laugh?.012*Math.sin(t*36):0),.176)));
      hand('right',hide,wrist.x,wrist.y-rig.rightArm.position.y,wrist.z,.283);
      break;
    }
    case 'ask':rig.head.rotation.z+=.109*w;hand('right',open,.141,-.163,.304);break;
    case 'deny':rig.head.rotation.z+=.039*w;break;
    case 'self':hand('right',chest,.138,-.092,.179,.247);break;
    case 'settle':rig.body.rotation.x+=.029*w;break;
    case 'shield':hand('right',flat,.182-.099*u,-.209,.332,.057);break;
    case 'one':{
      const slip=p.scene.id.endsWith('flower-lots');
      hand('right',slip?count:id==='yuanyang'?span:stop,.129,id==='yuanyang'?-.116:slip?-.169:-.031,.332,.295);
      break;
    }
    case 'count':{
      const mark=Math.sin(6*Math.PI*ease(t,.161,.751));
      hand('right',count,.22-.167*u,-.109+.032*mark,.296+.015*mark,.275);
      break;
    }
    case 'return':rig.body.rotation.y-=.08*(1-u);break;
    case 'halt':hand('right',stop,.169,-.067,.288+.042*w,.044,between(t,.131,.88,.167));break;
    case 'weigh':hand('right',span,.104,-.157+.107*w-.084*u,.306,.631);break;
    case 'span':
      hand('left',span,-.122-.191*u,-.105,.277,.11);
      hand('right',span,.122+.191*u,-.082,.289,.11);
      break;
    case 'decline':
      rig.body.rotation.x+=.051*(1-u);
      hand('right',stop,.133+.069*Math.sin(t*19),-.092,.293,.029,between(t,.023,.593,.129));
      break;
    case 'host':
      hand('left',chest,-.147,-.081,.189,.237);
      hand('right',open,.139+.138*u,-.107,.363,.057);
      break;
    case 'offer':hand('right',open,.077+.21*u,-.167+.074*hang,.371-.069*u,.02);break;
    case 'erase':
      rig.body.rotation.x+=.069*w;
      hand('right',flat,-.026+.313*u,-.184,.312,.041);
      break;
    case 'raise':rig.head.rotation.z+=.042*w;break;
    case 'order':hand('right',flat,.176+.112*u,.021-.187*u,.367,.109,between(t,.218,.939,.222));break;
    case 'moon':rig.head.rotation.z+=.051*w;break;
    case 'withdraw':hand('right',flat,.137,-.192+.071*u,.36-.157*u,.207,1-ease(t,.446,.927));break;
  }
  // Restore the peony slip's original forearm grip after the resting
  // wrist pose, even on the cuts across to Baochai.
  if(holdsLot){
    rig.leftHand.position.set(0,0,0);
    rig.leftHand.rotation.set(0,-Math.PI/2,0);
    reach(rig,'left',new Vector3(...flowerLot(p,t).point),1);
    morph(rig.leftHand,'grasp',.68);
  }
}
