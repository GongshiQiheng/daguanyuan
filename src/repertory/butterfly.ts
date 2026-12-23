import {Euler,Matrix4,Quaternion,Vector3,type Object3D} from 'three';
import type {Performance} from './director';
import {morph,type Rig} from './rig';
import {between,clamp,ease,type XYZ} from './staging';

export const butterflyShot='original80.027.butterflies/chase';

// Chapter 27, paragraph 4. Two jade butterflies take turns dipping low.
// Coordinates are metres on the stage, before the courtyard transform.
// Keep the paths independent of the camera, the actor rig and playback FPS.
type Key=[number,...XYZ];
const flights:Key[][]=[
  [[0,-1.264,1.618,.917],[.104,-1.029,1.731,.901],
   [.194,-.844,1.398,.889],[.256,-.917,1.016,.954],
   [.299,-.841,.861,.889],[.327,-.633,.875,.721],
   [.402,-.424,1.372,.639],[.499,-.206,1.947,.982],
   [.572,.102,1.465,1.337],[.663,.339,1.64,1.158],
   [.747,.684,1.524,1.039],[.834,.953,1.71,1.169],
   [.926,1.18,1.641,1.108],[1,1.472,1.866,1.172]],
  [[0,-.918,1.264,1.517],[.093,-.655,1.446,1.654],
   [.191,-.456,1.736,1.639],[.28,-.266,1.439,1.522],
   [.364,-.166,1.573,1.704],[.436,.009,1.361,1.457],
   [.501,.189,1.282,.953],[.582,.156,1.467,.583],
   [.632,.096,1.098,.512],[.67,.16,.857,.404],
   [.704,.35,.916,.329],[.773,.724,1.442,.435],
   [.848,.944,1.615,.437],[.931,1.125,1.778,.352],
   [1,1.336,1.66,.286]],
];

// Cubic Hermite segments. Match the velocity at each nonuniform key,
// especially where the nearer insect darts sideways out of the fan's path.
export function butterflyAt(t:number,index:number):XYZ{
  const keys=flights[index];
  let i=0;
  while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],prev=keys[i-1]??a,next=keys[i+2]??b;
  const span=b[0]-a[0],u=clamp((t-a[0])/span),weight=u*u*(3-2*u);
  const from=u*(1-u)**2*span/(b[0]-prev[0]),to=-u*u*(1-u)*span/(next[0]-a[0]);
  const axis=(k:number)=>(1-weight)*a[k]+weight*b[k]+from*(b[k]-prev[k])+to*(next[k]-a[k]);
  return [axis(1),axis(2),axis(3)];
}

export function butterflyFocus(t:number){
  return new Vector3(...butterflyAt(t,0)).lerp(new Vector3(...butterflyAt(t,1)),ease(t,.406,.523));
}

// Axis through the curled fingers on both streamed hands. The leaf faces
// outward when carried and turns down with the forearm on the stroke.
const shaft=new Vector3(-1,-.438,.296).normalize();
const normal=new Vector3(0,-1,-.66).projectOnPlane(shaft).normalize();
const handle=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3().crossVectors(shaft,normal),shaft,normal));
const wristRest=new WeakMap<Object3D,Vector3>();
export function resetFanWrist(rig:Rig){
  const rest=wristRest.get(rig.rightHand);
  if(rest)rig.rightHand.position.copy(rest);
}

export function chaseButterflies(rig:Rig,root:Object3D,fan:Object3D,t:number){
  const {rightArm:arm,rightForearm:fore,rightHand:hand,body}=rig;
  const up=between(t,.082,.434,.125)+between(t,.473,.801,.114);
  const first=ease(t,.258,.332)*(1-ease(t,.359,.54));
  const second=ease(t,.628,.7)*(1-ease(t,.717,.929));
  const sweep=first+second,high=up*(1-sweep),finish=ease(t,.712,.844);
  body.rotation.x=.028+.065*sweep;
  body.rotation.y=body.rotation.y*.44+.062*high-.137*sweep-.074*finish;
  body.rotation.z*=1-ease(t,.84,.985);
  rig.leftArm.rotation.set(-.19+.39*sweep,0,-.154-.214*sweep);
  rig.leftForearm.rotation.set(-.65+.346*sweep,0,.147);
  const rotation=new Euler();
  arm.quaternion.setFromEuler(rotation.set(-.419-.326*high-.287*sweep+.092*finish,.261*high-.055*sweep,
    .33+.364*high-.167*sweep-.099*finish,'YXZ'));
  // Extend the elbow before turning the wrist. An exaggerated wrist flick
  // would bury the end of the shaft and its tassel in the sleeve.
  fore.rotation.set(-1.144-.169*high+1.032*sweep+.174*finish,.154*high,
    -.189-.09*high-.014*sweep-.059*finish);
  hand.quaternion.setFromEuler(rotation.set(0,1.422-.167*sweep,.062+.363*sweep,'YXZ'));
  hold(rig,root,fan);
}

// Finish the second stroke before listening. Use the same grip at the
// cut, then lower the fan as Baochai calls out and passes the open sash.
export function carryFan(score:Performance,rig:Rig,root:Object3D,fan:Object3D,t:number,stride:number,breathing:number){
  if(score.scene.id!=='original80.027.butterflies')return false;
  const beat=score.beat.id;
  if(beat==='chase'){
    chaseButterflies(rig,root,fan,t);
    return true;
  }
  if(beat!=='hear'&&beat!=='open'&&beat!=='pretend')return false;
  const settle=beat==='hear'?ease(t,0,.246):1;
  const lower=beat==='hear'?0:beat==='open'?ease(t,.114,.51):1;
  const {rightArm:arm,rightForearm:fore,rightHand:hand,body}=rig;
  body.rotation.x=.028*(1-settle)+body.rotation.x*settle;
  body.rotation.y=-.074*(1-settle)+body.rotation.y*settle;
  body.rotation.z*=settle;
  const rotation=new Euler();
  arm.quaternion.setFromEuler(rotation.set(-.327-.05*settle+.218*lower+.055*stride,0,.231+.076*lower,'YXZ'));
  fore.rotation.set(-.97-.203*settle+.698*lower+.034*breathing*settle,0,-.248);
  hand.quaternion.setFromEuler(rotation.set(0,1.422,.062+.24*lower,'YXZ'));
  hold(rig,root,fan);
  return true;
}

function hold(rig:Rig,root:Object3D,fan:Object3D){
  const {rightForearm:fore,rightHand:hand}=rig;
  const wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
  if(!wristRest.has(hand))wristRest.set(hand,hand.position.clone());
  hand.position.copy(wrist).sub(wrist.applyQuaternion(hand.quaternion));
  morph(hand,'grasp',.78);
  // Keep the rigid handle in the hand's frame, including on a seek.
  fan.position.copy(root.worldToLocal(hand.localToWorld(new Vector3(0,-.298,-.020))));
  fan.quaternion.copy(root.getWorldQuaternion(new Quaternion())).invert()
    .multiply(hand.getWorldQuaternion(new Quaternion())).multiply(handle);
}
