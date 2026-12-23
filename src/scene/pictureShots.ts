import type {Placement} from './sitePlacements';
import type {Vec3} from '../data/types';
import {pictureView} from '../repertory/pictureCamera';

// A west-wall bay beside the existing worktable. Both chapters use the
// same floor, with an open aisle behind the visitors for the late arrival.
const base:Vec3=[-6.327,.587,-7.765],yaw=Math.PI/2;
const local=([x,y,z]:Vec3):Vec3=>[base[0]+z,base[1]+y,base[2]-x];

export function pictureLens(beat:string,phase:number,aspect:number){
  const {eye,aim,fov,spread}=pictureView(beat,phase,aspect);
  return {eye:local(eye),aim:local(aim),vertical:Math.min(78,Math.max(fov,2*Math.atan(spread/aspect)*180/Math.PI))};
}

function picture(beat:string,winter=false):Placement{
  const {eye,aim,spread}=pictureView(beat,0,1.9);
  return {base,yaw,eye:local(eye),aim:local(aim),spread,season:winter?'winter':'autumn',indoor:true,night:false};
}

export const pictureShots:Record<string,Placement>={
  'original80.048.picture/uncover':picture('uncover'),
  'original80.048.picture/recognize':picture('recognize'),
  'original80.048.picture/tease':picture('tease'),
  'original80.050.urge/ask':picture('ask',true),
  'original80.050.urge/enter':picture('enter',true),
};
