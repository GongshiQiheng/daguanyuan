import {Vector3,type Group} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,clamp,compose,ease,forward,mix,type Frame,type Lens,type XYZ} from './staging';

export const splashAt=.273;
export const strikeAt=.488;
export const landsAt=.731;
export const splash:XYZ=[-.891,-.296,2.786];

export function fishingMark(p:Performance,a:RepertoryActor,t:number){
  const id=a.id,b=p.beat.id;
  const surprise=b==='moment'?between(t,splashAt,.716,.074):0;
  const look=b==='moment'?ease(t,.533,.817):b==='repay'?1:b==='catch'?1-ease(t,.014,.211):0;
  const water=.359-.241*surprise-.322*look;
  if(id==='baoyu'){
    const enter=b==='moment'?ease(t,.397,.918):1;
    return forward(-2.657+1.013*enter,.136+.216*enter,1.114-.347*enter,
      b==='moment'?between(t,.381,.933,.111):0,.244,b==='catch'?.211+.172*ease(t,.454,.689):.083);
  }
  if(id==='tanchun'){
    const follow=b==='catch'?ease(t,.523,.761):0;
    return forward(-.187,1.287,-.084-1.218*look+.734*follow,0,-.123-.385*look+.256*follow,water-.163*follow);
  }
  if(id==='daishu')return forward(1.158,.49,-.35,0,-.042,.313-.168*ease(t,.574,.776));
  if(id==='liwen')return forward(-.926,1.232,.502-1.437*look,0,-.091-.476*look,water-.038);
  if(id==='liqi')return forward(.493,1.045,-.361-.681*look,0,-.187-.226*look,water);
  return forward(1.167,.883,-.613-.662*look,0,-.109-.274*look,water-.058);
}

