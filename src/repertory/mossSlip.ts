import {Euler,MathUtils,Mesh,Quaternion,Vector3,type Object3D} from 'three';
import {between,ease,forward,mix} from './staging';
import {morph,reach,type Rig} from './rig';

export const mossShot='original80.040.visit-bamboo/slip';

// Ch. 40, paragraph 4. Hupo reaches out BEFORE the slip. The foot that
// slides ahead comes back underneath Liu first as she gets up unassisted.
const yaw=.858;
const advance=(t:number)=>.695*ease(t,.123,.32);
export function mossMark(id:string,t:number){
  const turn=ease(t,.29,.417),recover=ease(t,.628,.882);
  if(id==='hupo')return forward(-.949,.071,1.895,0,-.125*turn,.059+.608*turn-.534*recover);
  if(id==='jiamu')return forward(1.08,-.101,-1.081,0,-.226*turn,.052+.592*turn-.56*recover);
  const step=advance(t);
  return forward(-.335+step*Math.sin(yaw),-.395+step*Math.cos(yaw),yaw,
    between(t,.123,.32,.056),-.51*(1-turn)+.37*recover,
    -.164*(1-turn)-.43*turn+.502*recover);
}

// Pelvis drop (m), forward lean (rad), then each shoe's pitch and stride
// offset (m). The two heels fold at different rates. The middle three
// keys let the arms absorb the impact, rebound and settle under the load.
export const slipKeys=[
  [0,0,0,0,0,0],
  [.029,.092,.034,.058,.183,-.038],
  [.103,.318,.131,.119,.579,-.112],
  [.25,.718,.513,.093,1.242,-.162],
  [.383,1.043,1.138,-.015,1.821,-.177],
  [.452,1.218,1.715,-.074,2.102,-.162],
  [.413,1.128,1.741,-.069,2.078,-.161],
  [.429,1.159,1.734,-.068,2.069,-.162],
  [.382,1.061,.892,.037,2.056,-.159],
  [.26,.874,.245,.104,1.597,-.157],
  [.159,.641,.041,.07,.937,-.117],
  [.053,.32,0,.021,.212,-.04],
  [0,0,0,0,0,0],
].map(([drop,lean,leftPitch,leftStep,rightPitch,rightStep])=>({drop,lean,leftPitch,leftStep,rightPitch,rightStep}));

export function slipCursor(t:number){
  return ease(t,.265,.315)+4*ease(t,.31,.409)+ease(t,.409,.467)
    +ease(t,.48,.54)+5*ease(t,.55,.873);
}

const shifted=new WeakMap<Object3D,Vector3>();
function original(part:Object3D){
  if(!shifted.has(part))shifted.set(part,part.position.clone());
  return shifted.get(part)!;
}
export function resetSlip(rig:Rig){
  if(!shifted.has(rig.leftLeg))return;
  for(const part of [rig.leftHand,rig.rightHand,rig.leftLeg,rig.rightLeg]){
    const rest=shifted.get(part);
    if(rest)part.position.copy(rest);
  }
}

type Side='left'|'right';
const down=new Vector3(0,-1,0);
const rotation=()=>new Quaternion();

// The streamed hand shares the elbow pivot. Solve to the wrist at a fixed
// point on the moss, then rotate the open palm around that wrist. Keeping
// the elbows out and behind the wrists also gives the cuffs room to fold.
function brace(rig:Rig,root:Object3D,side:Side,drop:number,weight:number,lift:number){
  if(weight<=0)return;
  const sign=side==='left'?-1:1;
  const arm=rig[side+'Arm'],fore=rig[side+'Forearm'],hand=rig[side+'Hand'],body=arm.parent!;
  const wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
  const target=root.localToWorld(new Vector3(.211*sign,drop+.05+lift,side==='left'?.623:.574));
  const ray=body.worldToLocal(target).sub(arm.position);
  const upper=fore.position.length(),lower=wrist.length();
  const d=MathUtils.clamp(ray.length(),Math.abs(upper-lower)+.001,upper+lower-.0001);
  ray.normalize();
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const local=body.getWorldQuaternion(rotation()).invert().multiply(root.getWorldQuaternion(rotation()));
  const pole=new Vector3(sign*.7,.09,-.63).applyQuaternion(local);
  pole.addScaledVector(ray,-ray.dot(pole)).normalize();
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  const lowerQ=rotation().setFromUnitVectors(down,ray.multiplyScalar(d).sub(elbow).normalize());
  const upperQ=rotation().setFromUnitVectors(down,elbow.normalize());
  arm.quaternion.slerp(upperQ,weight);
  fore.quaternion.slerp(upperQ.invert().multiply(lowerQ),weight);
  const spread=rotation().setFromEuler(new Euler(-1.48,sign*.164,0,'YXZ'));
  const absolute=fore.getWorldQuaternion(rotation()).invert().multiply(root.getWorldQuaternion(rotation())).multiply(spread);
  hand.quaternion.slerp(absolute,weight);
  const offset=wrist.clone().sub(wrist.applyQuaternion(hand.quaternion));
  // The quaternion already includes the blend weight. Applying it twice
  // would pull the wrist out of the cuff on the way down and back up.
  hand.position.copy(original(hand)).add(offset);
  morph(hand,'grasp',.025);
}

