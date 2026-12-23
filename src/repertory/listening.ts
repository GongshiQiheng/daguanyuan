import {MathUtils,Quaternion,Vector3} from 'three';
import type {RepertoryActor} from './data';
import {actorMark,type Performance} from './director';
import {listeningNotes,type Note} from './listeningNotes';
import {morph,reach,type Rig} from './rig';
import {speechAt} from './speech';
import {between,ease,mix} from './staging';

const {clamp}=MathUtils;
type Line={actor:RepertoryActor;at:number};
type Turn=Line&{twist:number;duration:number};
type Plan={turns:Turn[];stance:number;delay:number};
const lines=new WeakMap<Performance,Line[]>();
const plans=new WeakMap<Performance,Map<string,Plan>>();

// The score can differ on a narrow device. Listen to a person actually in
// this cut. Use speechAt as the only source for the order and timing of the
// voices. Sample once at most 35 ms apart, independently of rendering speed.
function speakers(p:Performance){
  const known=lines.get(p);
  if(known)return known;
  const parts:Line[]=[];
  const n=Math.ceil(p.beat.durationMs/35);
  for(let i=0;i<=n;i++){
    const actor=p.visible.find(a=>speechAt(p,a,i/n).voice>.1);
    if(actor&&parts.at(-1)?.actor!==actor)parts.push({actor,at:i/n});
  }
  lines.set(p,parts);
  return parts;
}

function plan(p:Performance,a:RepertoryActor){
  let cache=plans.get(p);
  if(!cache){cache=new Map();plans.set(p,cache)}
  const known=cache.get(a.id);
  if(known)return known;
  const voices=speakers(p);
  if(!voices.length||voices.some(v=>v.actor===a))return;
  // These witnesses are stationary. Find a resting stance that lets them
  // hear both speakers without rotating the neck past the line of a shoulder.
  const mark=actorMark(p,a,0);
  const angles=voices.map(v=>{
    const m=actorMark(p,v.actor,v.at);
    const aim=Math.atan2(m.x-mark.x,m.z-mark.z)-mark.yaw;
    return Math.atan2(Math.sin(aim),Math.cos(aim));
  });
  const left=Math.min(...angles),right=Math.max(...angles);
  const centre=(left+right)/2,travel=Math.max(0,.565-(right-left)/2);
  const stance=centre-clamp(centre,-travel,travel);
  const turns=voices.map((v,i)=>{
    const arc=Math.abs(angles[i]-(i?angles[i-1]:stance));
    const twist=clamp(.228*(angles[i]-stance),-.226,.226);
    return {...v,twist,duration:.264+.263*arc};
  });
  // Each cut names its listeners in the order they notice the speaker.
  const delay=.073*Object.keys(listeningNotes[p.id]!).indexOf(a.id);
  const script={stance,turns,delay};
  cache.set(a.id,script);
  return script;
}

function phrase(note:Note,t:number,sec:number,phase:number){
  const [action,at]=note;
  // Time from the individual reaction, in seconds. A questioning look
  // rolls to one side; surprise lifts the chin and arrests the hands.
  const d=(t-at)*sec;
  const hold=between(d,-.64,1.04,.509);
  const down=between(d,-.26,.338,.259);
  const late=ease(d,-.073,.84);
  const tilt=phase%2?1:-1;
  let dip=.04*down,roll=.024*hold*tilt,lower=0,smile=0,startled=0,sorrow=0;
  switch(action){
    case 'stroke':
    case 'nod':
      dip=.116*down-.031*between(d,.204,.537,.147);
      break;
    case 'question':
      roll=.097*hold*tilt;
      dip=-.059*hold+.026*down;
      startled=.196*hold;
      break;
    case 'smile':
      dip=.066*down;
      smile=.352*hold+.157*late;
      break;
    case 'lower':
      lower=.73*hold+.25*late;
      dip=.089*lower;
      break;
    case 'sadden':
      lower=.94*late;
      dip=.154*lower;
      sorrow=.465*late;
      break;
    case 'startle':
      startled=.443*between(d,-.183,1.32,.174);
      dip=-.189*startled;
      break;
  }
  // The hands settle after the face. Let the folded wrists sink a little
  // on a smile or a nod, tighten in surprise and stay low after bad news.
  const pressure=between(d,-.173,1.028,.402);
  const wrist=action==='sadden'?-.64*late:action==='startle'?between(d,-.074,1.352,.276):
    action==='question'?.89*pressure:action==='lower'?-.59*lower:
    action==='smile'||action==='nod'?-.43*pressure:action==='stroke'?0:.51*pressure;
  return {dip,roll,lower,smile,startled,sorrow,wrist,stroke:action==='stroke'};
}

// The first small eye movement precedes the head. When the answer arrives
// from the other side, transfer attention across the room in the same order.
// Every cue is evaluated from the requested time, including after a seek.
export function listening(p:Performance,a:RepertoryActor,t:number,phase:number){
  const note=listeningNotes[p.id]?.[a.id];
  if(!note||p.side)return;
  const script=plan(p,a);
  if(!script)return;
  const sec=p.beat.durationMs*.001;
  const {turns,stance}=script;
  const lag=.042+.011*phase+script.delay;
  let index=0;
  while(index+1<turns.length&&t>=turns[index+1].at+lag/sec)index++;
  const here=turns[index],last=turns[index-1];
  const d=(t-here.at)*sec-lag;
  const eye=ease(d,0,.139),head=ease(d,.087,.087+here.duration);
  const turn=ease(d,.153,.361+here.duration);
  const phraseAt=phrase(note,t,sec,phase);
  const twist=mix(last?.twist??0,here.twist,turn);
  const onset=(t-turns[0].at)*sec-lag;
  const lift=between(onset,.142,1.043,.351);
  const settle=between(onset,.235,1.213,.384)*(.73+.045*phase);
  return {...phraseAt,from:last?.actor,to:here.actor,head,eye,stance,twist,lift,settle};
}
export type Response=NonNullable<ReturnType<typeof listening>>;

const vertical=new Vector3(0,1,0);
// A turn to listen is not a step. Undo the chest's small moving twist on
// each leg after footwork restores the rest transforms. Keep the seated or
// standing stance fixed, including the shoes sewn to the gaiters.
export function stillFeet(rig:Rig,stance:number){
  const undo=rig.body.quaternion.clone().invert().multiply(new Quaternion().setFromAxisAngle(vertical,stance));
  for(const leg of [rig.leftLeg,rig.rightLeg]){
    if(!leg)continue;
    leg.position.applyQuaternion(undo);
    leg.quaternion.copy(undo);
  }
}

// Chapter 17, at the naming of the stream. Follow the moving beard through
// the nod and slide the fingers from the thick part to the tip. Swivel the
// elbow away from the robe about the shoulder-to-palm axis. This changes
// the forearm angle without losing contact or stretching either bone.
export function strokeBeard(rig:Rig,t:number){
  const hold=between(t,.393,.98,.194);
  if(!hold)return;
  const slide=ease(t,.601,.735);
  const point=rig.eyes.localToWorld(new Vector3(.034,-.115-.027*slide,.1509-.0117*slide));
  const axis=rig.body.worldToLocal(point.clone()).sub(rig.rightArm.position).normalize();
  reach(rig,'right',point,hold);
  rig.rightArm.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,.59*hold));
  rig.rightHand.rotation.y=mix(rig.rightHand.rotation.y,1.12,hold);
  morph(rig.rightHand,'grasp',.27+.31*hold);
}
