import {isSaved} from './sceneSource';
import {birdEye} from './morning';
import {butterflyFocus,butterflyShot} from './butterfly';
import {moonPoem} from './craneFlight';
import {poemFocus} from './moonPoem';
import {MathUtils,Vector3,type Object3D,type Quaternion} from 'three';
import {writingAtDesk} from './blocking';
import type {RepertoryActor} from './data';
import {actorMark,type Performance} from './director';
import type {Response} from './listening';
import type {ExchangeCue} from './stageExchange';
import type {BambooPose} from './visitBambooMoves';
import {brushTip,handover,foldedLegs} from './movement';
import {deliverShot,examineShot,overDesk,poemShot,tableCorner} from './oldKerchiefs';
import {silkBrush} from './actorInscription';
import type {Rig} from './rig';
import {between,costume,ease,eyeHeight,mix} from './staging';

const {clamp}=MathUtils;
const neckPose=new WeakMap<Object3D,Quaternion>();

// Only the writing/reading poses use the collar hinge. Keep its authored
// inclination, including when a seek reuses the model for a different shot.
export function resetStageGaze(rig:Rig){
  const mount=rig.head?.parent;
  const rest=mount&&neckPose.get(mount);
  if(mount&&rest)mount.quaternion.copy(rest);
  if(rig.head&&rig.head.rotation.order!=='XYZ')rig.head.rotation.order='XYZ';
}

function incline(rig:Rig,amount:number){
  const mount=rig.head.parent!;
  if(!neckPose.has(mount))neckPose.set(mount,mount.quaternion.clone());
  mount.rotation.x+=amount;
}

// Both pupils point down local +Z. Work in the eye sockets AFTER moving
// the head. The stops keep some of the iris beneath each lid when looking
// down, even if the bottom of the page is too near to see exactly.
function pupils(rig:Rig,point:Vector3){
  const target=rig.eyes.worldToLocal(point.clone());
  const v=new Vector3();
  for(const eye of [rig.leftEye,rig.rightEye]){
    const {x,y,z}=v.copy(target).sub(eye.position);
    eye.rotation.set(clamp(Math.atan2(-y,z),-.136,.287),
      clamp(Math.atan2(x,Math.hypot(y,z)),-.205,.205),0);
  }
}

function towards(rig:Rig,point:Vector3){
  return rig.head.parent!.worldToLocal(point.clone()).sub(rig.head.position);
}

// Keep the book in the same actor-local frame as both hand targets. Stage
// costumes have different root scales; a fixed world height penalizes tall
// readers and forces small ones to hold the pages near their chin.
export function carryVolume(rig:Rig,book:Object3D,breath:number){
  const scale=rig.body.parent?.scale.y??1;
  book.position.set(0,scale*(rig.leftArm.position.y-.099+.006*breath),scale*.435);
  book.rotation.x=-.362+.018*breath;
}

// Clear the tall collars on the delivered meshes, including actors who
// can take a desk in a saved story but do not write in the reviewed shots.
const collarLimit:Record<string,number>={miaoyu:.273,jiazheng:.276,liwan:.276,zijuan:.272,
  sheyue:.276,jiamu:.164,wangfuren:.192,xueyima:.192};
function write(rig:Rig,p:Performance,id:string,t:number,breath:number){
  // Return between lines a little before the nib lifts. Omit the small
  // tremors of the brush and its discontinuous jumps across the page.
  const start=brushTip(p,0);
  const line=11*t,column=ease(line,3.66,4.23)+ease(line,7.66,8.23);
  const tip=p.id===poemShot?new Vector3(...silkBrush(t).hold).add(new Vector3(-.019,-.117,.007)):
    new Vector3(start[0]-.018*column,start[1],start[2]-.005+.043*(line-4*column));
  const centre=tip.clone();
  centre.z=mix(start[2]+.075,tip.z,.24);
  // Spread flexion over both pivots so the nape stays seated in the collar.
  incline(rig,.366);
  const aim=towards(rig,centre);
  const nod=(collarLimit[id]??clamp(.266-.16*aim.y,.338,.379))+.117*(start[2]+.075-tip.z);
  rig.head.rotation.set(nod+.006*breath,.84*Math.atan2(aim.x,aim.z),0,'YXZ');
  pupils(rig,tip);
}

