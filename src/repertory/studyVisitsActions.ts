import {Euler,MathUtils,Quaternion,Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,ease,forward,mix,type Lens,type XYZ} from './staging';
import {basketAt,basketShot,hook,handleHeight,studyAngle} from './studyVisitsCamera';
import {titleShot} from './studyVisitsPen';
import {brushHold} from './movement';
import {placeWrist} from './visitBambooHands';

const turn=(t:number)=>ease(t,.732,.929);

export function studyMark(p:Performance,a:RepertoryActor,t:number){
  if(p.id===titleShot&&a.id==='baoyu')return forward(-.047,.262,-.09,0,-.024,.342);
  if(p.id!==basketShot)return;
  if(a.id==='yinger')return forward(-.753,-.055,.874);
  if(a.id==='zijuan')return forward(.839,-.031,-.827+1.387*turn(t));
  return forward(.012,-.168,.047);
}

type Hold={side:'left'|'right';x:number;weight:number};
export function basketHolds(id:string,t:number):Hold[]{
  if(id==='yinger')return [{side:'right',x:-.079,weight:1-ease(t,.239,.341)}];
  if(id==='daiyu')return [
    {side:'left',x:.052-.126*ease(t,.303,.418),weight:between(t,.086,.603,.139)},
    {side:'right',x:.075-.135*ease(t,.506,.626),weight:between(t,.327,.826,.132)},
  ];
  if(id==='zijuan')return [
    {side:'left',x:.079-.148*ease(t,.724,.821),weight:ease(t,.551,.685)*(1-ease(t,.829,.997))},
    {side:'right',x:.088,weight:ease(t,.712,.828)},
  ];
  return [];
}

function glance(rig:Rig,point:XYZ,tilt:number,weight=1){
  const {head,eyes}=rig;
  const target=new Vector3(...point);
  const {x,y,z}=head.parent!.worldToLocal(target.clone()).sub(head.position);
  const pitch=Math.atan2(.042-y,Math.hypot(x,z)),rest=head.quaternion.clone();
  head.rotation.set(MathUtils.clamp(.727*pitch,-.359,.389),MathUtils.clamp(.807*Math.atan2(x,z),-.723,.723),tilt,'YXZ');
  head.quaternion.slerp(rest,1-weight);
  const aim=eyes.worldToLocal(target);
  for(const eye of [rig.leftEye,rig.rightEye]){
    const v=aim.clone().sub(eye.position);
    eye.rotation.set(mix(eye.rotation.x,MathUtils.clamp(Math.atan2(-v.y,Math.hypot(v.x,v.z)),-.147,.278),weight),
      mix(eye.rotation.y,MathUtils.clamp(Math.atan2(v.x,v.z),-.211,.211),weight),0);
  }
}
const blend=(a:XYZ,b:XYZ,w:number):XYZ=>[mix(a[0],b[0],w),mix(a[1],b[1],w),mix(a[2],b[2],w)];

