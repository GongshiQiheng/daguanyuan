import {Matrix4,Quaternion,Vector3} from 'three';
import {morph,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';

const palm=new Vector3(.485,.82,-.327).normalize();
function facing(fingers:XYZ,child:boolean){
  const y=new Vector3(...fingers).normalize().negate();
  const z=palm.clone().multiplyScalar(child?-1:1).projectOnPlane(y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z));
}
const offered=facing([.734,-.572,-.273],false);
const received=facing([-.793,.387,-.39],true);

export const towerStep=(child:boolean,t:number)=>ease(t,child?.656:.581,child?.976:.937);

// Her left palm lies over the child's right. Keep the measured wrist
// separation in this shared frame, even as the boy follows half a step
// later. Evaluate both sides independently so render order never matters.
export function claspHands(rig:Rig,child:boolean,t:number){
  const arrive=ease(t,child?.129:.086,child?.335:.301);
  if(!arrive)return;
  const turn=ease(t,.537,.823),walk=towerStep(false,t),follow=towerStep(true,t);
  const take=ease(t,.305,.419);
  // Shorten the span while Ban'er is still closing the gap.
  const trail=between(t,.642,.94,.097);
  const wrist=new Vector3(.493-.089*turn-.176*walk+.025*trail,
    .881+.021*between(t,.297,.864,.254)+.008*Math.sin(18*t)*turn,
    .213-.128*turn-.432*walk-.309*follow+.026*trail);
  wrist.add(child?new Vector3(.044+.033*(1-take),-.023-.046*(1-take),.02):
    new Vector3(-.058,.061,-.019));
  const pole=child?new Vector3(.04,-.78,.63):new Vector3(.11,-.324,1);
  pole.applyQuaternion(rig.body.getWorldQuaternion(new Quaternion()).invert());
  placeWrist(rig,child?'right':'left',wrist,pole,child?received:offered,arrive);
  morph(child?rig.rightHand:rig.leftHand,'grasp',mix(child?.292:.255,child?.471:.58,arrive*take));
}
