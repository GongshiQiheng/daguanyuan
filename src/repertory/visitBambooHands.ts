import {MathUtils,Matrix4,Quaternion,Vector3,type Object3D} from 'three';
import {morph,reach,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {booksShot,drapeGrip,drapePoint,gauzeShot,nameShot,silkPoint,trayAt,trayRadius} from './visitBambooMoves';

const relaxed=new WeakMap<Object3D,Vector3>();
export function resetStudyHands(rig:Rig){
  for(const hand of [rig.leftHand,rig.rightHand]){
    const rest=relaxed.get(hand);
    if(rest)hand.position.copy(rest);
  }
}
function pivotHand(hand:Object3D,pivot:Vector3){
  if(!relaxed.has(hand))relaxed.set(hand,hand.position.clone());
  hand.position.copy(pivot).sub(pivot.applyQuaternion(hand.quaternion));
}

// The hand mesh is mounted at the elbow. Aim the open fingers towards
// Daiyu by turning about the actual wrist, leaving the cuff in place.
function indicate(rig:Rig,weight:number){
  if(!weight)return;
  const {rightForearm:fore,rightHand:hand}=rig;
  const pivot=new Vector3(0,fore.userData.handAnchorY+.065,0);
  const aim=fore.worldToLocal(new Vector3(-.95,1.391,-.08)).sub(pivot).normalize();
  const delta=new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),aim);
  hand.quaternion.premultiply(new Quaternion().slerp(delta,weight));
  pivotHand(hand,pivot);
}

// Solve a wrist and a palm orientation independently for the tray and
// for the clasp on the tower steps. The elbow pole is in body space.
const down=new Vector3(0,-1,0);
export function placeWrist(rig:Rig,side:'left'|'right',grip:Vector3,pole:Vector3,orientation:Quaternion,weight=1){
  const arm=rig[side+'Arm'],fore=rig[side+'Forearm'],hand=rig[side+'Hand'];
  const wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
  const delta=arm.parent!.worldToLocal(grip).sub(arm.position);
  const upper=fore.position.length(),lower=wrist.length();
  const distance=MathUtils.clamp(delta.length(),Math.abs(upper-lower)+.001,upper+lower-.0001);
  const axis=delta.normalize(),along=(upper*upper-lower*lower+distance*distance)/(2*distance);
  pole.projectOnPlane(axis).normalize();
  const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(upper*upper-along*along));
  const lowerQ=new Quaternion().setFromUnitVectors(down,axis.multiplyScalar(distance).sub(elbow).normalize());
  const upperQ=new Quaternion().setFromUnitVectors(down,elbow.normalize());
  const handQ=arm.parent!.getWorldQuaternion(new Quaternion()).multiply(lowerQ).invert().multiply(orientation);
  arm.quaternion.slerp(upperQ,weight);
  fore.quaternion.slerp(upperQ.invert().multiply(lowerQ),weight);
  hand.quaternion.slerp(handQ,weight);
  pivotHand(hand,wrist);
}

function supportTea(rig:Rig,side:'left'|'right',tray:XYZ){
  const sign=side==='left'?-1:1;
  const [x,y,z]=tray;
  const grip=new Vector3(x+sign*(trayRadius-.019),y-.04465,z-.125);
  // Open the nearer arm to the side. Keep the far cuff behind the tray.
  const pole=side==='left'?new Vector3(-.31,-1,-.24):new Vector3(1.32,-1,.081);
  const back=new Vector3(sign*.579,0,-.816).normalize();
  const surface=new Matrix4().makeBasis(back.clone().cross(down),back,down);
  placeWrist(rig,side,grip,pole,new Quaternion().setFromRotationMatrix(surface));
  morph(rig[side+'Hand'],'grasp',.267);
}

export function bambooHands(rig:Rig,shot:string,id:string,t:number){
  const place=(side:'left'|'right',point:XYZ,curl:number,weight=1)=>{
    if(!weight)return;
    reach(rig,side,new Vector3(...point),weight);
    const hand=rig[side+'Hand'];
    morph(hand,'grasp',mix(.256,curl,weight));
  };
  if(shot===booksShot){
    if(id==='zijuan'){
      const [x,y,z]=drapePoint(0,drapeGrip,t);
      const turn=between(t,.26,.761,.162);
      place('right',[x-.021-.009*turn,y,z-.011-.008*turn],.792);
    }
    if(id==='daiyu'){
      const tray=trayAt(t);
      supportTea(rig,'left',tray);
      supportTea(rig,'right',tray);
    }
  }
  if(shot===nameShot&&id==='jiamu'){
    const point=between(t,.118,.793,.219);
    place('right',[.559,1.271+.034*point,.119],.086,point);
    indicate(rig,between(t,.202,.742,.149));
  }
  if(shot===gauzeShot){
    if(id==='wangxifeng'){
      for(const side of ['left','right'] as const){
        const [x,y,z]=silkPoint(side==='left'?0:1,0,t);
        place(side,[x,y-.017,z-.009],.918);
      }
    }
    if(id==='jiamu'){
      const touch=between(t,.291,.917,.215);
      const [x,y,z]=silkPoint(0,.429,t);
      place('right',[x-.021,y+.021*ease(t,.497,.64),z],.612,touch);
    }
  }
}
