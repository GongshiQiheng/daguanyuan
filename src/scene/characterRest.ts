import {Matrix4,Quaternion,Vector3} from 'three';
import type {XYZ} from '../repertory/staging';
import {morph,type Rig} from '../repertory/rig';
import {placeWrist} from '../repertory/visitBambooHands';

type Rest=[wrist:XYZ,tip:XYZ,palm:XYZ,pole:XYZ,grasp:number];
type Stance={left:Rest;right:Rest;turn:number;head:XYZ};

// Authoring-space metres below the shoulder line of each streamed rig.
// The taller yokes and Baochai's necklace need distinctly different reach.
const stances:Record<string,Stance>={
  daiyu:{
    left:[[-.109,-.285,.224],[.96,-.115,.106],[.21,.34,-.91],[-.747,-1,.053],.284],
    right:[[.077,-.131,.144],[-.409,.893,-.201],[.12,-.32,-.89],[.25,-1,.411],.217],
    turn:-.189,head:[.056,.214,-.027],
  },
  baochai:{
    left:[[-.121,-.344,.204],[.94,-.297,.144],[.23,.17,-.92],[-.71,-1,.025],.346],
    right:[[.109,-.284,.25],[-.92,-.372,.09],[-.18,-.51,-.92],[.72,-1,.141],.283],
    turn:.018,head:[.014,-.036,.012],
  },
  wangxifeng:{
    left:[[-.103,-.242,.239],[.947,-.146,.09],[.12,-.161,-.92],[-.736,-1,.183],.278],
    right:[[.181,-.302,.135],[-.794,-.596,.079],[-.67,-.049,-.76],[1,-1,-.23],.291],
    turn:.221,head:[-.015,-.18,.061],
  },
};

/** Only the free-story idle, after work and props have yielded. Leave
 * the moving shoes alone. The subsequent eye solve can turn to a visitor. */
export function restHands(rig:Rig,id:string,breath:number){
  const pose=stances[id];
  if(!pose)return false;
  rig.body.rotation.y+=pose.turn;
  const head=rig.head.rotation;
  head.x+=pose.head[0];head.y+=pose.head[1];head.z+=pose.head[2];
  const body=rig.body.getWorldQuaternion(new Quaternion());
  for(const side of ['left','right'] as const){
    const [wrist,tip,palm,pole,curl]=pose[side];
    const point=new Vector3(...wrist);
    point.y+=rig[side+'Arm'].position.y+.0027*breath;
    const y=new Vector3(...tip).normalize().negate();
    const z=new Vector3(...palm).projectOnPlane(y).normalize().negate();
    const x=new Vector3().crossVectors(y,z);
    const aim=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).premultiply(body);
    placeWrist(rig,side,rig.body.localToWorld(point),new Vector3(...pole),aim);
    morph(rig[side+'Hand'],'grasp',curl);
  }
  return true;
}
