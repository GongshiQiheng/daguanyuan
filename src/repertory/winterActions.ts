import type {Performance} from './director';
import type {RepertoryActor} from './data';
import type {Contact} from './movement';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const snowScenes={
  'original80.049.revisit':'roast',
  'original80.050.plum':'plum',
  'original80.050.brazier':'drum',
  'original80.050.snow-hill':'hill',
  'original80.050.snow-poem':'poem',
} as const;
export function winterScene(p:Performance){
  if(p.set!=='snow'||!Object.hasOwn(snowScenes,p.scene.id))return;
  return snowScenes[p.scene.id as keyof typeof snowScenes];
}

export function roasting(t:number) {
  const slip=ease(t,.055,.29),withdraw=ease(t,.276,.47);
  const wrist:XYZ=[-.058-.082*withdraw,1.092-.135*withdraw,.293-.105*withdraw];
  const bangle:XYZ=[-.098+.112*slip+.184*withdraw,1.091+.033*slip-.156*withdraw,.219+.125*slip-.122*withdraw];
  return {wrist,bangle,tilt:.59+.83*withdraw};
}
export function forkAt(t:number,side:number){
  const flip=between(t,side===1?.66:.396,side===1?.977:.776,.148);
  const turn=ease(t,side===1?.73:.46,side===1?.902:.674);
  const tip:XYZ=[side*(.137+.024*flip),.835+.081*flip,.52+.046*flip];
  const grip:XYZ=[side*(.326+.034*flip),1.044+.039*flip,.404+.037*flip];
  return {tip,grip,turn};
}

export const plumCut=.435;
export function plumAt(t:number) {
  const walk=ease(t,.005,.418),offer=ease(t,.463,.685),receive=ease(t,.747,.933);
  const x=.224-.182*walk,z=-.451+.711*walk;
  const grip:XYZ=[x+.236,1.315+.021*Math.sin(t*53)*(1-walk),z+.249];
  const cup:XYZ=[-.614+.219*offer+.227*receive,1.019+.158*offer-.06*receive,.482+.077*offer-.019*receive];
  return {x,z,walk,grip,cup,receive};
}

// 050 p104 names one little cup, one copper poker and a hand warmer.
// The rests between taps leave time to hear the answer before 一鼓绝.
export const strikes=[.484,.605,.841];
export function drumAt(t:number){
  const toast=between(t,.015,.379,.138),settle=ease(t,.233,.417);
  const cup:XYZ=[-.191+.235*toast,1.069+.218*toast-.083*settle,.404-.114*toast+.043*settle];
  const lift=ease(t,.309,.444),rest=ease(t,.894,.991);
  const knock=Math.max(...strikes.map(at=>between(t,at-.05,at+.05,.05)));
  const angle=.064+lift*(.515-.55*knock-.257*rest);
  const tip:XYZ=[.222-.064*lift,1.127+.017*lift+.054*lift*(1-knock),.502];
  const grip:XYZ=[tip[0]+.181*Math.cos(angle),tip[1]+.181*Math.sin(angle),tip[2]-.12];
  return {cup,toast,tip,grip,knock};
}

// Collated 050 p1, p2 and p4. Simplified characters on the prop only.
export const snowInk={head:'凤',first:'稻香老农',opening:'一夜北风紧',answer:'开门雪尚飘'} as const;
export function brushAt(p:Performance,t:number){
  const drum=winterScene(p)==='drum',roster=p.beat.id==='roster';
  const x=drum?-.728:0;
  // The writer faces the camera. First column on her right, top away
  // from the desk edge closest to her. The camera reads over her shoulder.
  const progress=drum?0:roster?ease(t,.464,.901):ease(t,.083,.959)*10;
  const cell=Math.min(9,Math.floor(progress));
  const scratch=drum?0:between(t,roster?.464:.083,roster?.901:.959,.065);
  const lower=drum?ease(t,.63,.804):1;
  const tip:XYZ=[x+.092+(cell>=5?.061:0)+.011*scratch*Math.sin(195*t),
    .953+(drum?.096*lower:.008*(1-scratch)+.006*Math.max(0,Math.cos(t*131))),
    (roster?.507:.485)-.042*(cell%5)+.009*scratch*Math.sin(t*91)];
  if(!drum){
    const clear=roster?ease(t,.738,.877):ease(t,.813,.9);
    tip[0]+=(roster?.152:.09)*clear;
    tip[1]+=.054*clear;
    tip[2]+=(roster?-.092:.075)*clear;
  }
  const angle=drum?1.52-1.371*lower:.154;
  const grip:XYZ=[tip[0]+.106*Math.sin(angle),tip[1]+.106*Math.cos(angle),tip[2]];
  return {x,tip,grip,angle,progress};
}