function attend(rig:Rig,point:Vector3,breath:number,paper=false){
  const delta=towards(rig,point);
  const horizontal=Math.hypot(delta.x,delta.z);
  const yaw=clamp(.8*Math.atan2(delta.x,delta.z),-.598,.598);
  const pitch=Math.atan2(-delta.y,horizontal);
  const nod=paper?clamp(.91*pitch,-.13,.535):clamp(.77*pitch+.64*rig.head.rotation.x,-.13,.412);
  rig.head.rotation.set(nod+.006*breath,yaw+.014*breath,rig.head.rotation.z,'YXZ');
  pupils(rig,point);
}

// Explicit exchanges only. Keep the scripted glance away at the window,
// the cough, lowered faces, and all prop or kneeling sequences intact.
const exchanges=new Set([
  'original80.001.midautumn/invite','original80.002.revisit/moment',
  'original80.004.lost-name/moment','original80.005.rest/moment',
  'original80.007.forgotten/confirm','original80.007.school/moment',
  'original80.013.advice/moment','original80.032.revisit/moment',
  'original80.038.crab-feast/moment','original80.040.granny-banquet/whisper',
  'original80.042.revisit/moment','original80.048.learn-poetry/ask',
  'original80.066.promise-question/ask','original80.066.promise-question/doubt',
  'original80.074.tanchun-protest/challenge','original80.064.offer/moment',
  'original80.079.hometown/moment','original80.080.rename/moment',
  'original80.080.grievance/moment',
]);

// Neutral eye line on the streamed costumes. Use an independent standing
// mark, never the other performer's previous frame (which is wrong on seek).
const standing:Record<string,number>={baoyu:1.55,zhenshiyin:1.56,jiazhen:1.59,jiamu:1.40,
  jiayucun:1.64,wangxifeng:1.50,liulaolao:1.36,xiangling:1.41};
const speaking:Record<string,number>={...standing,
  lengzixing:1.51,menzi:1.51,baochai:1.49,zhouruijia:1.41,tanchun:1.50,yuanyang:1.43,mingyan:1.36,
  liuxianglian:1.63,xiaohong:1.39,qiaojie:.93,youlaoniang:1.39,xueyima:1.41,zhenbaoyu:1.55};
// Only the approved direct address has two people on an archived stage.
const savedHeights:Record<string,number>={
  daiyu:1.44,baoyu:1.55,baochai:1.49,wangxifeng:1.50,tanchun:1.50,liwan:1.44,xiren:1.45,pinger:1.46,
  zijuan:1.42,yuanyang:1.43,baoqin:1.42,jiamu:1.41,xiangyun:1.47,xiangling:1.42,jiazheng:1.58,
  wangfuren:1.44,sheyue:1.41,xueyan:1.19,xichun:1.33,xueyima:1.42,
};
function partner(p:Performance,id:string,t:number,heights=standing){
  const a=p.visible.find(v=>v.id===id);
  if(!a)return;
  const m=actorMark(p,a,t),look=costume(p.scene,p.beat.id,id);
  const height=isSaved(p.scene)?savedHeights[look]:heights[look];
  return new Vector3(m.x+.093*Math.sin(m.yaw),height??eyeHeight(look),m.z+.093*Math.cos(m.yaw));
}

function read(rig:Rig,p:Performance,book:Object3D,t:number,breath:number){
  // Follow the page across the spine as BoundVolume turns.
  const folio=p.id==='garden.morning/leaf';
  const x=folio?.129-.258*ease(t,.276,.52):.052-.104*ease(t,.276,.52);
  const focus=book.localToWorld(new Vector3(x,.019,folio?.028:.032*Math.sin(t*4*Math.PI)));
  const reply=p.id==='original80.048.learn-poetry/return'?partner(p,'daiyu',t):undefined;
  const lift=reply?between(t,.262,.967,.202):0;
  if(reply)focus.lerp(reply,lift);
  incline(rig,.093*(1-lift));
  const aim=towards(rig,focus);
  const pitch=mix(.298,clamp(.78*Math.atan2(-aim.y,Math.hypot(aim.x,aim.z)),-.12,.298),lift);
  rig.head.rotation.set(pitch+.007*breath,clamp((.416+.4*lift)*Math.atan2(aim.x,aim.z),-.57,.57),folio?-.069*ease(t,.58,.795):0,'YXZ');
  pupils(rig,focus);
}

