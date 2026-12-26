import {Box3,MathUtils,Vector3} from 'three';
import type {Vec3} from '../data/types';
import type {AgentId,WorldState} from '../simulation/types';
import {slotOffset} from '../simulation/space';
import {isThreadWorld,newThreadLine} from '../simulation/threadEncore';
import {fitBox,type FrameInsets} from './cameraFraming';
import {phrasing} from './characterExchange';

export type ThreadMarks=Partial<Record<AgentId,{position:Vec3;yaw:number}>>;

/** The gate's normal slots put two figures in the same sightline. Open
 * a shallow arc on its garden side; the simulation still owns the road. */
export function threadStage(world:WorldState){
  if(!isThreadWorld(world))return;
  const offset=slotOffset('daiyu');
  const origin=world.agents.daiyu.position.map((n,i)=>n-offset[i]) as Vec3;
  const [x,y,z]=origin;
  const marks:ThreadMarks={
    baoyu:{position:[x-1.29,y,z+.80],yaw:.96},
    daiyu:{position:[x,y,z+.46],yaw:0},
    baochai:{position:[x+1.29,y,z+.80],yaw:-.96},
  };
  return {origin,marks};
}

export function threadFrame(marks:ThreadMarks,width:number,height:number,fov:number,insets:FrameInsets){
  const box=new Box3();
  for(const {position:[x,y,z]} of Object.values(marks)){
    box.expandByPoint(new Vector3(x-.43,y,z-.21));
    box.expandByPoint(new Vector3(x+.43,y+1.82,z+.21));
  }
  return fitBox(box,new Vector3(0,.14,1),width,height,fov,.04,insets);
}

type View={world?:WorldState;sceneRevision:number};
/** Opening, restoring, importing and switching branches establish a new
 * view. Only a choice committed while that view stays live gets a cue. */
export function threadCue(before:View,after:View){
  if(before.sceneRevision!==after.sceneRevision||!before.world||!after.world||before.world===after.world)return;
  const line=newThreadLine(before.world,after.world);
  if(!line)return;
  const {speaker,listener,words}=line;
  const duration=words?MathUtils.clamp(words.length*.16,1.8,5.8):1.66;
  return {speaker,listener,duration,line:words?phrasing(words,duration):undefined};
}
export type ThreadCue=ReturnType<typeof threadCue>;
export function threadPart(cue:ThreadCue,id:AgentId){
  if(!cue||id==='wangxifeng')return;
  const lead=id===cue.speaker;
  const line=lead?cue.line:undefined;
  return {partner:lead?cue.listener:cue.speaker,pose:line?'talk':'listen',listening:!line,lower:lead&&!line,line};
}
