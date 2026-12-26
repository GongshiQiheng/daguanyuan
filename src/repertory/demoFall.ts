import {Float32BufferAttribute,Matrix4,Mesh,Quaternion,Vector3,type Group,type Object3D} from 'three';
import type {Performance} from './director';
import {fingerNormals} from './demoPalms';
import {kneeFrame,prepareFolds} from './floorPose';
import {morph,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';

export function inFall(score:Performance,id:string){
  return id==='baoyu'&&score.id==='immersive/fall';
}

// Reuse the robe and shoe folds up to the first kneel. Hold that fold
// through impact, without the rise and return in the formal salute.
export function fallFold(t:number){
  const buckle=ease(t,.192,.348)*.16+.84*ease(t,.308,.547);
  const topple=ease(t,.511,.687)-.083*between(t,.683,.844,.085);
  return .019+.18*buckle+.154*topple;
}

const yaw=.65;
const pivot=.74;
const world=(x:number,y:number,z:number):XYZ=>[
  -.48+x*Math.cos(yaw)+z*Math.sin(yaw),y,.13+z*Math.cos(yaw)-x*Math.sin(yaw),
];

// All points are in the same stage coordinates as the scattered petals.
// The two palms separate only after the hem starts spilling its contents.
export function fallHands(t:number){
  const {drop,lean}=kneeFrame('salute','',fallFold(t));
  const shock=between(t,.031,.32,.134);
  const pouring=ease(t,.332,.534);
  const release=ease(t,.41,.57);
  const height=1.055-drop+.028*shock-.061*pouring-.154*(1-Math.cos(lean));
  const depth=.343+.015*shock+.09*pouring+.304*Math.sin(lean);
  const center=world(0,height,depth);
  const brace=ease(t,.566,.683),clutch=ease(t,.481,.759);
  const reach=.189+.04*release;
  const left=world(-mix(reach,.264,brace),mix(height,.029,brace),mix(depth,.712,brace));
  // Gather the other hand at the chest after the fold has fallen away.
  const y=pivot-drop+.477*Math.cos(lean)-.188*Math.sin(lean);
  const z=.477*Math.sin(lean)+.188*Math.cos(lean);
  const right=world(mix(reach,.056,clutch),mix(height,y,clutch),mix(depth,z,clutch));
  return {center,left,right,yaw,pouring,release,drop,lean};
}

// The captured hand has an opposed thumb even in its relaxed shape.
// Open it to the side and spread the fingers against the ground before
// taking weight. Keep this extra shape in the kneeling player's view.
function openPalm(hand:Mesh){
  const geo=hand.geometry,targets=geo.morphAttributes.position;
  if(!targets||!geo.morphTargetsRelative)return;
  const p=geo.attributes.position;
  const spread=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),d=-.257439-p.getY(i);
    const pad=ease(x,.011,.033)*ease(d,.017,.083)*(1-ease(z,-.021,-.005));
    const finger=ease(d,.097,.178);
    const dz=.033*pad-.002*finger;
    // Positive Z is the back of this palm. The supporting plane turns
    // about the wrist, so the tips are already lower than the knuckles.
    const floor=.125*(d-.065)-.027;
    spread.setXYZ(i,.019*pad+.19*x*finger,.01*pad,Math.max(floor-z,dz));
  }
  spread.name='brace';
  geo.morphAttributes.position=[...targets,spread];
  hand.morphTargetDictionary={...hand.morphTargetDictionary,brace:targets.length};
  hand.morphTargetInfluences=[...(hand.morphTargetInfluences??[]),0];
  fingerNormals(hand);
}

