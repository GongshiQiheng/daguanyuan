import {clamp,sight,wrap,walkLine} from '../scene/walkLine';
import type {Cursor} from './ramble';

export type CameraMark={distance:number;aim:readonly [number,number,number];radius:number};
type Path=ReturnType<typeof walkLine>;
type Pose=Pick<Cursor,'distance'|'turn'|'tilt'>;

export function walkingFov(aspect:number){
  return Math.min(82,58+Math.max(0,1.34-aspect)*29);
}

export function aimAt(track:Path,mark:CameraMark,distance:number){
  const position=sight(track,{distance,turn:0,tilt:0});
  const x=mark.aim[0]-position.x,y=mark.aim[1]-position.y,z=mark.aim[2]-position.z;
  const pan=Math.atan2(x,-z),pitch=Math.atan2(y,Math.hypot(x,z));
  return {distance,turn:wrap(pan-position.pan),tilt:clamp(pitch-position.pitch,-1.34,1.17)};
}

// Target offsets in the actual walking camera. The camera has no roll,
// so the horizontal and vertical basis are determined by yaw and pitch.
export function bearing(track:Path,mark:CameraMark,pose:Pose,aspect:number){
  const {x,y,z,pan,pitch}=sight(track,pose);
  const X=mark.aim[0]-x,Y=mark.aim[1]-y,Z=mark.aim[2]-z;
  const right=X*Math.cos(pan)+Z*Math.sin(pan);
  const flat=X*Math.sin(pan)-Z*Math.cos(pan);
  const up=Y*Math.cos(pitch)-flat*Math.sin(pitch);
  const depth=flat*Math.cos(pitch)+Y*Math.sin(pitch);
  const field=Math.tan(walkingFov(aspect)*Math.PI/360);
  const factor=Math.max(.005,depth)*field;
  const offsetX=right/(aspect*factor),offsetY=-up/factor;
  const delta=mark.distance-pose.distance;
  const near=Math.abs(delta)<=mark.radius+.005;
  const behind=depth<=0;
  const centered=!behind&&Math.hypot(right,up)<factor*Math.min(1,aspect)*.28;
  const aligned=near&&centered;
  const direction=behind||Math.abs(right)>Math.abs(up)?right<0?'向左转':'向右转':up>0?'抬高视角':'放低视角';
  return {aligned,near,behind,offsetX,offsetY,delta,direction};
}

export function guidePose(track:Path,mark:CameraMark,pose:Pose){
  const distance=clamp(mark.distance,0,track.length);
  if(Math.abs(distance-pose.distance)>mark.radius+.005)return {distance,turn:0,tilt:0};
  return aimAt(track,mark,pose.distance);
}

export function interpolatePose(start:Pose,end:Pose,progress:number):Pose{
  const t=clamp(progress,0,1);
  const ease=t*t*(3-2*t);
  return {
    distance:start.distance+(end.distance-start.distance)*ease,
    turn:wrap(start.turn+wrap(end.turn-start.turn)*ease),
    tilt:start.tilt+(end.tilt-start.tilt)*ease,
  };
}
