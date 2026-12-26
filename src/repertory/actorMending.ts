import {MathUtils,Quaternion,Vector3} from 'three';
import {orient} from './actorHands';
import {needlePause,type mendingAt} from './actorNeedle';
import {morph,type Rig} from './rig';
import {between,ease} from './staging';
import {placeWrist} from './visitBambooHands';

const hold=orient([-.93,0,.367],[-.367,0,-.93]);
const left=orient([.59,.22,.783],[0,.975,-.224]);
const right=orient([-.59,.22,.783],[0,.975,-.224]);
const offer=orient([-.855,-.427,.32],[.431,-.871,.191]);
const grip=new Vector3(0,-.105,-.034).applyQuaternion(hold);
const brushGrip=new Vector3(0,-.105,-.03).applyQuaternion(hold);
const axis=new Vector3(0,1,0);
const {clamp}=MathUtils;

// Keep Baoyu's loose sleeve clear as the bright side of the garment
// faces the lamplight. Slide his fingertips off the edge on release.
export function handOverSilk(rig:Rig,work:ReturnType<typeof mendingAt>,t:number){
  const {center:[x,y,z]}=work;
  const withdraw=ease(t,.463,.695);
  if(withdraw>=1)return;
  const wrist=new Vector3(x+.068+.105*ease(t,.277,.446)+.223*withdraw,y+.107+.385*withdraw,z+.03);
  placeWrist(rig,'left',wrist,new Vector3(-1,-.38,-.421),offer,1-withdraw);
  morph(rig.leftHand,'grasp',.38*(1-withdraw));
  rig.rightForearm.rotation.x-=.47*(1-ease(t,.12,.32));
}

// Preserve the seven punctures in stage space. Aim through the actual
// gap between Qingwen's index finger and thumb at 80% curl, with the
// cuff lifted away from the surface and the left hand bearing the fold.
export function workSilk(rig:Rig,work:ReturnType<typeof mendingAt>,t:number,breath:number){
  const {center:[x,y,z],inspect,stitch,end,pin}=work;
  const finish=end?ease(t,.58,.716):0;
  const touch=inspect?ease(t,.266,.455):1;
  const take=inspect?ease(t,.417,.788):1;
  if(touch){
    const extend=inspect?-.208+.167*ease(t,.324,.439):0;
    const wrist=new Vector3(Math.min(extend,x-.248),y-.049,Math.max(.253,z-.104));
    placeWrist(rig,'left',wrist,new Vector3(-.47,-1,-.42),left,touch);
    morph(rig.leftHand,'grasp',.24);
  }
  if(take||stitch){
    const pick=stitch?1:finish;
    const wrist=new Vector3(x+.248,y-.059,z-.104);
    const arc=Math.sin(Math.PI*pick);
    const target=new Vector3(...pin);
    target.addScaledVector(end?brushGrip:grip,-rig.body.getWorldScale(new Vector3()).x);
    target.y+=.052;
    wrist.lerp(target,pick);wrist.x+=.179*arc;
    wrist.y-=.098*arc*(1-pick);
    // The forearm rises from the elbow, not the shoulder. Spread part of
    // the axial twist across the two joints to keep the crook of the wide
    // sleeve soft. The inverse rotation keeps the fingertips on the pin.
    const high=ease(pin[1]-y,.034,.158);
    const pole=new Vector3(.47,-1,-.42).lerp(new Vector3(1,.166-.491*high,-.752),pick);
    placeWrist(rig,'right',wrist,pole,right.clone().slerp(hold,pick),take);
    if(pick){
      const elbow=rig.rightForearm.quaternion;
      const twist=new Quaternion().setFromAxisAngle(axis,pick*(.251+.337*high)*Math.atan2(elbow.y,elbow.w));
      rig.rightArm.quaternion.multiply(twist);
      rig.rightHand.quaternion.premultiply(twist);
      rig.rightHand.position.applyQuaternion(twist);
      twist.invert();
      elbow.premultiply(twist).multiply(twist);
    }
    morph(rig.rightHand,'grasp',.24+(end?.43:.56)*pick);
  }
  // Let the eyes anticipate the new row. Do not nod at needle frequency.
  const at=new Vector3(stitch?pin[0]:x,y+.032,z);
  const aim=rig.head.parent!.worldToLocal(at.clone()).sub(rig.head.position);
  const pitch=Math.atan2(.045-aim.y,Math.hypot(aim.x,aim.z));
  const pause=stitch?needlePause(t):
    end?ease(t,.865,.994):inspect?0:between(t,.173,.541,.144);
  rig.head.rotation.set(clamp(.53*pitch,-.17,.421)-.071*pause+.01*breath,
    clamp(.76*Math.atan2(aim.x,aim.z),-.46,.56),-.087-.068*pause,'YXZ');
  if(!rig.eyes)return;
  const focus=rig.eyes.worldToLocal(at);
  for(const eye of [rig.leftEye,rig.rightEye]){
    const ray=focus.clone().sub(eye.position);
    eye.rotation.set(clamp(Math.atan2(-ray.y,Math.hypot(ray.x,ray.z)),-.137,.282),
      clamp(Math.atan2(ray.x,ray.z),-.207,.207),0);
  }
}
