import {Euler,Quaternion,Vector3,type Object3D} from 'three';
import {craneFlight,hurledStone,moonMark,stonePickup,stoneRelease,stoneSplash,verseClap} from './craneFlight';
import {morph,reach,type Rig} from './rig';
import {between,ease,mix} from './staging';

const down=new Vector3(0,-1,0),up=new Vector3(0,1,0);
// The closed fingers surround a point 65 mm from the wrist, the anchor
// used by the arm solver. Turn the hand about the wrist, never the elbow.
const stoneGrip=new Quaternion().setFromUnitVectors(new Vector3(.008,-.054,-.034).normalize(),down);
const shifted=new WeakMap<Object3D,Vector3>();
function turnHand(hand:Object3D,fore:Object3D,q:Quaternion,weight:number){
  if(weight<=0)return;
  if(!shifted.has(hand))shifted.set(hand,hand.position.clone());
  const pivot=new Vector3(0,fore.userData.handAnchorY+.065,0);
  hand.quaternion.slerp(q,weight);
  hand.position.copy(pivot).sub(pivot.applyQuaternion(hand.quaternion));
}
export function resetPoemHands(rig:Rig){
  for(const hand of [rig.leftHand,rig.rightHand]){
    const rest=shifted.get(hand);
    if(rest)hand.position.copy(rest);
  }
}

// Leave room between the sleeves while she bends. The right arm then
// follows the same pebble target used by the prop and the contact solver.
export function poemArms(rig:Rig,beat:string,id:string,t:number,waterY?:number){
  const left=id==='daiyu';
  const bend=beat==='water'&&!left?between(t,.069,.448,.169):0;
  const recoil=beat==='crane'&&left?between(t,.033,.256,.067):0;
  for(const s of [-1,1]){
    const side=s<0?'left':'right';
    const x=s*(.123+(s<0?.153:.212)*bend+.054*recoil);
    const y=rig[side+'Arm'].position.y-.366+(s<0?.016:.102)*bend+.089*recoil+(s<0?0:.043);
    const p=rig.body.localToWorld(new Vector3(x,y,.214+(s<0?-.165:.101)*bend+.028*recoil));
    reach(rig,side,p,1);
    morph(rig[side+'Hand'],'grasp',.229);
  }
  if(beat==='water'&&left){
    const point=between(t,.047,.522,.158);
    const shadow=new Vector3(...hurledStone(stoneSplash,waterY));
    const shoulder=rig.rightArm.getWorldPosition(new Vector3());
    const ray=shadow.sub(shoulder).normalize();
    reach(rig,'right',shoulder.addScaledVector(ray,.5),point);
    morph(rig.rightHand,'grasp',.229-.196*point);
  }
}

export function poemHands(rig:Rig,beat:string,id:string,t:number){
  if(id!=='xiangyun')return;
  if(beat==='water'){
    const carry=ease(t,.112,stonePickup)*(1-ease(t,stoneRelease,.592));
    const wrist=new Quaternion().setFromAxisAngle(up,.792+1.04*ease(t,.29,.46)).multiply(stoneGrip);
    turnHand(rig.rightHand,rig.rightForearm,wrist,carry);
    const close=ease(t,.112,stonePickup)*(1-ease(t,stoneRelease-.012,stoneRelease+.009));
    morph(rig.rightHand,'grasp',.229+.721*close-.187*between(t,stoneRelease-.004,.641,.022));
  }
  if(beat!=='verse')return;
  // One brief clap after the line, followed by a quieter response.
  const dt=t-verseClap;
  const lift=between(dt,-.127,.159,.081);
  if(!lift)return;
  const hit=between(dt,-.049,.053,.049);
  for(const s of [-1,1]){
    const side=s<0?'left':'right',fore=rig[side+'Forearm'],hand=rig[side+'Hand'];
    const palm=rig.body.localToWorld(new Vector3(s*mix(.192,.0201,hit),
      1.207+s*.031,.343+.054*hit-s*.021));
    reach(rig,side,palm,lift);
    const open=new Quaternion().setFromEuler(new Euler(-Math.PI/2-.88+.077*s,
      s*(Math.PI/2+.135),-.275*s,'XZY'));
    const local=fore.getWorldQuaternion(new Quaternion()).invert()
      .multiply(rig.body.getWorldQuaternion(new Quaternion())).multiply(open);
    turnHand(hand,fore,local,lift);
    morph(hand,'grasp',mix(.229,.018,lift));
  }
}

// Interpolate directions around the viewer. Sliding a target through the
// narrow space between the two readers would whip the eyes across the face.
function turn(from:Vector3,to:Vector3,amount:number,viewer:Vector3){
  if(amount===0)return from;
  if(amount===1)return to;
  from.sub(viewer);to.sub(viewer);
  const distance=mix(from.length(),to.length(),amount);
  return from.normalize().applyQuaternion(new Quaternion().slerp(
    new Quaternion().setFromUnitVectors(from,to.normalize()),amount)).multiplyScalar(distance).add(viewer);
}

export function poemFocus(beat:string,id:string,t:number,viewer:Vector3,waterY?:number){
  const left=id==='daiyu';
  const other=moonMark(beat,left?'xiangyun':'daiyu',t);
  const partner=new Vector3(other.x+.08*Math.sin(other.yaw),left?1.41:1.376,other.z+.08*Math.cos(other.yaw));
  const pool=new Vector3(...hurledStone(stoneSplash,waterY));
  if(beat==='water'){
    if(left)return turn(partner,pool,ease(t,.02,.304),viewer);
    const look=between(t,.071,.427,.119);
    return turn(pool,new Vector3(...hurledStone(0)),look,viewer);
  }
  const p=craneFlight(beat==='crane'?t:1,waterY);
  const bird=new Vector3(p.x,p.y,p.z);
  if(beat==='crane')return turn(pool,bird,ease(t,.003,.08),viewer);
  const reply=turn(bird,partner,left?ease(t,.007,.107):ease(t,.013,.308),viewer);
  if(!left)return reply;
  return turn(reply,new Vector3(1.43,3.07,-1.218),between(t,.14,.601,.117),viewer);
}

// Preserve the silence while Daiyu looks up, then let Xiangyun's
// appreciation turn to concern only after the two lines are complete.
export function moonExpression(beat:string,id:string,t:number){
  const left=id==='daiyu';
  const smile=beat==='water'?(left?.09:.34)*(1-ease(t,.398,.689)):
    beat==='crane'?ease(t,.246,.427)*(left?.42:.563):
    left?.42-.341*between(t,.102,.544,.102)+.134*between(t,.507,.886,.118):
      .563+.164*between(t,.711,.846,.039)-.543*ease(t,.812,.948);
  const voice=beat==='water'?(left?between(t,.019,.211,.052):0):
    beat==='crane'?(left?between(t,.265,.421,.047):between(t,.49,.958,.091)):
      left?between(t,.012,.14,.034)+between(t,.524,.696,.048):
        between(t,.175,.325,.053)+between(t,.807,.984,.057);
  const surprise=beat==='crane'&&left?.621*between(t,.018,.282,.082):0;
  const sorrow=beat==='verse'&&!left?.417*ease(t,.839,.969):0;
  return {voice,smile,sorrow,surprise};
}
