import {MathUtils, Object3D, Vector3} from 'three';
import {reach, morph, type Rig} from '../repertory/rig';
import {manner} from '../repertory/actorDelivery';
import {freeHands} from '../repertory/actorHands';
import {swingHem} from '../repertory/pairedCostume';
import {resetStudyHands} from '../repertory/visitBambooHands';
import {applyHandPose} from './characterHands';
import {restHands} from './characterRest';

export type ActivityProps = {book:Object3D|null; board:Object3D|null; brush:Object3D|null; cup:Object3D|null};

// CarriedPaper samples each of the 28 characters three times, at
// (mark + .33) / 84. Retain those points and use only the gap from the
// final mark to the next initial mark for the lifted return stroke.
const first=.33/3,last=2.33/3;
const nibHeight=.014;
function inkPoint(cell:number,stroke:number){
  const column=Math.floor(cell/7);
  return new Vector3(.116-column*.036+.015*Math.sin(stroke*7+column),nibHeight,
    -.083+cell%7*.026+.01*Math.sin(8*stroke));
}
export function writingPoint(t:number) {
  const page=t%1*28,cell=Math.floor(page),stroke=page-cell;
  if(stroke>=first&&stroke<=last){
    const u=MathUtils.smoothstep(stroke,first,last);
    return inkPoint(cell,MathUtils.lerp(first,last,u));
  }
  const from=stroke<first?(cell+27)%28:cell;
  const u=MathUtils.smoothstep(stroke<first?stroke+1:stroke,last,1+first);
  const tip=inkPoint(from,last).lerp(inkPoint((from+1)%28,first),u);
  tip.y+=(from%7===6?.034:.009)*4*u*(1-u);
  return tip;
}

// Follow the printed lines rather than every tremor of the brush. Anticipate
// the return to the top of the next column, including the nine-second wrap.
function pageFocus(t:number,writing:boolean) {
  if(!writing){
    // BoundVolume turns from right to left between .276 and .52 of the cycle.
    const page=t*Math.PI/3;
    return new Vector3(.063*Math.cos(page-.88),.018,.042*Math.sin(2*page));
  }
  const line=t/2.25%4,column=Math.floor(line),progress=line-column;
  const next=MathUtils.smoothstep(progress,.91,1);
  const x=.116-.036*MathUtils.lerp(column,(column+1)%4,next);
  return new Vector3(x,.014,-.068+.141*progress*(1-next));
}

function lookAtPage(rig:Rig,page:Object3D,focus:Vector3,breath:number){
  // Only a fraction of the scan reaches the neck. Keep the crown upright
  // enough for the lower edge of the face to clear the raised collar.
  const aim=page.localToWorld(new Vector3(focus.x*.56,focus.y,focus.z*.46));
  const v=rig.head.parent!.worldToLocal(aim).sub(rig.head.position);
  const pitch=Math.atan2(-v.y,v.z);
  rig.head.rotation.set(MathUtils.clamp(.275+.28*pitch,.31,.405)+.007*breath,
    .64*Math.atan2(v.x,Math.hypot(v.y,v.z)),0);
  // Both pupils point along their own local +Z axes. Resolve the target in
  // their common parent AFTER moving the head, then subtract each socket.
  const point=rig.eyes.worldToLocal(page.localToWorld(focus));
  for(const eye of [rig.leftEye,rig.rightEye]){
    const {x,y,z}=v.copy(point).sub(eye.position);
    eye.rotation.set(MathUtils.clamp(Math.atan2(-y,z),0,.266),
      MathUtils.clamp(Math.atan2(x,Math.hypot(y,z)),-.218,.218),0);
  }
}