// Two independent transitions: first let the pupils find a new speaker,
// then bring the neck around. Interpolate bearings rather than crossing a
// straight line between faces, which can pass through the listener's head.
function follow(rig:Rig,p:Performance,t:number,breath:number,r:Response,engaged:boolean){
  const {head}=rig;
  const bearing=(actor:RepertoryActor)=>{
    const point=partner(p,actor.id,t,speaking)!;
    point.y-=foldedLegs(p,actor)+.011;
    const {x,y,z}=towards(rig,point);
    return {point,yaw:Math.atan2(x,z),pitch:Math.atan2(.041-y,Math.hypot(x,z))};
  };
  const next=bearing(r.to);
  const last=r.from&&r.head<1?bearing(r.from):null;
  const at=engaged&&!r.from?1:r.head;
  const yaw=mix(last?.yaw??.24*head.rotation.y,next.yaw,at);
  const pitch=mix(last?.pitch??head.rotation.x,next.pitch,at);
  head.rotation.set(
    clamp(.83*pitch+r.dip+.009*breath,-.291,.31),
    clamp(.801*yaw+.014*breath,-.696,.696),
    .35*head.rotation.z+r.roll,'YXZ');
  const goal=rig.eyes.worldToLocal(next.point);
  const previous=last&&r.eye<1?rig.eyes.worldToLocal(last.point):null;
  const gaze=engaged&&!r.from?1:r.eye;
  const v=new Vector3();
  for(const eye of [rig.leftEye,rig.rightEye]){
    const aim=(point:Vector3)=>{
      const {x,y,z}=v.copy(point).sub(eye.position);
      return {x:clamp(Math.atan2(-y,Math.hypot(x,z)),-.132,.267),
        y:clamp(Math.atan2(x,Math.hypot(y,z)),-.199,.199)};
    };
    const start=previous?aim(previous):eye.rotation;
    const end=aim(goal);
    eye.rotation.set(clamp(mix(start.x,end.x,gaze)+.217*r.lower,-.136,.28),
      mix(start.y,end.y,gaze),0);
  }
}

function answer(rig:Rig,p:Performance,t:number,cue:ExchangeCue) {
  const target=partner(p,cue.to.id,t,speaking)!;
  target.y-=foldedLegs(p,cue.to)+.01;
  const v=towards(rig,target);
  const yaw=Math.atan2(v.x,v.z);
  // Keep a seated or retreating actor from twisting to see behind them.
  const visible=1-ease(Math.abs(yaw),1.54,2.08);
  const pitch=Math.atan2(.041-v.y,Math.hypot(v.x,v.z));
  const h=rig.head.rotation;
  h.x=mix(h.x,clamp(.81*pitch,-.263,.258),cue.head*visible)+cue.dip;
  h.y=mix(h.y,clamp(.81*yaw,-.67,.67),cue.head*visible);
  h.z+=cue.roll;
  const focus=rig.eyes.worldToLocal(target);
  for(const eye of [rig.leftEye,rig.rightEye]){
    const {x,y,z}=v.copy(focus).sub(eye.position);
    const look=cue.glance*visible;
    eye.rotation.x=mix(eye.rotation.x,clamp(Math.atan2(-y,Math.hypot(x,z)),-.133,.208),look)+cue.lower;
    eye.rotation.y=mix(eye.rotation.y,clamp(Math.atan2(x,Math.hypot(y,z)),-.196,.196),look);
  }
}