// A single bamboo pole. The wrist and the tackle share the same axis;
// rewinding a close-up can never send a float through another actor.
export function tackle(beat:string,t:number){
  const start=beat==='catch',strike=start?ease(t,strikeAt,.621):0;
  const turn=beat==='repay'?1:beat==='moment'?ease(t,.533,.817):start?1-ease(t,.014,.211):0;
  const reach=beat==='moment'?between(t,splashAt,.829,.12):0;
  const cast=start?1-ease(t,.023,.157):0;
  const sweep=start?ease(t,.555,.776):0;
  const yaw=-.152-.392*turn+1.14*sweep;
  const pitch=.029+.108*turn+.146*reach+.297*cast+.561*strike-.291*sweep;
  const c=Math.cos(pitch),s=Math.sin(pitch);
  const axis:XYZ=[Math.sin(yaw)*c,s,Math.cos(yaw)*c];
  const grip:XYZ=[-.029-.493*turn+.139*sweep,1.026+.145*turn+.071*reach+.201*strike,1.619-.394*turn-.164*sweep];
  const tip=axis.map((n,i)=>grip[i]+1.67*n) as XYZ;
  const sink=start?.219*between(t,.41,.559,.059):0;
  const bob=.018*Math.sin(19*t+1.22);
  const cork:XYZ=[-.358+.107*Math.sin(4*t)-.661*turn,-.271+bob-sink+.987*cast,3.117-.648*turn-.491*cast];
  const land:XYZ=[.851,.061,1.469];
  const u=clamp((t-.514)/(landsAt-.514));
  const scoop=start?ease(t,.834,.982):0;
  const wriggle=start?between(t,landsAt,.931,.03):0;
  // The pole pulls the fish up until the line goes slack. At the apex
  // a short ballistic fall begins at zero vertical velocity.
  const airborne=(landsAt-.514)*8.6;
  const fall=.411;
  const apex=land[1]+4.905*fall*fall;
  const after=(u-1)*airborne+fall;
  const height=after<0?mix(-.376,apex,ease(u,0,1-fall/airborne)):apex-4.905*after*after;
  const fish:XYZ=[mix(-.22,land[0],u)-.035*scoop,
    height+.252*scoop+.054*wriggle*Math.abs(Math.sin(82*t)),
    mix(3.154,land[2],u)-.122*scoop];
  if(start&&u>0){
    const clear=ease(u,.003,.111);
    const slack=ease(t,.698,.802);
    const loose:XYZ=[tip[0]+.154*Math.sin((t-.801)*21),tip[1]-1.298,tip[2]-.09];
    for(let i=0;i<3;i++)cork[i]=mix(cork[i],mix(fish[i],tip[i],.289),clear);
    for(let i=0;i<3;i++)cork[i]=mix(cork[i],loose[i],slack);
  }
  return {axis,grip,tip,cork,fish,land,showFish:start&&t>.514,scoop,u};
}
export function brick(t:number){
  const u=clamp((t-.047)/(splashAt-.047)),seconds=(splashAt-.047)*5.3;
  return {visible:t>.047&&t<splashAt,point:[
    mix(-2.605,splash[0],u),mix(1.471,splash[1],u)+4.905*seconds*seconds*u*(1-u),
    mix(.76,splash[2],u)] as XYZ};
}
export function fishingAct(rig:Rig,root:Group,p:Performance,id:string,t:number,lean:number){
  const b=p.beat.id;
  if(id==='tanchun'){
    const {grip}=tackle(b,t);
    reach(rig,'right',new Vector3(...grip),1);
    morph(rig.rightHand,'grasp',.91);
    if(b==='repay'){
      reach(rig,'left',new Vector3(-.589,1.203,1.057),between(t,.381,.876,.151));
      morph(rig.leftHand,'grasp',.169);
    }
  }
  if(id==='daishu'){
    const {fish}=tackle(b,t);
    const catchFish=ease(t,.545,.735);
    const settle=ease(t,.72,.839);
    for(const side of ['left','right'] as const){
      const finger=new Vector3(...fish);
      finger.x+=side==='left'?-.049:.049;
      // Keep the hands above the stone until the fish lands, and then
      // let the palms converge under its belly before they rise together.
      finger.x+=(side==='left'?-.097:.097)*(1-settle);
      finger.y=mix(.261,fish[1]-.008,settle);
      finger.z=mix(1.224,fish[2]-.013,settle);
      reach(rig,side,finger,catchFish);
      morph(rig[side+'Hand'],'grasp',.098+.155*catchFish);
    }
    rig.head.rotation.x+=.142*lean;
  }
  if(id==='baoyu'&&b==='moment'){
    // A short hop off the rear rock, feet back down before the first stride.
    const jump=Math.sin(Math.PI*clamp((t-.382)/.09));
    root.position.y+=.079*jump;
    rig.rightArm.rotation.z+=.232*jump;
  }
}
export function fishingFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(lens==='portrait')return;
  const b=p.beat.id,wide=lens==='wide';
  const extra=.46*(1-ease(aspect,.85,1.31));
  if(wide)return compose([.163,2.019,5.913+extra],[-.089,.728,1.321],39);
  if(b==='float'){
    if(t<.243)return compose([.691,.361,4.268],[-.313,-.206,3.092],29);
    return compose([-.833+.817*t,1.53,4.641+extra],[-.146,1.168,1.134],32);
  }
  if(b==='moment'){
    if(t<.381)return compose([.477,1.251,4.332],[-.952,.02+.85*(1-ease(t,.061,.271)),2.749],36);
    const reveal=ease(t,.433,.756);
    return compose([-.03+.235*reveal,1.637,5.481+extra],[-.069-.132*reveal,1.228,.913],35-3*reveal);
  }
  if(b==='repay')return compose([-.651-.512*t,1.521,3.943+extra],[-.715,1.229,.922],31);
  if(t<.274)return compose([.216,1.343,4.586],[-.357,1.101,1.346],32);
  if(t<.49)return compose([.113,.246,4.203],[-.328,-.263,3.161],27);
  const fish=tackle(b,t).fish;
  const track=ease(t,.521,.742),pick=ease(t,.794,.977);
  return compose([.976-.281*track,1.314-.648*track,4.813-1.929*track],
    [mix(-.196,fish[0],track),.507-.225*track+.169*pick+.206*between(t,.557,.759,.068),2.523-.999*track],35-3*track);
}