export function prepareFallFolds(model:Object3D){
  const folds=prepareFolds(model,'baoyu','salute');
  const hand=model.getObjectByName('baoyu_leftHand');
  if(hand instanceof Mesh)openPalm(hand);
  // After the knees land, spread the bottom border over the ground.
  // The standing hem clears the shoes by 8 cm. The four existing shapes
  // invert the body pitch, so apply this adjustment in their local space.
  const pitch=[0,.102,.441,.78,1.119];
  model.traverse(mesh=>{
    if(!(mesh instanceof Mesh))return;
    const hem=mesh.name==='baoyu_skirt_Woven_silk';
    if(!hem&&!/^baoyu_(left|right)Leg_Woven_silk$/.test(mesh.name))return;
    const p=mesh.geometry.attributes.position;
    const shapes=mesh.geometry.morphAttributes.position??[];
    for(let j=1;j<shapes.length;j++){
      const shape=shapes[j],angle=pitch[j],sin=Math.sin(angle),cos=Math.cos(angle);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const low=1-ease(y,.082,.386);
        const pleat=Math.cos(13*Math.atan2(z,x)+y*21.1);
        const sag=hem?low*(.069+.004*pleat):.008;
        const flare=hem?low*(.247+.036*pleat):0;
        shape.setXYZ(i,shape.getX(i)+x*flare,shape.getY(i)-sag*cos+z*flare*sin,
          shape.getZ(i)+sag*sin+z*flare*cos);
      }
    }
    mesh.geometry.computeBoundingSphere();
  });
  return folds;
}

function palm(fingers:Vector3,normal:Vector3){
  const y=fingers.normalize().negate(),z=normal.projectOnPlane(y).normalize().negate();
  const x=new Vector3().crossVectors(y,z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}

/** A hand on the ground arrests the fall. Fingers and the hanging jade
 * pivot independently of the sleeves as the shoulders keep travelling. */
export function playFall(rig:Rig,root:Group,t:number,still:boolean,idle:number){
  const pose=fallHands(t);
  const turn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw);
  const {lean,drop,release}=pose;
  const shock=between(t,.031,.336,.119);
  const crumple=ease(t,.216,.683);
  const tremor=still?0:Math.sin(t*57+idle*8.7)*ease(t,.513,.709);
  root.position.y=-drop;
  rig.body.rotation.set(lean-.051*shock,.094*shock-.072*crumple,.023*shock+.024*crumple,'YXZ');
  rig.body.position.set(0,-pivot,0).applyQuaternion(rig.body.quaternion);
  rig.body.position.y+=pivot;
  rig.skirt.rotation.set(0,0,0);
  rig.head.rotation.set(.039-.163*shock+.127*crumple+.017*tremor,
    .18-.358*crumple,.061-.145*crumple+.012*tremor);
  for(const eye of [rig.leftEye,rig.rightEye])eye.rotation.set(.113*crumple-.078*shock,.052-.08*crumple,0);
  for(const mesh of [rig.face,rig.brows,rig.lashes]){
    morph(mesh,'blink',Math.max(.94*between(t,.278,.392,.043),.91*crumple+.019*tremor));
    morph(mesh,'surprise',.74*shock);
    morph(mesh,'sorrow',.367+.487*crumple);
    morph(mesh,'smile',0);
    morph(mesh,'question',0);
    morph(mesh,'speak',0);
  }
  const jade=rig.pendant?.getObjectByName('baoyu_pendantJade');
  if(jade)jade.rotation.x=-.89*lean-.12*between(t,.647,.822,.081);
  for(const side of ['left','right'] as const){
    const left=side==='left',sign=left?-1:1;
    const hold=palm(new Vector3(-sign*.21,-.32,1),new Vector3(-sign,.35,0));
    const end=left?palm(new Vector3(-.097,-.126,1),new Vector3(0,-1,0)):
      palm(new Vector3(-.91,.382,.054),new Vector3(-.14,-.26,-1))
        .premultiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),lean));
    const angle=hold.slerp(end,left?ease(t,.421,.64):ease(t,.445,.776)).premultiply(turn);
    const wrist=new Vector3(...pose[side]).add(new Vector3(0,.065,0).applyQuaternion(angle));
    const pole=new Vector3(sign*.39,-1,-.217);
    if(left)pole.z-=.575*release;
    placeWrist(rig,side,wrist,pole,angle);
    morph(rig[side+'Hand'],'grasp',mix(.79,left?0:.371,release));
    if(left)morph(rig.leftHand,'brace',ease(t,.498,.654));
  }
}
