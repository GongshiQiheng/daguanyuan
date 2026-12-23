import page from '../../data/canon/morning.json';
import sets from '../../config/playhouses.json';
import type {RepertoryBeat,RepertoryCue} from './data';
import type {Performance} from './director';
import {compose,ease,forward,mix,type Frame,type Lens,type XYZ} from './staging';

// A garden tableau has no textual edition or chapter reference. Zero is
// outside every public chapter, including the continuation at 81–120.
const cues:Record<string,RepertoryCue>={enter:'walk',listen:'turn',leaf:'read'};
const beats:RepertoryBeat[]=page.shots.map(({id,text,direction,durationMs})=>({
  id,text,direction,durationMs,actors:[{id:page.actorId,cue:cues[id],slot:'center'}],
  voices:[],paragraphIds:[],observations:[],
}));
export const morning={
  origin:'garden' as const,id:page.id,chapter:0 as const,location:page.location,beats,
  title:page.title,placeId:page.placeId,characterIds:[page.actorId],paragraphIds:[] as string[],
};
export const morningScript=page;
export const morningPlan=(beat:RepertoryBeat,detail:boolean):Performance=>({
  scene:morning,beat,id:morning.id+'/'+beat.id,visible:beat.actors,away:[],detail,
  set:beat.id==='leaf'?'study':'lunargate',night:false,second:false,
});

const marks=sets.sets.lunargate.marks;
const from=marks.approach.position,to=marks.turn.position;
const [x,y,z]=marks['bird.perch'].position;
export const perch:XYZ=[x,y,z];
export const birdEye:XYZ=[x-.026,y+.111,z+.012];
export const notes=[.089,.413] as const;
export function chirp(t:number){
  return notes.reduce<number>((total,at)=>total+ease(t,at-.012,at+.013)*(1-ease(t,at+.024,at+.054)),0);
}

// Ramp through the first and last footfall without accelerating in the
// middle of the gate. Carry the last planted mark into the reverse angle.
export function morningMark(id:string,t:number){
  if(id==='enter'){
    const u=Math.min(1,t/.935),r=.167;
    const arc=(u<r?.5*u*u/r:u>1-r?1-r-.5*(1-u)**2/r:u-.5*r)/(1-r);
    return forward(mix(from[0],to[0],arc),mix(from[2],to[2],arc),.153,
      ease(t,0,.14)*(1-ease(t,.783,.935)),-.077+.061*arc,.066+.054*Math.sin(Math.PI*arc));
  }
  if(id==='listen'){
    const turn=ease(t,.193,.695);
    const orient=ease(t,.139,.607);
    const look=.153+2.038*orient-.087*ease(t,.762,1);
    const yaw=.153+1.427*turn;
    return forward(to[0],to[2],yaw,Math.sin(Math.PI*turn)*.63,
      Math.min(.606,look-yaw)-.016,.066-.389*ease(t,.156,.667)+.009*ease(t,.8,.95));
  }
  return forward(-.34,-.48,.414,0,0,0);
}

export function morningFrame(id:string,t:number,aspect:number,lens:Lens):Frame{
  const view=composeMorning(id,t,aspect,lens);
  // Keep the hands, the branch and the outer edge of the paper inside
  // a very narrow vertical viewport. Preserve the horizontal aperture.
  if(aspect<.59)view.fov=Math.min(84,360/Math.PI*Math.atan(Math.tan(view.fov*Math.PI/360)*.59/Math.max(.1,aspect)));
  return view;
}

function composeMorning(id:string,t:number,aspect:number,lens:Lens):Frame{
  const m=morningMark(id,t);
  const wide=lens==='wide',portrait=lens==='portrait';
  const narrow=1-ease(aspect,.74,1.65);
  if(id==='enter'){
    if(wide)return compose([-.83,1.17,5.53],[0,1.16,0],35+narrow*7);
    if(portrait)return compose([.47+m.x,1.503,1.81+m.z],[m.x,1.41,m.z],24+narrow*9);
    const drift=ease(t);
    return compose([-.57+drift*1.09,1.409-.04*drift,5.42+.19*drift],
      [.58*m.x,1.252-.28*drift,.34*m.z],32.6+narrow*7);
  }
  if(id==='listen'){
    if(wide)return compose([1.226,1.295,5.27],[.686,1.096,.815],36+narrow*7);
    if(portrait){
      const glide=ease(t,.117,.781);
      return compose([1.03+.893*glide,1.457-.187*glide,2.91-1.237*glide],
        [m.x,1.424+.017*glide,m.z],19.5-1.1*glide+narrow*4);
    }
    if(t<.354){
      const hold=ease(t,.032,.32);
      return compose([.846+.227*hold,1.521,3.226],[m.x+.113*hold,1.413+.052*hold,m.z],21+narrow*6);
    }
    if(t<.582){
      const u=ease(t,.354,.582);
      return compose([.285+.104*u,1.837,3.094-.133*u],[x-.012,y+.07,z],8.52+narrow*4.1);
    }
    const u=ease(t,.582,.998);
    return compose([1.379-.16*u,1.636,3.651-.13*u+.871*narrow],[.733,1.534+.061*u,1.172],29+narrow*17);
  }
  if(wide)return compose([.726,1.274,4.238],[.008,1.064,-.51],31+narrow*5);
  if(portrait)return compose([.951,1.29,.809],[m.x+.047,1.065,m.z+.161],22+narrow*4);
  if(t<.263)return compose([.089,1.283,3.241-.403*ease(t,0,.263)],[m.x+.24-.194*narrow,1.111,m.z],26+narrow*6);
  if(t<.549){
    const glide=ease(t,.263,.549);
    return compose([-.414+.102*glide,1.541,-.387-.018*glide],[-.164,.883,-.079],27+narrow*26);
  }
  return compose([.806-.327*ease(t,.549,1),1.15,1.284],[m.x+.069,1.025,m.z+.216],23.5+narrow*10);
}