export function winterMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined {
  const id=a.id;
  switch(winterScene(p)){
    case 'roast':
      if(id==='pinger')return forward(0,.002,0,0,-.14+.27*t,.235+.14*ease(t,.252,.5));
      return id==='xiangyun'?forward(-.631,.302,.91,0,.09,.176+forkAt(t,-1).turn*.137):
        forward(.631,.302,-.91,0,-.096,.261+.118*forkAt(t,1).turn);
    case 'plum':{
      const {x,z,walk}=plumAt(t);
      if(id==='baoyu')return forward(x,z,-.179-.396*ease(t,.443,.71),between(t,0,.436,.1),.057-.25*walk,.188*between(t,.51,.934));
      if(id==='tanchun')return forward(-.806,.223,.708,0,.233,.176*between(t,.474,.91));
      return forward(.85,.079,-.795,0,-.257,.091*between(t,.79,.996));
    }
    case 'hill':{
      const reveal=ease(t,.56,.87);
      if(id==='baoqin')return forward(.013,.748,-.19,0,-.145*reveal,.07);
      if(id==='baoyu')return forward(-.006-.627*reveal,-.078+.606*reveal,-.076-1.01*between(t,.533,.881,.132),.79*between(t,.552,.882,.094),.195,.046);
      // The approach is viewed from among the party, over the shoulder.
      if(id==='jiamu')return forward(-1.132,.978+.78*reveal,1.945+.336*reveal,0,.216,-.043);
      return forward(-1.761,1.336+.728*reveal,1.984,0,.212,.04);
    }
    case 'drum':
      if(id==='daiyu')return forward(-.728,.09,.091,0,.368-.333*ease(t,.61,.789),.105+.243*ease(t,.627,.798));
      if(id==='baoqin')return forward(.842,.212,-.893,0,-.196,.194*between(t,.068,.376));
      if(id==='baoyu')return forward(.416,-.52,-.428,0,-.092,.124);
      return forward(0,.063,.088,0,.417-.62*between(t,.391,.946),.212*between(t,.31,.933));
    case 'poem':
      if(id==='wangxifeng')return forward(-.749,.127,.687,0,.19,.081+.092*between(t,.261,.853));
      if(id==='liwan'&&p.beat.id!=='continue')return forward(.757,.118,-.719,0,-.24,.14);
      return forward(0,.087,0,0,-.364*between(t,.138,.595)*Number(p.beat.id!=='continue'),p.beat.id==='line'?.104:.344);
  }
}

