import {Vector3,type Camera} from 'three';
import type {XYZ} from '../repertory/staging';
import {butterflyAt} from '../repertory/butterfly';
import {windowCloth} from '../repertory/viewpoint';
import type {Beat} from './journey';

// Mark the stage itself. The two butterflies circle their respective rails
// during inspection. They use the same path and clock as their pins.
const anchors:Record<string,XYZ>={
  bolt:[0,1.13,-.156],lamp:[1.32,2.13,-.789],ring:[-.205,1.149,.135],eave:[1.32,2.05,.789],
  threshold:[-1.087,.793,.04],qing:[-.048,.977,-.78],
  paper:[-.38,1.42,.08],bridge:[1.015,.036,.986],sleeve:[.411,1.098,-.69],
  balsam:[-.83,.033,.58],pomegranate:[-.29,.022,.74],
  rock:[1.29,1,-1.38],turn:[-1.82,.35,-2.32],hoe:[1.29,.746,-1.52],earth:[1.03,.068,-1.02],
};
export const flutterTime=(s:number,i:number)=>i===0?.292+.029*Math.sin(s*2.68)+.007*Math.sin(s*5.36):.817+.037*Math.sin(s*2.09+.8)+.008*Math.sin(s*4.11);
export function item(focus:string,t:number,s:number){
  if(focus==='wingA'||focus==='wingB'){
    const i=Number(focus==='wingB');
    return butterflyAt(flutterTime(s,i),i);
  }
  if(focus==='kerchief'){
    const [x,y,z]=windowCloth(t).position;
    return [x,y-.137,z] as XYZ;
  }
  return anchors[focus];
}
export function markScene(n:Beat,camera:Camera,t:number,wind:number,host:HTMLElement,buffer:Vector3){
  if(!n.inspect)return;
  camera.updateMatrixWorld();
  n.inspect.forEach((spot,i)=>{
    const at=item(spot.focus!,t,wind);
    if(!at)return;
    const v=buffer.fromArray(at).project(camera);
    if(!Number.isFinite(v.x)||!Number.isFinite(v.y))return;
    // Keep the controls reachable at the edges of a panned frame.
    const x=Math.max(6,Math.min(94,50+v.x*50));
    const y=Math.max(22,Math.min(69,50-v.y*50));
    host.style.setProperty('--aim'+i+'x',x.toFixed(2)+'%');
    host.style.setProperty('--aim'+i+'y',y.toFixed(2)+'%');
  });
}