// Hands, paper and pen use a single local frame. A courtyard action can
// take place anywhere, so the support is carried with the actor.
export function performActivity(rig:Rig,props:ActivityProps,pose:string,t:number,motion:boolean,phase:number,id?:string){
  resetStudyHands(rig);
  const {book,board,brush,cup}=props;
  const stride=motion&&pose==='move'?Math.sin(8*t):0;
  const breath=motion?Math.sin(t*1.96+phase):0;
  const talk=pose==='talk';
  const study=!!(book||board&&brush);
  const rest=pose==='rest';
  const glance=motion&&!study?Math.sin(t*.76+phase):0;
  const y=rig.leftArm.position.y;
  rig.body.rotation.set(study?.017:rest?.023:0,.04*stride,.005*breath+.017*stride+(rest?.021:0));
  if(!study){
    rig.head.rotation.set((cup?.12:rest?.11:0)+.018*breath+(talk&&motion?.049*Math.sin(t*3.8):0),
      .099*glance,rest?-.047:.017*glance);
    for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.set(.006*breath,.043*glance,0);
  }
  rig.skirt.rotation.x=.014*Math.abs(stride);
  swingHem(rig.skirt,rig.leftArm.position.y);
  rig.leftLeg.rotation.x=stride*.14;
  rig.rightLeg.rotation.x=-stride*.14;
  for(const name of ['leftArm','rightArm','leftForearm','rightForearm','leftHand','rightHand'])
    rig[name].rotation.set(0,0,0);
  applyHandPose(rig,pose,t,motion,0,true);
  const grip=(side:'left'|'right',item:Object3D,x:number,dy:number,z:number,curl:number,weight=1)=>{
    reach(rig,side,item.localToWorld(new Vector3(x,dy,z)),weight);
    morph(rig[side+'Hand'],'grasp',curl);
  };
  if(book){
    book.position.set(0,y-.112+.009*breath,.438);
    book.rotation.x=-.383+.021*breath;
    lookAtPage(rig,book,pageFocus(motion?t:0,false),breath);
    grip('left',book,-.154,-.017,.006,.44);
    grip('right',book,.154,-.017,.006,.45);
  } else if(board&&brush){
    // Longer arms can carry the sheet a little farther out. Reserve enough
    // elbow flex for the most distant stroke, including the lifted return.
    const reachMargin=MathUtils.clamp(-(rig.rightForearm.userData.handAnchorY??-.277)-.277,0,.05);
    board.position.set(-.013,y-.111+.007*breath,.433+.5*reachMargin);
    board.rotation.set(-.17+.012*breath,-.044,-.047);
    brush.position.copy(writingPoint(motion?t/9:first/28));
    // Match the ink surface on the carried tablet, including raised strokes.
    brush.position.y+=.0106-nibHeight;
    brush.rotation.set(.26,0,-.505);
    lookAtPage(rig,board,pageFocus(motion?t:0,true),breath);
    grip('left',board,-.132,-.021,.005,.48);
    grip('right',brush,0,.122,0,.92);
  } else if(cup){
    const lift=motion?MathUtils.smoothstep(Math.sin(t*1.42+phase),.11,.98):0;
    cup.position.set(.042,y-.277+.017*breath+.128*lift,.315-.064*lift);
    cup.rotation.y=.08*glance;
    grip('left',cup,-.021,-.063,0,.48);
    grip('right',cup,.071,-.007,.005,.71);
  } else if(pose!=='move'){
    const note=id?manner(id):undefined;
    const shift=(note?.tilt??0)*.71,rise=(note?.chin??0)*.88;
    rig.head.rotation.x+=rise;
    rig.head.rotation.z+=shift;
    rig.body.rotation.y-=shift*1.34;
    const gesture=motion?.5+.5*Math.sin(t*(note?.pace??3.8)*.61+(note?.beat??0)):.5;
    const lower=id==='baoyu'&&!talk?(pose==='listen'?.76:.937)+.045*breath:0;
    const composed=!talk&&id&&restHands(rig,id,breath);
    if(!composed&&(!id||!freeHands(rig,id,talk?.41+.54*gesture:0,breath,1,lower))){
      grip('left',rig.body,.018,y-.345,.213,.29,rest?.83:.96);
      if(talk)grip('right',rig.body,.203,y-.298+.128*gesture,.312+.094*gesture,.17);
      else grip('right',rig.body,-.015,y-.304,.253,.29,rest?.85:.93);
    }
  }
  for (const limb of ['leftArm','rightArm','leftForearm','rightForearm'])
    rig['cloth_'+limb]?.quaternion.copy(rig[limb].quaternion);
}