export function winterContacts(p:Performance,id:string,t:number):Contact[] {
  if(!p.visible.some(a=>a.id===id))return [];
  const hands:Contact[]=[];
  function take(side:Contact['side'],point:XYZ,weight=1,curl=.91){if(weight>.001)hands.push({side,point,weight,curl})}
  switch(winterScene(p)){
    case 'roast':
      if(id==='pinger'){
        const {wrist,bangle}=roasting(t);
        take('left',wrist,1,.27);
        take('right',[bangle[0]+.054,bangle[1],bangle[2]],1,.64);
      }
      if(id==='xiangyun')take('right',forkAt(t,-1).grip);
      if(id==='baoyu')take('left',forkAt(t,1).grip);
      break;
    case 'plum':{
      const {cup:[x,y,z],grip}=plumAt(t);
      if(id==='baoyu') {
        take('right',grip,1-ease(t,plumCut,.554));
        if(p.visible.some(a=>a.id==='tanchun'))take('left',[x+.05,y-.011,z],ease(t,.536,.698));
      }
      if(id==='tanchun')take('right',[x-.05,y-.011,z],p.visible.some(a=>a.id==='baoyu')?1-ease(t,.713,.789):1);
      break;
    }
    case 'drum':
      if(id==='xiangyun'){
        const {cup,grip}=drumAt(t);
        const shift=ease(t,.405,.547);
        take('left',[mix(cup[0]-.049,.035,shift),mix(cup[1]-.012,1.059,shift)+.069*Math.sin(shift*Math.PI),mix(cup[2],.405,shift)-.073*Math.sin(shift*Math.PI)],1,.5);
        take('right',grip,ease(t,.224,.322));
      }
      if(id!=='daiyu')break;
      take('right',brushAt(p,t).grip,ease(t,.52,.634));
      take('left',[-.805,.979,.366],ease(t,.32,.567),.139);
      break;
    case 'poem':
      if(p.beat.id==='roster'&&id==='baochai'||p.beat.id==='continue'&&id==='liwan'){
        take('right',brushAt(p,t).grip);
        take('left',[-.113,.978,.371],1,.179);
      }
      break;
  }
  return hands;
}

export function winterAngle(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined {
  const scene=winterScene(p);
  if(!scene||lens==='portrait')return;
  const narrow=Math.max(0,.89-aspect);
  // A view across the hill keeps both women on the path in frame.
  // The normal shot still reveals Baoyu from behind Baoqin.
  if(scene==='hill'&&lens==='wide')return compose([3.192,2.089,3.934+narrow*1.1],[-.81,1.135,.936],34);
  if(lens==='wide')return compose([-.11,1.79,4.195+narrow*3.2],[0,1.105,.287],36);
  switch(scene){
    case 'roast':{
      const open=ease(t,.162,.477);
      return compose([.18-.281*t,1.457+.223*open,1.414+1.483*open+narrow*1.17],[0,1.063+.055*open,.428],27+7*open);
    }
    case 'plum':{
      const {grip}=plumAt(t);
      if(t<plumCut){
        const show=ease(t,.051,.38);
        return compose([.463,1.721,1.43+1.613*show+narrow*.88],[mix(grip[0]+.228,.291,show),1.933-.618*show,.103],29+6*show);
      }
      const close=between(t,.524,.904,.137);
      return compose([-.331,1.639,3.306-.998*close+narrow*1.139],[-.048-.294*close,1.318-.051*close,.266],34-4*close);
    }
    case 'drum':{
      const toast=between(t,.0,.426,.126),hit=between(t,.339,.754,.119);
      return compose([.166-.484*t,1.756+.153*hit,3.229-1.254*hit+narrow*1.29],[.235*toast+.158*hit-.196*ease(t,.74,.912),1.267-.132*hit,.319],33-4*hit);
    }
    case 'poem':{
      const close=p.beat.id==='line'?0:p.beat.id==='roster'?ease(t,.338,.57):between(t,.084,.997,.147);
      // Below the hair bun and square to the sheet, looking along the
      // writer's reading direction. Lift the brush out of the last column.
      if(close>.5)return compose([.111,1.409,.365],[.111,.962,.402],54);
      return compose([.127-.249*t,1.71,3.029+narrow*1.02],[p.beat.id==='line'?-.22:0,1.268,.197],34);
    }
    case 'hill':{
      // From lower on the slope the white fur and hair screen Baoyu
      // until the party draws near and he steps to Baoqin's side.
      const near=ease(t,.152,.967),rise=ease(t,.49,.817);
      return compose([.087-.233*rise,.452+1.137*rise,4.574-1.63*near+narrow*.99],
        [.088-.223*near,1.191+.146*near,.417],32);
    }
  }
}
