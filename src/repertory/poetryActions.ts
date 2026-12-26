import type {Performance} from './director';
import type {RepertoryActor} from './data';
import type {Contact} from './movement';
import {between,clamp,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const flight='original80.070.revisit';
const carrying='original80.027.burial';
const hillside='original80.028.revisit';
const reading='original80.023.read-west';

export function poetryScene(p:Performance) {
  if(p.set!=='peach')return;
  const s=p.scene.id;
  if(s===flight&&['daiyu','zijuan','xueyan'].every(id=>p.visible.some(a=>a.id===id)))return 'kite';
  if((s===carrying||s==='thread.027.burial')&&p.visible.some(a=>a.id==='baoyu'))return 'carry';
  if(s===hillside&&p.visible.some(a=>a.id==='daiyu'))return 'scatter';
  if(s===reading&&p.beat.id==='petals'&&p.visible.some(a=>a.id==='baoyu'))return 'water';
  if(s===reading&&p.beat.id==='arrive'&&p.visible.some(a=>a.id==='daiyu'))return 'tools';
}

const local=(m:PoseMark,x:number,y:number,z:number):XYZ=>[
  m.x+x*Math.cos(m.yaw)+z*Math.sin(m.yaw),y,m.z+z*Math.cos(m.yaw)-x*Math.sin(m.yaw),
];
export const cutAt=.56;
export const randomAt=(i:number)=>{
  const s=Math.sin(i*73.659+4.78)*41323.31;
  return s-Math.floor(s);
};

/** The spool remains with Daiyu. After the blades meet, the whole thread
 * leaves with the kite. The lower end trails the flight, never the hand. */
export function kiteAction(t:number) {
  const gust=between(t,0,.43,.14);
  const lift=ease(t,.65,.88);
  const pull=gust*.029*Math.sin(t*39);
  const reel:XYZ=[-.58+pull,1.082+.018*gust-.06*lift,.41];
  const anchor:XYZ=[reel[0]+.046,reel[1]+.076,reel[2]];
  const pass=ease(t,.275,.493);
  const withdraw=ease(t,.602,.81);
  const pivot:XYZ=[mix(.256,anchor[0]+.113,pass)+.226*withdraw,
    mix(1.079,anchor[1],pass)+.07*Math.sin(pass*Math.PI)-.165*withdraw,
    mix(.34,anchor[2],pass)-.056*withdraw];
  const grip:XYZ=[pivot[0]+.083,pivot[1],pivot[2]];
  const opening=.017+.274*(ease(t,.211,.392)-ease(t,.484,cutAt))+.086*withdraw;
  const severed=t>=cutAt;
  const travel=clamp((t-cutAt)/(1-cutAt));
  const surge=travel*travel;
  const kite:XYZ=[-.26+.34*Math.sin(t*8)+surge*4.3,3.16+.12*Math.sin(t*22)+travel*2.48+surge*11,
    -2.12-.11*Math.cos(t*15)-surge*29];
  const tail:XYZ=[anchor[0]+travel*.81+surge*3.76+.117*Math.sin(t*23)*travel,
    anchor[1]+travel*2.6+surge*10.21,
    anchor[2]-travel*.68-surge*28.2];
  return {reel,anchor,pivot,grip,opening,kite,tail,severed,travel,
    received:ease(t,.114,.235),given:1-ease(t,.229,.278),spin:19*ease(t,0,.32)};
}
export function kiteThread(action:ReturnType<typeof kiteAction>,u:number):XYZ {
  const {tail,kite,travel}=action;
  const sag=Math.sin(Math.PI*u);
  return [
    mix(tail[0],kite[0],u)+sag*(.08+travel*.23*Math.sin(9*u+travel*16)),
    mix(tail[1],kite[1],u)-sag*(.063+travel*.34),
    mix(tail[2],kite[2],u)+sag*.044,
  ];
}

function carrier(p:Performance,t:number) {
  if(p.scene.id==='thread.027.burial'){
    if(p.beat.id==='carry'){
      const walk=ease(t,.012,.988);
      return forward(-1.038+.524*walk,-.799+.797*walk,.532-.084*walk,between(t,.013,1,.268),.024,.25-.16*walk);
    }
    const stop=p.beat.id==='stop',turn=stop?ease(t,.132,.57):1,one=stop?ease(t,0,.287):1;
    const shock=p.beat.id==='mourn'?ease(t,.288,.892):0;
    return forward(-.514+.034*one,-.002+.132*one,.448+.202*turn,
      stop?between(t,0,.306,.129):0,.024+.213*turn-.058*shock,
      .09-.158*turn+(p.beat.id==='verse'?.13*between(t,.015,.744,.338):0)+.108*shock);
  }
  if(p.scene.id===reading){
    const walk=ease(t,0,.416);
    return forward(-.94+.822*walk,.19-1.036*walk,2.38+.496*walk,between(t,0,.444),0,.3);
  }
  if(p.beat.id==='carry') {
    const walk=ease(t,.023,.99);
    return forward(-.986+.809*walk,-.55+.611*walk,.732-.201*walk,between(t,.001,1,.22),.046,.269-.214*walk);
  }
  const stop=p.beat.id==='stop';
  const step=stop?ease(t,0,.314):1;
  const turn=stop?ease(t,.243,.657):1;
  return forward(-.177+.137*step,.061+.186*step,.531+.227*turn,1-step,.214*turn,
    .055-.139*turn+(stop?0:.165*ease(t,.377,.928)));
}

export function poetryMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined {
  if(!p.visible.some(v=>v.id===a.id))return;
  switch(poetryScene(p)){
    case 'kite': {
      const passing=between(t,0,.423,.16),rise=ease(t,.565,.82);
      if(a.id==='daiyu')return forward(-.724,.054,.431,0,-.318*rise,.139-.508*rise);
      if(a.id==='zijuan')return forward(.032-.104*ease(t,.264,.485),.097,.532-1.242*ease(t,.22,.486),0,
        .127+.41*rise,.207-.597*rise);
      return forward(.71,.048,-.726,0,.031+.358*rise,.176*passing-.271*rise);
    }
    case 'carry':
    case 'water':return a.id==='baoyu'?carrier(p,t):undefined;
    case 'scatter':return a.id==='daiyu'?forward(.535,.061,-.207-.745*ease(t,.372,.766),0,
      -.219*ease(t,.288,.609),.346-.526*ease(t,.294,.733)):undefined;
    case 'tools': {
      const walk=ease(t,.007,.69);
      if(a.id==='daiyu')return forward(1.188-.631*walk,-.722+.763*walk,-.497-.154*walk,between(t,0,.704));
      if(a.id==='baoyu')return forward(-.556,.021,2.78-1.93*ease(t,.182,.674),0,-.19*between(t,.157,.677),.089);
    }
  }
}

/** Silk folded up to make a shallow pocket in front of the robe. */
export function flowerFold(p:Performance,t:number){
  const m=carrier(p,t);
  const pouring=p.scene.id===reading?between(t,.371,.897,.18):0;
  const center=local(m,0,1.055+.013*m.stride*Math.sin(t*p.beat.durationMs*.00815)+pouring*.075,.343+.072*pouring);
  const hand=(side:number)=>local(m,.189*side,center[1],.343+.072*pouring);
  return {center,yaw:m.yaw,pouring,left:hand(-1),right:hand(1)};
}

export function gardenTools(p:Performance,t:number){
  const mark=poetryMark(p,p.visible.find(a=>a.id==='daiyu')!,t)!;
  const drift=.019*Math.sin(18*t)*mark.stride;
  const hoe=local(mark,.231,1.176+drift,.303);
  const broom=local(mark,-.247,.939-drift,.271);
  return {hoe,broom,yaw:mark.yaw,drift};
}

export function poetryContacts(p:Performance,id:string,t:number):Contact[]{
  if(!p.visible.some(a=>a.id===id))return [];
  switch(poetryScene(p)){
    case 'kite':{
      const {reel,grip,received,given}=kiteAction(t);
      if(id==='daiyu')return ([-1,1] as const).map(sign=>({side:sign===1?'right':'left',
        point:[reel[0]+sign*.113,reel[1],reel[2]],weight:1,curl:.763}));
      if(id==='zijuan'&&received>0)return [{side:'left',point:grip,weight:received,curl:.741}];
      if(id==='xueyan'&&given>0)return [{side:'left',point:[grip[0]+.035,grip[1],grip[2]-.024],weight:given,curl:.61*given}];
      break;
    }
    case 'water':
    case 'carry':{
      if(id!=='baoyu')break;
      const {left,right}=flowerFold(p,t);
      return [{side:'left',point:left,weight:1,curl:.79},{side:'right',point:right,weight:1,curl:.79}];
    }
    case 'tools':{
      if(id!=='daiyu')break;
      const {hoe,broom}=gardenTools(p,t);
      return [{side:'right',point:hoe,weight:1,curl:.745},{side:'left',point:broom,weight:1,curl:.72}];
    }
  }
  return [];
}

export function poetryFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined {
  if(lens==='portrait')return;
  const wide=lens==='wide',tight=aspect<1;
  switch(poetryScene(p)){
    case 'kite':{
      const follow=ease(t,.598,.831);
      const zoom=wide?0:between(t,.134,.726,.155);
      const cross=ease(t,.256,.484);
      return compose([.187-.223*cross,1.42+.18*zoom, (wide?5.53:4.67)-(tight?2.67:2.95)*zoom],
        [(.329-.781*cross)*zoom+.08*follow,mix(1.51,1.106,zoom)+follow*2.319,-.124+.496*zoom-2.017*follow],(wide?40:36)-9*zoom);
    }
    case 'carry':{
      const m=carrier(p,t);
      const detail=wide?0:p.beat.id==='carry'?1-ease(t,.331,.939):p.beat.id==='verse'?ease(t,.118,.899):0;
      const face=p.beat.id==='verse';
      return compose([m.x+1.123-.31*detail,1.678+(face?-.16:.224)*detail,m.z+(wide?4.21:3.093)-1.359*detail],
        [m.x+.255,1.131+(face?.267:-.117)*detail,m.z+.191],wide?37:32-3.1*detail);
    }
    case 'scatter':{
      const rise=ease(t,.263,.784);
      if(wide)return compose([-.937,1.706,4.368],[.018,.856,.117],35);
      return compose([-.69-.11*rise,1.31+.208*rise,3.617-1.37*rise],
        [-.374+.834*rise,.729+.571*rise,.241-.152*rise],37-9*rise);
    }
    case 'water':{
      if(wide)return compose([2.086,1.747,3.31],[-.372,.909,-.618],40);
      // Cut below the peach branch when the first petals spill. Follow
      // their actual drift to the right instead of looking down through wood.
      if(t<.602){
        const release=ease(t,.427,.648);
        return compose([2.086,1.747-.177*release,1.537-.333*release],
          [-.372+.368*release,.909-.077*release,-.618-.803*release],38-6*release);
      }
      const drop=ease(t,.573,.778),drift=ease(t,.655,1);
      return compose([1.689+.219*drift,1.048-.503*drop,-.791-.627*drop-.342*drift],
        [.128+.137*drop+.535*drift,.648-.884*drop,-1.753-.324*drop-.114*drift],37);
    }
    case 'tools':{
      const reveal=wide?1:ease(t,.087,.657);
      return compose([-1.569+1.656*reveal,1.404,(wide?4.621:2.286)+.984*reveal],
        [-.552+.702*reveal,1.28-.243*reveal,.011],wide?37:31+5*reveal);
    }
  }
}

/** Sample a folded robe, ground spill or downstream drift without state.
 * Rewinding a shot must put every individual petal back in its old position. */
export function petalsAt(p:Performance,t:number,index:number):XYZ {
  const a=randomAt(index*7),b=randomAt(index*7+1),c=randomAt(index*7+2);
  const d=randomAt(index*7+3),e=randomAt(index*7+4);
  if(p.scene.id===hillside) {
    const u=clamp((t-.046-.214*a)/(.228+.118*b));
    const float=Math.sin(Math.PI*u);
    const roll=ease(u,.764,1);
    return [-1.19+.31*c+(.451+.877*d)*u+.093*float*Math.sin(10*u+17*a),
      .019+(.673+.286*e)*(1-u*u)+.138*float*b+.011*d,
      -.053+.37*b+(.312+.541*c)*u+.132*float*Math.sin(9*u+25*d)+.102*roll];
  }
  const departure=.424+.143*a;
  const pool=p.scene.id===reading;
  const fold=flowerFold(p,pool?Math.min(t,departure):t);
  const x=.311*(b-.5),z=.18*(c-.5);
  const pos:XYZ=[fold.center[0]+x*Math.cos(fold.yaw)+z*Math.sin(fold.yaw),
    fold.center[1]-.052+.033*d+.024*e,
    fold.center[2]+z*Math.cos(fold.yaw)-x*Math.sin(fold.yaw)];
  if(!pool||t<=departure)return pos;
  const u=clamp((t-departure)/(.193+.044*e));
  const drift=Math.max(0,t-departure-.193-.044*e),flutter=Math.sin(Math.PI*u);
  return [pos[0]+(.156+.268*b)*u+.082*flutter*Math.sin(11*u+d*30)+drift*(1.48+.817*a),
    mix(pos[1],-.278+.007*d,u*u)+.102*flutter*c+.005*Math.sin(d*11+t*16)*u,
    pos[2]-(.719+.413*c)*u+.064*flutter*Math.sin(12*u+15*a)-drift*.346];
}