export function stageGaze(rig:Rig,p:Performance,a:RepertoryActor,t:number,book:Object3D|null,breath:number,waterY?:number,response?:Response,study?:BambooPose,exchange?:ExchangeCue){
  if(!rig.head?.parent||!rig.eyes||!rig.leftEye||!rig.rightEye)return;
  if(book)return read(rig,p,book,t,breath);
  if(study){
    const point=new Vector3(...study.focus);
    const {x,y,z}=towards(rig,point);
    const pitch=Math.atan2(.043-y,Math.hypot(x,z));
    const lean=clamp(.25*pitch,-.083,.14);
    incline(rig,lean);
    rig.head.rotation.set(clamp(.591*pitch+study.dip+.009*breath,-.271,.329),
      clamp(.806*Math.atan2(x,z)+.011*breath,-.723,.723),study.tilt,'YXZ');
    return pupils(rig,new Vector3(...study.eyes));
  }
  if(p.scene.id===moonPoem){
    const target=poemFocus(p.beat.id,a.id,t,rig.head.getWorldPosition(new Vector3()),waterY);
    const delta=towards(rig,target);
    const tilt=Math.atan2(.037-delta.y,Math.hypot(delta.x,delta.z));
    const neck=clamp(.31*tilt,-.158,.204);
    incline(rig,neck);
    const aim=towards(rig,target);
    rig.head.rotation.set(clamp(.855*(tilt-neck),-.349,.36),
      clamp(.839*Math.atan2(aim.x,aim.z),-.64,.64),.009*breath,'YXZ');
    pupils(rig,target);
    return;
  }
  if((p.id===butterflyShot||p.id==='outer:'+butterflyShot)&&a.id==='baochai'){
    const target=butterflyFocus(t);
    // The neck inclines on each dive. Let the eyes pick up the small,
    // quicker sideways turns left after the larger movement of the head.
    incline(rig,.178*ease(1.39-target.y,0,.49));
    const aim=towards(rig,target);
    const pitch=Math.atan2(.037-aim.y,Math.hypot(aim.x,aim.z));
    rig.head.rotation.set(clamp(.821*pitch,-.265,.392),
      clamp(.80*Math.atan2(aim.x,aim.z),-.612,.612),-.04*Math.sin(12*t),'YXZ');
    pupils(rig,target);
    return;
  }
  if(p.id==='garden.morning/listen'){
    // The eyes find the branch just before the shoulders turn. Rebuild
    // the sightline from the bird's mark, never from the previous frame.
    const weight=ease(t,.103,.163);
    rig.head.rotation.order='YXZ';
    if(weight>0){
      const target=new Vector3(...birdEye);
      const eyes=[rig.leftEye,rig.rightEye];
      const rest=weight<1?eyes.map(eye=>eye.quaternion.clone()):undefined;
      pupils(rig,target);
      if(rest)eyes.forEach((eye,i)=>eye.quaternion.slerp(rest[i],1-weight));
    }
    return;
  }
  if(a.cue==='write'&&writingAtDesk(p))return write(rig,p,a.id,t,breath);
  if(p.id===deliverShot||p.id===examineShot&&a.id==='qingwen'){
    const cloth=handover(p,t);
    const point=new Vector3(...(cloth?.position??tableCorner));
    point.z+=.068;
    point.y-=.035;
    // As the corners change hands, let Daiyu follow the folds all the
    // way down. Qingwen looks up again before she turns to go.
    const glance=p.id===examineShot?between(t,.013,.641,.179):
      a.id==='qingwen'?between(t,.081,.831,.152):ease(t,.107,.321);
    const other=p.visible.find(v=>v.id!==a.id);
    if(other&&glance<1){
      // Daiyu remains bent over the desk when Qingwen straightens up.
      const m=actorMark(p,other,t);
      const bend=cloth?overDesk(other.id==='qingwen',t):0;
      const advance=.093+1.5*bend;
      const height=(other.id==='daiyu'?1.428:1.416)-.53*bend;
      point.lerp(new Vector3(m.x+advance*Math.sin(m.yaw),height,m.z+advance*Math.cos(m.yaw)),1-glance);
    }
    incline(rig,.103*glance);
    return attend(rig,point,breath,true);
  }
  const handoff=p.beat.id==='share'||p.beat.id==='teach'?handover(p,t):null;
  if(handoff?.book&&(a.id===handoff.receiver||a.id===handoff.giver)){
    const taking=a.id===handoff.receiver;
    const face=partner(p,taking?(p.beat.id==='teach'?'daiyu':handoff.giver):handoff.receiver,t);
    const paper=new Vector3(...handoff.position);
    const yaw=actorMark(p,a,t).yaw;
    paper.x+=.062*Math.sin(yaw);
    paper.z+=.062*Math.cos(yaw);
    paper.y+=.018-.062*Math.cos(yaw)*Math.sin(handoff.tilt);
    if(face)paper.lerp(face,taking?1-ease(t,.157,.408):ease(t,.46,.702));
    return attend(rig,paper,breath,true);
  }
  if(p.id==='original80.048.learn-poetry/review'&&a.id==='xiangling'){
    const face=partner(p,'daiyu',t);
    if(face){
      // Daiyu's raised book, then her face as Xiangling understands.
      const page=new Vector3(-.106,1.172,.478);
      return attend(rig,page.lerp(face,ease(t,.55,.83)),breath);
    }
  }
  const jade=p.id==='original80.003.first-meeting/ask-jade'&&a.targetId;
  const listener=p.id==='original80.048.learn-poetry/return'&&a.id==='daiyu';
  if(response)return follow(rig,p,t,breath,response,listener||exchanges.has(p.id));
  if(exchange)return answer(rig,p,t,exchange);
  const address=isSaved(p.scene)&&p.visible.length===2&&a.targetId&&p.visible.some(v=>v.id===a.targetId&&v.targetId===a.id);
  if(!jade&&!listener&&!address&&!exchanges.has(p.id))return;
  const other=jade||a.targetId||p.visible.find(v=>v.id!==a.id)?.id;
  const face=other&&partner(p,other,t);
  if(face){
    face.y-=.013*(1+breath);
    attend(rig,face,breath);
  }
}
