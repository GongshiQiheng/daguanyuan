import {ease,mix,type XYZ} from './staging';

export type Bearer='wangxifeng'|'xiaohong';
export const recordWidth=.26,recordDepth=.122;
export const edgeDown=.804,fingersOff=.833,laidFlat=.86;
// The unoccupied strip on chamber.glb is z=.448 to .602, y=.760.
// Anchor the front fold as the short edge tilts onto the cedar surface.
const filed:XYZ=[.351,.763,.529];

export function recordFrame(id:Bearer,t:number){
  const step=1-ease(t,.01,.542);
  const offer=ease(t,.552,edgeDown),close=ease(t,fingersOff,laidFlat);
  const show=ease(t,.275,.534),lift=4*offer*(1-offer);
  // Lift the slip past the desk lamp, then present it at chest height.
  const carry=mix(1.126,id==='xiaohong'?1.012:1.082,ease(t,.134,.517));
  const tilt=mix(.908+.11*show,.395,offer)*(1-close);
  const yaw=(-.768-.259*step)*(1-offer),roll=.057*(1-offer);
  const rest=recordDepth*.5;
  const position:XYZ=[
    mix(.381+.651*step,filed[0],offer)-.033*lift,
    mix(carry,filed[1]+rest*Math.sin(tilt),offer)+.032*lift,
    mix(.115+.019*step,filed[2]+rest*(1-Math.cos(tilt)),offer),
  ];
  return {position,tilt,yaw,roll};
}

export function recordPoint(id:Bearer,phase:number):XYZ{
  return recordFrame(id,phase).position;
}
