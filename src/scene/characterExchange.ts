import {MathUtils,Vector3} from 'three';
import type {Rig} from '../repertory/rig';
import {between,ease,eyeHeight} from '../repertory/staging';
import {manner} from '../repertory/actorDelivery';
import type {AgentId,SemanticAction} from '../simulation/types';
import type {dailyPose,Station} from './dailySchedule';

type Mark={at:number;stop:number;question:boolean;exclaim:boolean};
type Phrasing={marks:Mark[];duration:number};
export type Exchange = {target:Vector3;seconds:number;line?:Phrasing};

/** Use the submitted words and the existing playback duration only. This
 * times silent pauses and inflection, without estimating an audio track. */
export function phrasing(text:string,duration:number):Phrasing{
  const marks:Mark[]=[];
  const line=Array.from(text.replace(/[\s“”‘’《》「」]/gu,''));
  for(let i=0;i<line.length;i++){
    const symbol=line[i];
    if(!/[、，。？！：；…,.?!:;]/u.test(symbol))continue;
    const end=i===line.length-1;
    const at=end?duration:duration*(i+.5)/line.length;
    const question=/[?？]/u.test(symbol),exclaim=/[!！]/u.test(symbol);
    const stop=/[、，,:：]/u.test(symbol)?.109:.164;
    // Consecutive punctuation is one pause. Avoid a flutter of tiny
    // gestures on a long reply compressed into a short playback.
    const previous=marks.at(-1);
    if(previous&&at-previous.at<.38){
      previous.question||=question;
      previous.exclaim||=exclaim;
      previous.stop=Math.max(previous.stop,stop);
      if(end)previous.at=at;
    }else if(at>.193)marks.push({at,stop,question,exclaim});
  }
  return {marks,duration};
}

export function phraseAt(line:Phrasing|undefined,s:number){
  if(!line)return {voice:1,brow:0,stress:0};
  let voice=between(s,0,line.duration,.169),brow=0,stress=0;
  for(const mark of line.marks){
    const t=s-mark.at;
    voice*=ease(Math.abs(t),.027,mark.stop);
    if(mark.question)brow=Math.max(brow,between(t,-.58,.08,.214));
    if(mark.exclaim)stress=Math.max(stress,between(t,-.437,.03,.167));
  }
  const finish=1-ease(s,line.duration-.141,line.duration);
  return {voice,brow:brow*finish,stress:stress*finish};
}

type Pose=ReturnType<typeof dailyPose>;
export function dailyAttention(stop:Station,index:number,pose:Pose,other?:Pose){
  if(!other)return {listen:0,incline:0};
  const here=pose.position,there=other.position;
  const height=here[1]+eyeHeight(stop.people[index])-there[1]-eyeHeight(stop.people[1-index]);
  const attend=index?1:between(pose.restTime,.08,7.48,.75);
  const incline=.8*attend*Math.atan2(height,Math.hypot(here[0]-there[0],here[2]-there[2]));
  return {listen:other.voice,incline};
}

/** A journal tells us the last action, not who still has the floor. Keep
 * occupied hands in place while their owner glances up from work. */
export function worldGesture(id:AgentId,last:string|undefined,turn:SemanticAction|undefined,
  asking:boolean,replying:boolean){
  const live=turn?.agent===id?turn.action:undefined;
  const listening=asking||turn?.action==='talk'&&turn.target===id;
  const occupied=last==='read'||last==='write'||last==='rest';
  const held=last&&last!=='move'&&last!=='talk'?last:'observe';
  const pose=live??(replying?'talk':listening&&!occupied?'listen':held);
  return {listening,pose};
}

/** Resolve from an absolute target after the body turns. Pupils arrive
 * first. The listener gives a single nod and keeps both hands on the prop. */
export function meetEyes(rig:Rig,id:string,exchange:Exchange,listening:boolean,still:boolean) {
  const {target,seconds}=exchange;
  const eyes=still?1:ease(seconds,0,.17);
  const neck=still?1:ease(seconds,.08,.51);
  const note=manner(id);
  const nod=still||!listening?0:between(seconds,.45,1.22,.34)*note.accent;
  const v=rig.head.parent!.worldToLocal(target.clone()).sub(rig.head.position);
  const direction=Math.atan2(v.x,v.z);
  const yaw=MathUtils.clamp(direction,-.59,.59);
  const pitch=MathUtils.clamp(Math.atan2(-v.y,Math.hypot(v.x,v.z)),-.24,.28);
  const head=rig.head.rotation;
  head.y=MathUtils.lerp(head.y,.82*yaw,neck);
  head.x=MathUtils.lerp(head.x,.68*pitch+note.chin,neck)+.088*nod;
  head.z=MathUtils.lerp(head.z,note.tilt*(listening?1.47:.83),neck);
  const focus=rig.eyes.worldToLocal(target.clone());
  for(const eye of [rig.leftEye,rig.rightEye]){
    const {x,y,z}=v.copy(focus).sub(eye.position);
    const angle=Math.atan2(x,z);
    const aim=MathUtils.clamp(angle,-.215,.215);
    eye.rotation.y=MathUtils.lerp(eye.rotation.y,aim,eyes);
    eye.rotation.x=MathUtils.lerp(eye.rotation.x,
      MathUtils.clamp(Math.atan2(-y,Math.hypot(x,z)),-.15,.19),eyes);
  }
  return nod;
}
