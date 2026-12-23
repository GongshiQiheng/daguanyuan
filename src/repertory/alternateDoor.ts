import type {Performance} from './director';
import type {RepertoryActor} from './data';
import type {Contact} from './movement';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark} from './staging';

const gate='original80.026.closed-door';
const original=(p:Performance)=>p.set==='gate'&&p.scene.id===gate;
const gateMax=.921;
export function doorPosition(p:Performance,t:number){
  if(!original(p))return;
  if(p.beat.id==='if-face')return gateMax;
  if(p.beat.id==='if-unbolt')return gateMax*ease(t,.51,.957);
}

/** Lift and draw the removable crossbar on the inner side. The cut to
 * Daiyu's side leaves it below frame before the two panels swing. */
export function boltAt(t:number){
  const lift=ease(t,.128,.225),withdraw=ease(t,.188,.267),lower=ease(t,.261,.407);
  return {y:.121*lift-.455*lower,z:-.145*withdraw-.125*lower,visible:t<.422};
}
export function answerMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  if(!original(p))return;
  switch(p.beat.id){
    case 'if-voice':case 'if-listen': {
      const pause=between(t,.065,.747,.197);
      const move=ease(t,.22,.842);
      return forward(-.39+.39*move,-.78+.259*move,.90*(1-move),between(t,.25,.807,.204),
        -.282*pause,.032+.086*pause);
    }
    case 'if-stay':{
      const step=ease(t,.107,.477);
      return forward(.044+.05*step,.56-.099*step,2.534-.074*step,between(t,.107,.482),.067,.156-.242*between(t,.392,.909,.202));
    }
    case 'if-own':
      return forward(-.072*ease(t,.438,.881),-.521-.108*ease(t,.374,.829),-.153*ease(t,.11,.375),
        0,-.26*between(t,.523,.985),.261*ease(t,.436,.724));
    case 'if-unbolt':{
      const radians=1.41*doorPosition(p,t)!;
      return forward(0,-.521-.619*Math.sin(radians)-.026*between(t,.171,.421),.134*between(t,.313,.743),
        between(t,.565,.915,.106),-.132,.259*between(t,.037,.489,.116));
    }
    case 'if-face': {
      const step=ease(t,.03,.424);
      return a.id==='qingwen'?forward(-.218*step,-1.117+.359*step,.245*step,between(t,.036,.419,.098),.056,.182*ease(t,.415,.757)):
        forward(.126,.541,2.881,0,.041+.172*between(t,.03,.483,.188),.163-.198*between(t,.217,.769,.131));
    }
  }
}
export function answerAngle(p:Performance,t:number,lens:Lens):Frame|undefined{
  if(!original(p))return;
  const wide=lens==='wide';
  switch(p.beat.id){
    case 'if-voice':case 'if-listen':
      return wide?compose([1.744,1.605,-3.44],[-.137,1.118,-.583],36):
        compose([1.564+.15*t,1.408,-.836+.293*t],[-.393+.329*ease(t,.187,.772),1.298,-.597],30);
    case 'if-own':
      return wide?compose([-1.71,1.458,-3.418],[0,1.163,-.46],36):compose([-1.596+.249*t,1.477,-1.113+.137*t],[-.052,1.313,-.553],30);
    case 'if-stay':
      return wide?compose([2.011,1.603,3.52],[0,1.169,.251],36):compose([1.301,1.456,1.634-.276*t],[.115,1.286,.433],29);
    case 'if-unbolt':{
      if(t<.317)return wide?compose([1.496,1.579,-2.834],[.012,1.133,-.126],37):
        compose([1.073,1.593,-1.316],[-.018,1.143-.356*ease(t,.267,.42),-.173],30);
      return compose([.216-.203*t,1.519,wide?4.426:1.58-.203*ease(t,.667,.956)],[0,1.281,-.338],wide?36:33);
    }
    case 'if-face':{
      if(wide)return compose([1.238,1.554,4.16],[0,1.056,0],35);
      if(t<.526)return compose([-.467,1.496,1.743],[-.221+.193*t,1.261,-.284],31);
      return compose([.432,1.46,-1.473],[.072,1.287,.186],29);
    }
  }
}
export function answerContacts(p:Performance,id:string,t:number):Contact[]{
  if(!original(p))return [];
  if(id==='daiyu'&&p.beat.id==='if-stay')
    return [{side:'left',point:[.205,1.161,.163],weight:1-ease(t,.032,.388),curl:.38}];
  if(id!=='qingwen')return [];
  const b=p.beat.id;
  if(b==='if-listen'||b==='if-voice'||b==='if-own'){
    const on=b==='if-own'?1-ease(t,.137,.747):ease(t,.639,.917);
    return [{side:'right',point:[.19,1.263,-.151],weight:on,curl:.157}];
  }
  if(b!=='if-unbolt')return [];
  const bar=boltAt(t);
  return (['left','right'] as const).map(side=>{
    const sign=side==='left'?-1:1;
    if(t<.423)return {side,point:[sign*.236,1.129+bar.y,-.146+bar.z],weight:between(t,0,.412,.063),curl:.712};
    const a=doorPosition(p,t)!*1.41;
    const x=1.04-.774*Math.cos(a)+.114*Math.sin(a);
    const z=-.774*Math.sin(a)-.114*Math.cos(a);
    return {side,point:[sign*x,1.223,z],weight:between(t,.423,.79,.098),curl:.384};
  });
}
