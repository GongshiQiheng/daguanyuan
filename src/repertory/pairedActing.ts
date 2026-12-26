import {MathUtils,Matrix4,Quaternion,Vector3} from 'three';
import type {Performance} from './director';
import {morph,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';
import {stillFeet} from './listening';
import {leadGesture} from './festivalActions';
import {swingHem} from './pairedCostume';

// Only the empty hands on these marks. The second naming beat has a
// precisely fitted stroke of the beard. Leave that hand and the
// director's nod on the original track.
export type Role='father'|'answer'|'stream'|'host'|'guest'|'peer'|'tell'|'listen'|'warn'|'report'|'guide'|'command';
const parts:Record<string,Record<string,Role>>={
  'original80.017.naming-path/moment':{jiazheng:'father',baoyu:'answer'},
  'original80.017.revisit/moment':{baoyu:'stream'},
  'original80.018.guide/lead':{baoyu:'guide',yuanchun:'command'},
  'original80.018.guide/lights':{baoyu:'guide',yuanchun:'command'},
  'original80.001.midautumn/invite':{zhenshiyin:'host',jiayucun:'guest'},
  'original80.002.revisit/moment':{lengzixing:'tell',jiayucun:'listen'},
  'original80.004.lost-name/moment':{menzi:'report',jiayucun:'listen'},
  'original80.007.school/moment':{baoyu:'peer',qinzhong:'guest'},
  'original80.013.advice/moment':{baoyu:'report',jiazhen:'listen'},
  'original80.033.accusation/halt':{jiazheng:'warn',jiahuan:'report'},
  'original80.033.second-gate/ask-page':{mingyan:'report'},
  'original80.066.promise-question/ask':{liuxianglian:'tell',baoyu:'listen'},
  'original80.066.promise-question/doubt':{liuxianglian:'listen',baoyu:'tell'},
};

export function pairedRole(score:Performance,id:string) {
  if(score.side||score.visible.length!==2)return;
  return parts[score.id]?.[id];
}

const {clamp}=MathUtils;
const up=new Vector3(0,1,0);
type Pose=[wrist:XYZ,tip:XYZ,palm:XYZ,curl:number];
type Side='left'|'right';
const hang:Pose=[[.226,-.487,.07],[-.069,-.98,.153],[-1,.14,.23],.26];
const back:Pose=[[.118,-.39,-.177],[-.82,-.56,.07],[-.16,-.08,1],.31];
const across:Pose=[[-.117,-.295,.236],[.86,-.39,.26],[.16,-.06,-1],.381];
const show:Pose=[[-.269,-.038,.397],[-.585,.413,.718],[.04,.94,-.28],.091];
const invite:Pose=[[.191,-.168,.354],[-.38,.28,.89],[-.46,.91,-.38],.151];
const aside:Pose=[[.117,-.258,.282],[-.87,-.31,.24],[-.17,-.42,-1],.322];
const force:Pose=[[.19,-.109,.385],[-.34,.067,.92],[-.63,-.86,-.06],.23];
const orderWay:Pose=[[-.077,-.101,.357],[-.61,.219,.79],[-.15,.93,-.13],.085];

/** All points are authoring-space metres from the shoulder line. Aim the
 * whole hand from the wrist instead of hanging it from the elbow axis. */
function hand(rig:Rig,side:Side,a:Pose,b:Pose,u:number,breath:number,lift=0,sweep=.044,swing=0){
  const sign=side==='left'?-1:1;
  const point=new Vector3(...a[0]);
  const tip=new Vector3(...a[1]);
  const palm=new Vector3(...a[2]);
  if(side==='left'&&a===hang){
    point.x*=-1;tip.x*=-1;palm.x*=-1;
  }
  const arc=u*(1-u)*4;
  point.lerp(new Vector3(...b[0]),u);
  point.x+=sign*arc*sweep;
  point.y+=rig[side+'Arm'].position.y+.003*breath+lift;
  point.z+=.064*arc+sign*swing;
  tip.lerp(new Vector3(...b[1]),u);
  palm.lerp(new Vector3(...b[2]),u);
  const y=tip.normalize().negate(),z=palm.projectOnPlane(y).normalize().negate();
  const x=new Vector3().crossVectors(y,z);
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
  rotation.premultiply(rig.body.getWorldQuaternion(new Quaternion()));
  const bent=b===cover||b===fist?u:0;
  const loose=a===hang?1-ease(u,.025,.44):0;
  const pole=new Vector3(sign*(.48+.69*bent-.287*loose),-1,a===back?.124:-.23+.46*bent-.169*loose);
  placeWrist(rig,side,rig.body.localToWorld(point),pole,rotation);
  morph(rig[side+'Hand'],'grasp',mix(a[3],b[3],u));
}

// These GLBs face +Z. Their side names are screen-relative, so the
// performer's left palm is on the +X bone. Let it cover the right fist.
const cover:Pose=[[.105,-.171,.339],[-.94,-.127,.126],[-.11,-.78,-.65],.308];
const fist:Pose=[[-.087,-.221,.287],[.87,-.19,.31],[.21,-.35,-.91],.955];
function salute(rig:Rig,amount:number,lift:number,breath:number){
  hand(rig,'right',hang,cover,amount,breath,lift+.193*amount*(1-amount),.064);
  hand(rig,'left',hang,fist,amount,breath,lift,.054);
}

export function pairHands(rig:Rig,role:Role,t:number,breath:number,gesture:number,stride=0,order=false){
  const rise=between(t,.018,.393,.149),settle=ease(t,.23,.454);
  switch(role){
    // Use the same order, bow and walking marks as the lantern sequence.
    // Rest the unused arm, including on either side of the cut to walking.
    case 'guide':
      if(order){
        const bow=leadGesture(true,t);
        salute(rig,bow,-.057*bow,breath);
      }else{
        hand(rig,'left',hang,hang,0,breath,0,0,.065*stride);
        hand(rig,'right',hang,hang,0,breath,0,0,.065*stride);
      }
      break;
    case 'command':{
      const point=order?leadGesture(false,t):0;
      hand(rig,'left',across,across,0,breath,-.016-.036*point);
      hand(rig,'right',aside,orderWay,point,breath,.004+.032*point);
      break;
    }
    case 'father':
    case 'warn':{
      // One hand behind the robe, the other indicating the opening in the
      // rock. Collect it at the waist as the answer begins.
      const point=role==='father'?rise:gesture*.8;
      hand(rig,'right',back,back,0,breath,.017*settle);
      hand(rig,'left',across,show,point,breath,-.044*(1-settle)+.021*between(t,.71,.958,.111));
      break;
    }
    case 'answer':
    case 'stream':
    case 'guest':{
      const lift=role==='answer'?between(t,.259,.972,.152):
        role==='stream'?between(t,.102,.813,.181):between(t,.36,.976,.167);
      const hold=role==='answer'?between(t,.456,.819,.174):between(t,.484,.831,.17);
      salute(rig,lift,.034*hold-.022*between(t,.308,.529,.095),breath);
      break;
    }
    case 'report':
      salute(rig,1,.04*gesture,breath);
      break;
    case 'listen':
      hand(rig,'left',across,across,0,breath,.026*between(t,.36,.812,.211));
      hand(rig,'right',hang,aside,.084*between(t,.29,.893,.245),breath);
      break;
    default:{
      const accent=gesture*(role==='peer'?.77:.88)*(1-.42*between(t,.473,.712,.12));
      hand(rig,'left',hang,across,role==='peer'?.12:.93,breath);
      hand(rig,'right',aside,role==='tell'?force:invite,accent,breath);
    }
  }
}

export const grounded=(role:Role)=>role!=='guide'&&role!=='command';

export function pairBody(rig:Rig,role:Role,t:number,breath:number,gesture:number){
  const {body}=rig;
  const rise=between(t,.025,.39,.151),bow=between(t,.308,.564,.114);
  let lean=.012,turn=0,roll=.008*breath;
  if(role==='guide'){
    lean=.121*leadGesture(true,t);
  }else if(role==='command'){
    turn=-.086*leadGesture(false,t);
    lean=.006;
  }else if(role==='father'){
    lean+=.022*rise+.029*between(t,.694,.944,.118);
    turn=-.064-.363*rise;
    roll+=.029-.035*rise;
  }else if(role==='answer'||role==='stream'){
    const listen=between(t,.078,.392,.13);
    lean+=.036+.095*bow-.044*listen;
    turn=.067+.278*listen+.086*gesture;
    roll+=-.018+.039*listen+.026*bow;
  }else if(role==='guest'||role==='report'){
    lean+=.076*between(t,.372,.822,.181);
    turn=.057*gesture;
  }else{
    lean+=.047*gesture;
    turn=-.091*gesture;
    roll+=.022*gesture;
  }
  // Pivot at the sash. The soft hem and the two planted shoes are
  // counter-rotated separately after footwork has reset its transforms.
  const waist=rig.leftArm.position.y*.736;
  body.rotation.x+=lean;
  body.rotation.y+=turn;
  body.rotation.z=roll;
  body.position.set(0,-waist,0).applyQuaternion(body.quaternion);
  body.position.y+=waist;
}

const balanced=new WeakSet<Rig>();
export function resetBalance(rig:Rig){
  if(balanced.delete(rig)){
    rig.skirt.rotation.set(0,0,0);
    rig.skirt.position.set(0,0,0);
  }
}

export function pairBalance(rig:Rig,stance:number,planted:boolean){
  const {body,skirt}=rig;
  balanced.add(rig);
  if(!planted){
    swingHem(skirt,rig.leftArm.position.y);
    return;
  }
  const inverse=body.quaternion.clone().invert();
  const shift=body.position.clone().applyQuaternion(inverse);
  stillFeet(rig,stance);
  for(const leg of [rig.leftLeg,rig.rightLeg])leg.position.sub(shift);
  // Keep the upper skirt tucked under the belt. Let a fraction of the
  // turn reach the pleats instead of tilting the hem through the floor.
  const twist=new Quaternion().setFromAxisAngle(up,stance+.54*(body.rotation.y-stance));
  skirt.quaternion.copy(inverse).multiply(twist);
  skirt.position.copy(shift).negate();
  if(!skirt.children.length)skirt.position.set(0,0,0);
}

/** The father first indicates the stone. The son's eyes move to it before
 * his head follows, dip with his hands and return to his father's face. */
export function namingGaze(rig:Rig,role:Role,t:number,breath:number){
  const boy=role==='answer';
  if(!boy&&role!=='father')return;
  const {head}=rig;
  const look=boy?between(t,.079,.406,.119):between(t,.026,.358,.124);
  const eyes=boy?between(t,.058,.357,.088):between(t,.014,.303,.086);
  const bow=boy?between(t,.311,.549,.106):0;
  const nod=boy?between(t,.772,.983,.087):0;
  const waiting=1-ease(t,.34,.462);
  if(boy){
    const listen=1-ease(t,.056,.23);
    head.rotation.set(.06*listen+.174*bow-.226*look-.051+.143*nod+.012*breath,
      .366+.314*look-.094*bow+.012*breath,-.046+.067*bow,'YXZ');
  }else{
    head.rotation.y=mix(mix(head.rotation.y,-.306,waiting),-.676,look);
    head.rotation.x=mix(head.rotation.x,-.216+.017*breath,look);
    head.rotation.z+=.043*look;
  }
  for(const eye of [rig.leftEye,rig.rightEye]){
    const aim=boy?.096+.079*eyes-.022*breath:mix(mix(eye.rotation.y,-.085,waiting),-.173,eyes);
    eye.rotation.y=clamp(aim,-.195,.195);
    eye.rotation.x=boy?clamp(.098*bow+.033*nod-.108*eyes,-.147,.203):mix(eye.rotation.x,-.099,eyes);
  }
}
