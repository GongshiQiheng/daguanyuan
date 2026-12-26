import type {WalkPoint} from './courtyardTrails';
import type {Cursor} from '../journey/ramble';

export const clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x));
export const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

// Eye coordinates stay on the measured line. Smoothing a corner by rounding
// its trajectory can carry the camera through the side of the rockery.
export function walkLine(points:WalkPoint[]){
  let length=0;
  const nodes=points.map(({eye,aim,name},i)=>{
    if(i){
      const prev=points[i-1].eye;
      length+=Math.hypot(eye[0]-prev[0],eye[1]-prev[1],eye[2]-prev[2]);
    }
    const x=aim[0]-eye[0],y=aim[1]-eye[1],z=aim[2]-eye[2];
    return {eye,name,at:length,pan:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))};
  });
  return {nodes,length};
}
export function sight(line:ReturnType<typeof walkLine>,cursor:Pick<Cursor,'distance'|'turn'|'tilt'>){
  const {nodes,length}=line;
  const at=clamp(cursor.distance,0,length);
  const segment=Math.max(1,nodes.findIndex(p=>p.at>=at));
  const a=nodes[segment-1],b=nodes[segment],t=(at-a.at)/(b.at-a.at);
  const pan=a.pan+wrap(b.pan-a.pan)*t+cursor.turn;
  const pitch=clamp(mix(a.pitch,b.pitch,t)+cursor.tilt,-1.39,1.39);
  return {x:mix(a.eye[0],b.eye[0],t),y:mix(a.eye[1],b.eye[1],t),z:mix(a.eye[2],b.eye[2],t),
    pan,pitch,station:t<.5?a:b};
}
export function moveAlong(cursor:Cursor,length:number,seconds:number){
  const dt=clamp(seconds,0,.07);
  return {distance:clamp(cursor.distance+cursor.advance*dt*1.72,0,length),
    turn:wrap(cursor.turn+cursor.rotate*dt*1.36)};
}
