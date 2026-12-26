import {between,ease,mix,type XYZ} from './staging';

const centre:XYZ=[-.074,.753,.362];
const interval=.696/7;

// Seven descents on the existing sound cues. The hand, silk and an
// optional player prompt all refer to the same pin tip in stage space.
export const featherStitches=Array.from({length:7},(_,i)=>{
  const down=.12+i*interval;
  const point:XYZ=[
    centre[0]+.052-i*.017,
    centre[1]+.017,
    centre[2]+(i%2?-.034:.034)*(1-.053*(i-3)**2),
  ];
  return {pick:down-.036,down,lift:down+.024,point};
});

export function needlePause(t:number){
  return between(t,.346,.409,.026)+between(t,.544,.605,.026);
}

export function mendingAt(t:number,inspect:boolean,stitch:boolean,end:boolean){
  const i=Math.max(0,Math.min(6,Math.floor((t-.12)/interval+1e-7)));
  const current=featherStitches[i],next=featherStitches[Math.min(i+1,6)];
  const pause=t-current.down;
  const pass=ease(pause,.023,.085);
  // Draw the thread taut before moving to the next hole. Hold the hand
  // aloft on the third and fifth pull so she can catch her breath.
  const up=ease(pause,0,.024),hold=(i===2||i===4)?.061:.035;
  const descend=ease(pause,hold,interval);
  const lift=t<.12?.097*(1-ease(t,.051,.12)):up*(.136-(i===6?.094:.136)*descend);
  const progress=stitch?(i+up)/7:end?1:0;
  const center:XYZ=[
    centre[0]+(inspect?.677*(1-ease(t,.132,.756)):0),
    centre[1]+(inspect?.137*(1-ease(t,.398,.809)):0),
    centre[2]-(inspect?.1*(1-ease(t,.305,.552)):0),
  ];
  const pin:XYZ=[
    mix(current.point[0],next.point[0],pass),
    current.point[1]+lift,
    mix(current.point[2],next.point[2],pass),
  ];
  // A short raised brush after the fourth clock strike, never the needle.
  const brush=end?ease(t,.762,.879):0;
  if(end){
    const stop=ease(t,.893,.969);
    pin[0]=center[0]+.061-.113*brush+.049*stop;
    pin[1]=center[1]+.027+.062*(1-ease(t,.708,.759))+.035*stop;
    pin[2]=center[2]+.03;
  }
  const pierce:XYZ=[current.point[0],current.point[1]+.002,current.point[2]];
  return {progress,brush,center,pin,pierce,inspect,stitch,end};
}
