import type {Performance} from './director';
import type {RepertoryActor} from './data';
import {between,compose,ease,forward,mix,type Lens} from './staging';

export const arrival='original80.076.miaoyu-arrives';

// All three beats share the same narrow strip above the waterline. The
// first beat has no Miaoyu model, only the off-screen voice in the score.
export function creekMark(p:Performance,a:RepertoryActor,t:number){
  if(p.scene.id!==arrival)return;
  const voice=p.beat.id==='voice',enter=p.beat.id==='appear';
  if(a.id==='miaoyu'){
    if(enter){
      const walk=ease(t,.049,.629),face=ease(t,.354,.667);
      return forward(mix(-1.119,-.003,walk),-.496+.263*ease(t,.271,.657),
        1.414-1.281*face,.709*between(t,.049,.661,.112),-.181*between(t,.047,.728,.199)
        +.381*between(t,.631,1,.17),.137*between(t,.517,.894,.176));
    }
    const leave=ease(t,.646,.954),step=ease(t,.746,1);
    return forward(-.003+.159*step,-.233-.052*step,.133+1.191*leave,.492*between(t,.682,1,.135),
      -.454*between(t,.018,.538,.179)+.362*between(t,.321,.873,.184),.086*between(t,.281,.629,.133));
  }
  if(a.id==='daiyu'){
    // Turn toward the call, then follow the visitor around the stone.
    const swing=voice?ease(t,.213,.818):enter?1-ease(t,.218,.63):0;
    const twist=voice?1.421+2.292*swing:enter?1.375+2.338*swing:1.375;
    const step=voice?between(t,.185,.848,.18):enter?between(t,.211,.656,.118):0;
    return forward(-.703,.065,twist,.339*step,
      voice?.373*between(t,.077,.716,.165):enter?-.279*between(t,.098,.628,.125):0,
      voice?-.13*between(t,.115,.859,.23):.056*between(t,.53,.82,.123));
  }
  const watch=voice?ease(t,.116,.731):enter?1-ease(t,.23,.722):0;
  return forward(.742,-.004,-1.233-.41*watch,0,voice?-.182*watch:0,voice?-.168*between(t,.077,.769,.236):-.023);
}

export function creekView(b:string,t:number,aspect:number,wide=false){
  const phone=1-ease(aspect,.46,1.22);
  if(wide)return compose([-.34,1.622,4.638+1.419*phone],[-.204,.933,-.161],35);
  if(b==='voice'){
    const shift=ease(t,.118,.923);
    return compose([.817-.993*shift,1.458,3.173+.844*phone],[-.231*shift,1.226,-.041],29);
  }
  if(b==='appear'){
    const move=ease(t,.063,.847);
    return compose([-1.992+2.334*move,1.561-.103*move,4.265-.71*move+1.082*phone],
      [-.493+.532*move,1.026+.092*move,-.134],33);
  }
  const leave=ease(t,.55,.977);
  return compose([.773+.491*leave,1.461+.092*leave,3.407+.433*leave+.89*phone],[.111+.159*leave,1.15,-.041],29);
}

export function creekFrame(p:Performance,t:number,lens:Lens,aspect:number){
  if(p.scene.id!==arrival)return;
  if(lens==='portrait')return;
  return creekView(p.beat.id,t,aspect,lens==='wide');
}