function shoeStep(first:boolean,t:number){
  const firstStep=first?ease(t,.117,.166):ease(t,.166,.222);
  const secondStep=first?ease(t,.222,.278):ease(t,.278,.32);
  const foot=mix((first?.205:.463)*firstStep,.695,secondStep);
  const lift=4*(firstStep*(1-firstStep)+secondStep*(1-secondStep));
  const cursor=slipCursor(t),i=Math.min(Math.floor(cursor),slipKeys.length-2);
  const from=slipKeys[i],to=slipKeys[i+1];
  const pitch=first?mix(from.leftPitch,to.leftPitch,cursor-i):mix(from.rightPitch,to.rightPitch,cursor-i);
  const step=first?mix(from.leftStep,to.leftStep,cursor-i):mix(from.rightStep,to.rightStep,cursor-i);
  return {pitch,step:foot-advance(t)+step,lift};
}

// Let the ankle carry the panel in its direction of travel. Once she
// bends both knees the crouching poses take over the entire hem.
export function hemSweep(t:number){
  const left=shoeStep(true,t).step,right=shoeStep(false,t).step;
  const weight=(d:number)=>ease(d,.029,.151)*(1-ease(t,.34,.375));
  return [weight(Math.max(left,right)),weight(-Math.min(left,right))];
}

// Each shoe is rigid and has its own pivot under the torso. Track the sole
// in the direction of gravity as the heel rises, then undo the torso hinge.
function plant(rig:Rig,side:Side,t:number,drop:number){
  const leg=rig[side+'Leg'];
  if(!leg)return;
  const body=rig.body,scale=body.parent!.scale.y;
  const {pitch,step,lift}=shoeStep(side==='left',t);
  const rest=original(leg);
  const points=leg.children.find(o=>o instanceof Mesh)?.geometry.attributes.position;
  const c=Math.cos(pitch),s=Math.sin(pitch);
  let sole=Infinity;
  if(points){
    for(let j=0;j<points.count;j++)sole=Math.min(sole,points.getY(j)*c-points.getZ(j)*s);
  }else sole=(.002/scale-rest.y)*c-.156*s/scale;
  const inverse=body.quaternion.clone().invert();
  leg.position.set(rest.x,(drop+.034*lift+.002)/scale-sole,
    step/scale+(rest.y-.066/scale)*s).sub(body.position).applyQuaternion(inverse);
  leg.rotation.set(pitch,0,0);
  leg.quaternion.premultiply(inverse);
}

export function actOnMoss(rig:Rig,root:Object3D,id:string,t:number,drop:number){
  const warning=between(t,.004,.182,.061);
  if(id==='hupo'){
    reach(rig,'right',new Vector3(-.619,1,-.138),warning);
    const alarm=between(t,.341,.769,.146);
    reach(rig,'right',new Vector3(-.519,.858,.169),alarm);
    reach(rig,'left',new Vector3(-.607,.889,.391),alarm);
    morph(rig.rightHand,'grasp',.08+.37*warning);
    return;
  }
  if(id==='jiamu'){
    reach(rig,'left',new Vector3(.768,1.01,.284),between(t,.434,.851,.138));
    return;
  }
  for(const side of ['left','right'] as const){
    plant(rig,side,t,drop);
    const spread=between(t,.248,.381,.055);
    const sign=side==='left'?-1:1;
    const swing=.045*Math.sin((t-.126)*Math.PI*18)*between(t,.123,.32,.036);
    const push=between(t,side==='left'?.588:.613,.884,.11);
    reach(rig,side,rig.body.localToWorld(new Vector3(sign*(.263+.081*push),
      .855-.023*push,.159+.181*push+sign*swing)),1);
    morph(rig[side+'Hand'],'grasp',.2);
    if(side==='left')reach(rig,side,new Vector3(-.566,.942,-.121),warning);
    reach(rig,side,root.localToWorld(new Vector3(sign*.443,drop+.914,.224)),spread);
    const early=side==='left'?.005:0;
    // Bring the wrists up just ahead of the fingers curling back down.
    brace(rig,root,side,drop,between(t,.307+early,.719-early,.075),.036*ease(t,.64-early,.675-early));
  }
  for(const face of [rig.face,rig.brows,rig.lashes]){
    morph(face,'smile',.73*ease(t,.786,.963));
  }
}