function offer(rig:Rig,id:string,t:number){
  const [x,y,z]=basketAt(t);
  const show=between(t,.179,.733,.183),ask=ease(t,.568,.767);
  const maid=id==='yinger',owner=id==='daiyu';
  const praise=between(t,.281,.74,.186);
  rig.body.rotation.y=maid?.328*show:owner?-.474+.607*ease(t,.257,.484)+.481*ask:.09-.167*show;
  rig.body.rotation.x=maid?.035*show:owner?.046*praise:.056*between(t,.523,.88,.157);
  const focus:XYZ=[x,y+.216+.063*praise,z];
  const dy:XYZ=[-.069+.164*ease(t,.224,.708),1.409+.033*ask,-.086+.087*praise-.052*ask];
  const zj:XYZ=[.686+.177*turn(t),1.387+.056*turn(t),.072-.062*turn(t)];
  const guide=ease(t,.718,.911);
  const arc:XYZ=[mix(.354,1.083,guide),mix(1.102,hook[1],guide),.148+.319*Math.sin(Math.PI*guide)];
  const target=maid?blend(focus,dy,ease(t,.208,.406)):
    owner?blend(focus,zj,between(t,.564,.966,.174)):
    blend(dy,blend(focus,arc,ease(t,.623,.742)),ease(t,.357,.579));
  glance(rig,target,owner?-.073*praise:.017);
  for(const part of [rig.face,rig.lashes,rig.brows]){
    morph(part,'smile',maid?.395*between(t,.091,.883,.167):owner?.372*praise:.201*ask);
  }
  const shoulder=rig.leftArm.position.y;
  const rest=(side:'left'|'right',s:number)=>{
    reach(rig,side,rig.body.localToWorld(new Vector3(s*.141,shoulder-.397,.168)),1);
    morph(rig[side+'Hand'],'grasp',.242);
  };
  rest('left',-1);rest('right',1);
  // Turn the knuckles with the arch, then clear the blossoms on the
  // withdrawal. Each incoming hand closes before its partner lets go.
  for(const {side,x:at,weight} of basketHolds(id,t)){
    const s=side==='left'?-1:1;
    const hand=rig[side+'Hand'],fore=rig[side+'Forearm'];
    const slope=-.17*at/(.124*.124*Math.sqrt(1-(at/.124)**2));
    const raise=!maid&&!owner&&side==='right';
    const gather=raise?1-ease(t,.836,.922):0;
    const grip=new Quaternion().setFromEuler(new Euler(-1.793+.223*gather,-.735*gather,Math.atan(slope)*.829,'YZX'));
    const offset=pinch.clone().multiplyScalar(maid?.952:owner?1:.987).applyQuaternion(grip);
    const point=new Vector3(x+at,y+handleHeight(at),z).sub(offset);
    const from=fore.localToWorld(new Vector3(0,fore.userData.handAnchorY+.065,0));
    const wrist=from.lerp(point,weight);
    const lift=Math.sin(Math.PI*weight);
    wrist.y+=.041*lift;
    wrist.z-=.036*lift;
    if(owner&&side==='left'&&t>.464)wrist.x-=.071*lift;
    if(!maid&&!owner&&side==='left'&&t>.829){
      wrist.x-=.206*Math.pow(lift,.768);wrist.y-=.082*lift;wrist.z+=.193*lift;
    }
    const orient=hand.getWorldQuaternion(new Quaternion()).slerp(grip,weight);
    placeWrist(rig,side,wrist,new Vector3(s*mix(.288,.745,weight),-1,-.22),orient);
    const open=raise?ease(t,.977,1):0;
    morph(hand,'grasp',mix(.242,.921-.15*open,weight));
  }
}

// The midpoint used by the standard desk gesture is inside the palm.
// For the over-shoulder close-up, align the brush with the passage between
// thumb and index finger, then solve both elbows from the actual wrists.
export const pinch=new Vector3(0,-.093,-.019);
const across=new Quaternion().setFromEuler(new Euler(-Math.PI/2,0,-Math.PI/2,'ZXY'));
const axis=new Vector3(-1,.3,.2).normalize().applyQuaternion(across);
const shaft=new Vector3(0,1,0).applyEuler(new Euler(.036,0,-.176));
const holdPen=new Quaternion().setFromUnitVectors(axis,shaft).multiply(across);
const flat=new Quaternion().setFromEuler(new Euler(-1.406,0,.403,'ZXY'));
function writeTitle(rig:Rig,p:Performance,t:number){
  const right=new Vector3(...brushHold(p,t)).sub(pinch.clone().applyQuaternion(holdPen));
  placeWrist(rig,'right',right,new Vector3(1.18,-1,-.32),holdPen);
  morph(rig.rightHand,'grasp',.93);
  placeWrist(rig,'left',new Vector3(-.127,.828,.568),new Vector3(-1,-1,-.337),flat);
  morph(rig.leftHand,'grasp',.21);
}

export function studyAct(rig:Rig,p:Performance,id:string,t:number){
  if(p.id===basketShot)return offer(rig,id,t);
  if(p.id!==titleShot)return;
  if(id==='baoyu')return writeTitle(rig,p,t);
  const page:XYZ=[.164,.784,.745];
  if(id==='daiyu'){
    // His writing posture brings the eyes well ahead of a standing
    // speaker's mark. Follow his face, then the page and Baochai's reply.
    const reading=blend([-.026,1.384,.616],page,ease(t,.23,.369));
    const reply=blend(reading,[.847,1.488,-.141],ease(t,.66,.793));
    glance(rig,reply,-.041,between(t,.018,.931,.089));
  }else if(id==='baochai'){
    glance(rig,blend(page,[-.856,1.437,-.102],ease(t,.608,.779)),-.044);
    const present=between(t,.7,.987,.139);
    reach(rig,'right',rig.body.localToWorld(new Vector3(.106,.86+.137*present,.177+.104*present)),1);
  }
}

export function studyFrame(p:Performance,t:number,lens:Lens,aspect:number){
  if(lens!=='director'||p.id!==titleShot&&p.id!==basketShot)return;
  // viewAt applies its own portrait correction in the replay theatre.
  return studyAngle(p.id,t,Math.max(1.57,aspect));
}
