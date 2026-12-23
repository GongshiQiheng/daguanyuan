import {clamp,ease,mix,type XYZ} from './staging';

export function chestTipping(t:number) {
  const flip=ease(t,.218,.518),land=ease(t,.563,.708);
  // Lift the rim close to the body, then throw the chest forward after
  // release. Rotating and translating it together pulled both hands clear.
  return {angle:1.846*flip-.2752*land, lift:.281*ease(t,.058,.33)-.306*land,
    depth:-.105*flip+.333*ease(t,.466,.708)};
}

// Chapter 74. A bundle first travels with the bottom of the case, slides
// out through the mouth, then rolls over. The arc slows as it spreads.
// Sharing one contact time keeps both players and the silk cue in step.
const release=(i:number)=>.344+i*.031;
export const clothLanding=(i:number)=>release(i)+1/4.15;
export function clothFlight(t:number,i:number){
  const {angle,lift,depth}=chestTipping(t);
  const u=clamp((t-release(i))*4.15);
  const x=[-.304,.304,0][i],y=.345+.009*i;
  const rise=y-.37+.408*ease(u,0,.439);
  const leave=ease(u,.232,.502);
  const side=ease(u,.244,1);
  const crest=.87+Math.sin(Math.PI*u)*(.047+.051*i);
  const center:XYZ=[
    mix(x,[-.599,.677,.019][i],side),
    mix(.37+lift+rise*Math.cos(angle),.05+crest*(1-u*u),leave),
    mix(.712+depth+rise*Math.sin(angle),.662+(i===1?.993:1.204)*u*(2-u),leave),
  ];
  return {u,center,
    pitch:mix(angle,Math.PI,ease(u,.278,.935)),
    yaw:[-.29,.458,-.128][i]*side,
    roll:Math.sin(Math.PI*side)*[-.382,.357,.284][i]};
}
export const toss=(t:number,i:number)=>clothFlight(t,i).center;
