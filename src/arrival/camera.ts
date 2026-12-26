import type {GardenPoint as Point,GardenPose,GuideData} from './transfer';
export type Place=GuideData['places'][number];

const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add=(a:Point,b:Point,k=1):Point=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:Point):Point=>add([0,0,0],a,1/Math.hypot(...a));
const limit=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

function basis(forward:Point,width:number,height:number){
  const right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  const aspect=width/height,ty=Math.min(Math.tan(19*Math.PI/180),Math.tan(29*Math.PI/180)/aspect);
  return {right,up,forward,ty,tx:ty*aspect};
}

export function viewOf(pose:GardenPose,w:number,h:number){
  const {position:eye,target}=pose;
  const v=basis(unit(add(target,eye,-1)),w,h);
  const project=(point:Point)=>{
    const local=add(point,eye,-1),depth=dot(local,v.forward);
    return {x:w*.5*(1+dot(local,v.right)/v.tx/depth),y:h*.5*(1-dot(local,v.up)/v.ty/depth),depth};
  };
  return {...v,eye,project};
}

// These two frames mirror cameraFraming.ts, without importing Three. The
// parity test covers portrait, landscape and every authored courtyard.
export function welcome([,,x,y,z]:Place,width:number,height:number):GardenPose{
  const s=width<height?1.12:1;
  return {position:[x+52*s,y+28*s,z+95*s],target:[x,y+8,z]};
}
export function placeFrame(place:Place,w:number,h:number,close:boolean):GardenPose{
  const min=place[5],max=place[6],target=add([0,0,0],add(min,max),.5);
  const direction=unit([.32,close?.42:.8,1]);
  const {right,up,tx,ty}=basis(add([0,0,0],direction,-1),w,h);
  let distance=.1;
  for(const x of [min[0]-.6,max[0]+.6])for(const y of [min[1]-.6,max[1]+.6])for(const z of [min[2]-.6,max[2]+.6]){
    const local=add([x,y,z],target,-1);
    distance=Math.max(distance,Math.max(Math.abs(dot(local,right))/tx,Math.abs(dot(local,up))/ty)/.84+dot(local,direction));
  }
  return {position:add(target,direction,1.025*distance),target};
}

// Orbit, pinch and pan in camera space. Keep the target in the walkable
// garden and never let the eye dip below the water.
export function moveView(pose:GardenPose,w:number,h:number,dx:number,dy:number,zoom:number,pan:boolean):GardenPose{
  const v=viewOf(pose,w,h),offset=add(pose.position,pose.target,-1);
  const distance=limit(Math.hypot(...offset)*zoom,12,650);
  const yaw=Math.atan2(offset[0],offset[2])-(pan?0:dx*3/h);
  const pitch=limit(Math.asin(-v.forward[1])+(pan?0:dy*2.7/h),.035,Math.PI/2-.13);
  const step=2*distance*v.ty/h;
  const target=pan?add(add(pose.target,v.right,-dx*step),v.up,dy*step):[...pose.target] as Point;
  target[0]=limit(target[0],-150,150);target[2]=limit(target[2],-150,150);target[1]=limit(target[1],.8,40);
  const r=distance*Math.cos(pitch);
  return {target,position:add(target,[r*Math.sin(yaw),distance*Math.sin(pitch),r*Math.cos(yaw)])};
}
