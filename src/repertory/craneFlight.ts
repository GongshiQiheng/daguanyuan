import {clamp,ease,forward,mix,type XYZ} from './staging';

export const moonPoem='original80.076.moon-poem';
export const stageWaterY=-.296;
export const stonePickup=.241,stoneRelease=.506,stoneSplash=.64;
export const verseClap=.787;
const heading=-2.461;
// Keep both actors on the level path, behind the lowest bank stones,
// including the outside arc of the skirts while pivoting.
const daiyuZ=.173,bankZ=.218;
const launch:XYZ=[.194,1.093,.382];
const startSwing=.465;
const splashX=-1.83,splashZ=-3.03;
const airTime=stoneSplash-stoneRelease;
const fall=4.905*(5*airTime)**2;
const place=(x:number,y:number,z:number):XYZ=>[
  .64+x*Math.cos(heading)+z*Math.sin(heading),y,bankZ-x*Math.sin(heading)+z*Math.cos(heading)];
export const stoneKeys=[
  {drop:0,lean:0},{drop:.096,lean:.336},{drop:.218,lean:.672},
  {drop:.344,lean:.955},{drop:.417,lean:1.184},
];
export const stoneCursor=(t:number)=>4*ease(t,.07,stonePickup)*(1-ease(t,.269,.438));

// The same handoff feeds the pebble mesh, the arm solve and the splash.
// The pickup follows the shoulder above the bending waist, then the hand
// draws back and swings underarm.
function pickup(t:number){
  const v=t<stonePickup?4:stoneCursor(t),i=Math.min(3,Math.floor(v));
  const a=stoneKeys[i],b=stoneKeys[i+1];
  const down=mix(a.drop,b.drop,v-i),lean=mix(a.lean,b.lean,v-i);
  const rise=1-v/4,draw=ease(t,.396,startSwing);
  return place(.254+.118*rise+.045*draw,
    .036+.417-down+.655*(Math.cos(lean)-Math.cos(1.184))+.068*rise+.022*draw,
    .754+.655*(Math.sin(lean)-Math.sin(1.184))-.109*rise-.124*draw);
}

export function hurledStone(t:number,waterY=stageWaterY):XYZ{
  if(t<startSwing)return pickup(t);
  const [x,y,z]=place(...launch);
  if(t<stoneRelease){
    // Match the velocity of the ballistic arc at the instant of release.
    const u=(t-startSwing)/(stoneRelease-startSwing),arc=ease(u);
    const tangent=u*u*(u-1)*(stoneRelease-startSwing)/airTime;
    const [a,b,c]=pickup(startSwing);
    return [mix(a,x,arc)+(splashX-x)*tangent,
      mix(b,y,arc)+(waterY-y+fall)*tangent,
      mix(c,z,arc)+(splashZ-z)*tangent];
  }
  const k=clamp((t-stoneRelease)/airTime);
  return [mix(x,splashX,k),mix(y,waterY,k)+fall*k*(1-k),mix(z,splashZ,k)];
}

// Follow the release tangent for another hand's breadth. Brake the
// arm while lifting the open palm, then let the contact solver ease off.
export function throwingHand(t:number,waterY=stageWaterY):XYZ{
  if(t<=stoneRelease)return hurledStone(t,waterY);
  const [x,y,z]=place(...launch),span=.019;
  const motion=span*(1-(1-clamp((t-stoneRelease)/span))**5)/5;
  const k=motion/airTime;
  return [mix(x,splashX,k),y+(waterY-y+fall)*k+.076*ease(t,stoneRelease,.544),mix(z,splashZ,k)];
}

export function moonMark(beat:string,id:string,t:number){
  const left=id==='daiyu';
  if(beat==='water')return left?forward(-.64,daiyuZ,1.934+1.471*ease(t,.042,.344)):forward(.64,bankZ,heading);
  if(beat==='crane'){
    const follow=ease(t,.073,.963),step=ease(t,.114,.874);
    return left?forward(-.64,daiyuZ,3.405-1.386*follow):
      forward(.64+.107*step,bankZ-.027*step,heading-.799*step);
  }
  return left?forward(-.64,daiyuZ,2.019):forward(.747,bankZ-.027,heading-.799+1.889*ease(t,.02,.327));
}

// The fifth stroke levels into a glide. The first back-sweep of the feet
// clears the water with the wrists still above the shoulders.
export function craneFlight(t:number,waterY=stageWaterY){
  const lift=ease(t,0,.137),glide=ease(t,.825,1);
  const flap=33*t;
  const sweep=.31+.82*Math.cos(flap);
  const up=mix(sweep,.28,glide)+.056*Math.sin(t*10);
  const flex=(.20*Math.sin(flap-.77)+.215*Math.max(0,-Math.sin(flap)))*(1-glide);
  const pitch=.23-.17*t-.032*Math.sin(flap-.43);
  // Start the toes on the surface, then join the original climb once
  // the first downstroke has cleared the water.
  const takeoff=(waterY+.138)*(1-ease(t,.017,.165));
  return {
    x:-1.87+5.81*t,z:-3.03-1.82*t,
    y:takeoff+.451+.42*lift+2.10*ease(t,.07,.967)-.059*Math.sin(flap)*(1-glide),
    pitch,up,flex,
    leg:.23+1.18*ease(t,.01,.202)-pitch,
    neck:-pitch+.107*(1-lift)+.044*Math.sin(flap+.3)
  };
}
