import {ease,mix,type PoseMark,type XYZ} from './staging';

export const railingShot='original80.034.railing/moment';
export const deliverShot='original80.034.revisit/deliver';
export const examineShot='original80.034.revisit/if-linen-correct';
export const poemShot='original80.034.revisit/inscribe';
export function afterDelivery(id:string){
  return /^original80\.034\.revisit\/if-(message-(ask|care|last)|linen-(correct|pick|new))$/.test(id);
}

export type Folds={position:XYZ;tilt:number;turn:number;lower:number};
export const tableCorner:XYZ=[.035,.815,.449];

// A separate pair from Baoyu, carried in front of the sash. The three
// squares which Chunxian is airing on the railing never leave the rod.
export function carryFolds(mark:PoseMark,t:number):Folds{
  const {x,z,yaw}=mark;
  const lift=.02*ease(t,.35,.566)-.014*ease(t,.71,.94);
  const pace=.012*Math.abs(Math.sin(t*8*8.15))*mark.stride;
  return {position:[x+.326*Math.sin(yaw),.978+lift+pace,z+.326*Math.cos(yaw)],
    turn:yaw+.292,tilt:.225+pace,lower:0};
}

// Stop over the rear of the writing desk. The fingers support the back
// corners while the free edges settle first. The left corner then slips
// out of Qingwen's hand. Daiyu keeps the other one under her fingertips.
export function layFolds(send:PoseMark,t:number):Folds{
  const out=ease(t,.08,.428),toward=ease(t,.53,.776),lower=ease(t,.548,.817);
  const [x,y,z]=tableCorner;
  return {
    position:[mix((send.x+.299*Math.sin(send.yaw))*(1-out),x,toward),
      mix(1.031+.049*out+.008*Math.sin(t*13),y,lower),
      mix(mix(send.z+.299*Math.cos(send.yaw),.206,out),z,toward)],
    turn:0,tilt:.14*(1-lower),lower,
  };
}

// The anchor supplied by the arm rig lies in the palm, behind the pads
// of the fingers. The fingers reach further over the hem as the wrists
// turn down towards the desk.
export function grip(folds:Folds,side:number,pad:number):XYZ{
  const [x,y,z]=folds.position,{turn,tilt,lower}=folds;
  const width=side*(.099+.011*lower);
  const height=side*.006-.004+.013*lower;
  const depth=-.047+pad;
  const w=height*Math.sin(tilt)+depth*Math.cos(tilt);
  return [x+width*Math.cos(turn)+w*Math.sin(turn),y+height*Math.cos(tilt)-depth*Math.sin(tilt),
    z+w*Math.cos(turn)-width*Math.sin(turn)];
}

export function overDesk(giving:boolean,t:number){
  const bend=ease(t,.48,.746);
  return giving?.207*bend*(1-ease(t,.735,.962)):.203*bend;
}
