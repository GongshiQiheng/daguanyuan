import {between,compose,ease,mix,type XYZ} from './staging';

// Keep the garden camera independent of the lazy actor and theatre code.
export const basketShot='original80.059.revisit/moment';
export const hook:XYZ=[1.083,1.483,.164];
export const hang=(t:number)=>ease(t,.736,.943);
// A leafy, arched handle woven from the same fresh willow as the basket.
// Coordinates on this curve are shared by the model, both handovers and
// the final resting position under the hook.
export function handleHeight(x:number){
  return .173+.17*Math.sqrt(Math.max(0,1-(x/.124)**2));
}
export function basketAt(t:number):XYZ{
  const present=ease(t,.016,.219),lift=ease(t,.273,.462),pass=ease(t,.526,.722);
  const rise=hang(t);
  return [mix(-.493+.151*present+.347*lift+.357*pass,hook[0],rise),
    mix(.844+.044*present+.073*lift-.066*pass,hook[1]-.337,rise)+.034*between(t,.831,.983,.078),
    mix(.181+.043*present+.084*lift-.069*pass,hook[2],rise)+.147*between(t,.731,.986,.096)];
}

// A cut to the writer's side keeps the three characters upright without
// running the camera through his arm or through the inkstone.
export function studyAngle(key:string,t:number,aspect:number){
  const frame=(eye:XYZ,aim:XYZ,fov:number,spread:number)=>
    compose(eye,aim,Math.min(78,Math.max(fov,2*Math.atan(spread/aspect)*180/Math.PI)));
  if(key===basketShot){
    const open=ease(t,.063,.415),pass=ease(t,.484,.85);
    const [x,y,z]=basketAt(t);
    return frame([mix(x+.108,-.336+.539*pass,open),mix(y+.696,1.539,open),mix(z+1.854,3.352,open)],
      [mix(x,-.169+.417*pass,open),mix(y+.137,1.147+.043*pass,open),mix(z,.014,open)],
      mix(13.7,30.4,open),mix(.118,.397,open));
  }
  if(t<.227)return frame([.733,1.678,3.644],[.031,1.198,.108],32.4,.384);
  // Look across the nib while it is moving. Looking along the shaft
  // would let the writing hand cover the newly drawn strokes.
  if(t<.723)return frame([.037,2.679,.112],[.116,.788,.741],12.6,.125);
  if(t<.879)return frame([-.483,1.601,2.876],[.466,1.259,.087],24.1,.267);
  const final=ease(t,.875,.983);
  return frame([.276,2.668,.337],[.087+.034*final,.788,.741-.013*final],
    13.7-1.96*final,.122-.019*final);
}
