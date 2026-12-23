import {answerContacts} from './alternateDoor';
import {familyContacts} from './household';
import type {Performance} from './director';
import {between,clamp,ease,mix,sceneCode,type XYZ} from './staging';
import {manuscriptContacts} from './manuscript';
export {burning,rescueAt} from './manuscript';
import {requiemContacts} from './requiem';
import {errandContacts} from './errandActions';
import {identityContacts} from './identityActions';
import {rainContacts} from './rainActions';
import {winterContacts} from './winterActions';
import {chamberContacts,purseAt} from './chamberActions';
import {poetryContacts} from './poetryActions';
import type {Contact} from './movement';

/** A drawn path, not a font or an edition. The eighteen starts and lifts
 * follow what Baoyu counts in the checked paragraph of chapter thirty. */
const roseStrokes = [
  [1,2,5.5,2],[4,.4,4,3.1],[6.3,2,11,2],[8,.4,8,3.1],
  [1.7,4,10.3,4],[6,3,6,7],
  [3.4,4.3,1.8,6.57],[3,5,4.75,6.36],
  [8.94,4.3,7.52,6.35],[8.67,5,10.42,6.38],
  [.44,7,11.62,7],[2,8,2,11.89],
  [2,8,10,8],[10,8,10,11.9],[4.5,9,4.5,10.61],
  [4.5,9,7.49,9,7.49,10.56],[4.5,10.56,7.49,10.56],[2,11.8,10,11.8],
];
export const roseCount=roseStrokes.length;
export function roseCut(i:number,k:number):XYZ {
  const stroke=roseStrokes[i];
  const segments=stroke.length/2-1,off=clamp(k)*segments,step=Math.min(segments-1,Math.floor(off));
  const x=mix(stroke[step*2],stroke[step*2+2],off-step);
  const z=mix(stroke[step*2+1],stroke[step*2+3],off-step);
  return [-.161+(x-6)*.026,.017,.84+(z-6)*.025];
}
export function traced(p:Performance,t:number){
  const n=p.beat.id==='trace'?clamp((t-.125)/.765)*roseCount:roseCount;
  const i=Math.min(roseCount-1,Math.floor(n));
  const f=n-i;
  const tip=roseCut(i,Math.min(1,f*1.32));
  if(f>.76&&i+1<roseCount){
    const next=roseCut(i+1,0),u=(f-.76)/.24;
    tip[0]=mix(tip[0],next[0],u);tip[2]=mix(tip[2],next[2],u);
    tip[1]+=.037*Math.sin(Math.PI*u);
  }
  if(p.beat.id==='rain'){
    const lift=ease(t,.225,.599);
    tip[1]+=.326*lift;
    tip[0]+=.074*lift;
    tip[2]-=.421*lift;
  }
  const hand:XYZ=[tip[0]-.024,tip[1]+.167,tip[2]-.051];
  return {tip,hand,n};
}

export function jadeAt(p:Performance,t:number){
  const b=p.beat.id,release=.372,land=.504;
  const pickup=ease(t,.029,.193),lift=ease(t,.176,release),air=clamp((t-release)/(land-release));
  const settle=ease(t,.169,.672);
  const thrown:XYZ=[
    -.413+.096*pickup+.113*lift+.474*air,
    .88+.045*pickup+.364*lift-1.255*air*air+.063*between(t,land,.621,.058),
    .292+.196*pickup-.273*lift+.569*air,
  ];
  const returned:XYZ=[-.165-.414*settle,.941+.12*Math.sin(settle*Math.PI)-.026*settle,.266+.045*settle];
  const point=b==='soothe'?returned:thrown;
  return {point,release,land,air,settle,show:b==='throw-jade'?t>.117:t<.677};
}

export function looseItem(p:Performance,t:number){
  const key=sceneCode(p.scene),b=p.beat.id;
  let from='',to='',center=0,gap=.4,y=1.029,width=.124,start=.156,end=.814;
  let prop:'flowers'|'gift'|'jade'|'crimson'|'green'|'beads'|'plum'|'velvet'|'medallion'='flowers';
  if(key==='007.forgotten'&&b==='box'){
    from='xiangling';to='zhouruijia';center=-.347;gap=.351;y=.918;prop='flowers';
  } else if(key==='006.gift'){
    from='pinger';to='liulaolao';center=.454;gap=.363;prop='gift';width=.124;
  } else if(key==='074.pouch'){
    const {point,rest}=purseAt(t);
    return {point,dir:1,width:0,from:'',to:'',prop:'purse' as const,start:.112,end:.844,giving:rest,taking:rest};
  } else if(key==='117.take-jade'){
    from='baoyu';to='baochai';center=-.519;prop='jade';width=.039;
  } else if(key==='028.exchange'){
    if(b==='pendant'){from='baoyu';to='qiguan';prop='medallion';width=.047}
    else if(t<.493){from='qiguan';to='baoyu';prop='crimson';start=.046;end=.451}
    else{from='baoyu';to='qiguan';prop='green';start=.523;end=.973}
  } else if(key==='015.revisit'){
    if(t<.552){from='shuirong';to='baoyu';center=-.328;gap=.326;start=.181;end=.551}
    else{from='baoyu';to='jiazheng';center=.587;gap=.374;start=.614;end=.963}
    prop='beads';width=.064;
  } else if(key==='109.revisit'){
    from='baoyu';to='liuwuer';center=.385;gap=.309;y=.822;prop='velvet';width=.176;
  } else if(key==='007.revisit'){
    from='zhouruijia';to='daiyu';center=0;gap=.338;y=.887;prop='plum';width=.098;
  } else return null;
  if(!p.visible.some(a=>a.id===from)||!p.visible.some(a=>a.id===to))return null;
  const dir=['007.forgotten','117.take-jade'].includes(key)||prop==='crimson'||prop==='plum'?-1:1;
  const u=clamp((t-start)/(end-start));
  const send=ease(u,0,.395),received=prop==='velvet'?0:ease(u,.593,1);
  const depth=key==='028.exchange'?.201:key==='007.forgotten'?.252:
    key==='007.revisit'?.196:key==='015.revisit'?.226:key==='117.take-jade'?.238:.327;
  const point:XYZ=[
    center+dir*gap*(send+received-1),
    y+.112*(send-received),
    depth+.037*Math.sin(u*Math.PI),
  ];
  return {point,dir,width,from,to,prop,start,end,
    giving:prop==='velvet'?1:1-ease(u,.547,.73),
    taking:prop==='velvet'?0:ease(u,.176,.434)};
}

export function embroidery(p:Performance,t:number){
  const stitch=p.beat.id==='stitch';
  const end=p.beat.id==='finish';
  const inspect=p.beat.id==='inspect';
  const progress=stitch?clamp((t-.12)/.696):end?1:0;
  const lift=stitch?.136*Math.sin(progress*14*Math.PI)**2:.139;
  const center:XYZ=[-.074+(inspect?.677*(1-ease(t,.132,.756)):0),.753+(inspect?.137*(1-ease(t,.21,.823)):0),.262];
  const pin:XYZ=[center[0]+.054-.088*progress,center[1]+.017+lift,center[2]+.041*Math.cos(progress*7*Math.PI)];
  return {progress,center,pin,inspect,stitch,end};
}

export function veilAt(t:number) {
  const lift=ease(t,.169,.527),side=ease(t,.438,.816);
  const center:XYZ=[-.103-.379*side,1.021+.387*lift-.661*side,.025+.148*side];
  return {center,lift,side};
}

/** The wire loop, sliding door and bird are expressed in the same cage frame. */
export function cageAt(p:Performance,t:number){
  const release=p.beat.id==='release';
  const enter=release?1:ease(t,.05,.644);
  const open=release?ease(t,.238,.426):0;
  const flight=release?clamp((t-.426)/.212):0;
  const dismantle=release?ease(t,.695,.932):0;
  const carry=release?1:ease(t,.482,.803);
  const x=-1.643+.924*enter+.398;
  const y=.821+.187*carry-.034*dismantle+.023*Math.sin(8*t*Math.PI)*(1-enter);
  const z=.302+.093*carry;
  const center:XYZ=[x,y,z];
  const handle:XYZ=[x,y+.419-.147*dismantle,z];
  const latch:XYZ=[x-.104,y+.069+.154*open,z+.124];
  const brace:XYZ=[x-.136-.042*dismantle,y+.014-.067*dismantle,z+.029];
  const hop=release?0:between(t,.62,.962,.14);
  const bird:XYZ=[x+.031+.061*hop+1.73*flight*flight,
    y+.107+.035*hop*Math.abs(Math.sin(67*t))+.695*flight*flight,z+.018+.66*flight];
  return {center,handle,latch,brace,bird,open,flight,dismantle,carry};
}

export function business(p:Performance,id:string,t:number):Contact[] {
  const b=p.beat.id,key=sceneCode(p.scene),result:Contact[]=poetryContacts(p,id,t);
  result.push(...answerContacts(p,id,t),...familyContacts(p,id,t),...requiemContacts(p,id,t),...errandContacts(p,id,t),...rainContacts(p,id,t),...winterContacts(p,id,t),...chamberContacts(p,id,t),...identityContacts(p,id,t));
  const touch=(side:Contact['side'],point:XYZ,weight=1,curl=.68)=>{
    if(weight>0)result.push({side,point,weight,curl});
  };
  const transfer=looseItem(p,t);
  if(transfer){
    const [x,y,z]=transfer.point;
    const {width,giving,taking,dir}=transfer;
    if(id===transfer.from)touch(dir>0?'right':'left',[x-dir*width,y-.016,z],giving,.61);
    if(id===transfer.to)touch(dir>0?'left':'right',[x+dir*width,y-.016,z],taking,.68);
  }
  if(key==='003.revisit'&&b==='tears'&&id==='wangxifeng'){
    touch('left',[.284,1.423,.265],between(t,.308,.977,.22),.68);
  }
  if(key==='003.first-meeting'){
    const {point,release}=jadeAt(p,t);
    if(id==='baoyu'&&b==='throw-jade'){
      const hand=t>release?jadeAt(p,release).point:point;
      touch('right',hand,between(t,.007,.591,.109),t>release?.013:.817);
    }
    if(id==='jiamu'&&b==='soothe')touch('left',point,between(t,.008,.846,.147),.587);
  }
  if(key==='040.painting'){
    const point:XYZ=[.436,1.008+.061*ease(t,.713,.898),.337];
    if(id==='liulaolao')touch('right',point,ease(t,.564,.754),.703);
    if(id==='xichun')touch('left',[point[0],point[1]+.031,point[2]-.028],ease(t,.627,.773),.339);
    if(id==='jiamu')touch('right',[-.889,1.273,-.104],between(t,.146,.603,.132),.191);
  }
  if(p.set==='roses'){
    if(id==='lingguan')touch('right',traced(p,t).hand,1,.87);
    if(id==='baoyu'&&b==='palm'){
      const s=roseCut(Math.min(roseCount-1,Math.floor(t*roseCount)),t*roseCount%1);
      touch('left',[.134,1.116,-.405],1,.046);
      touch('right',[.152+(s[0]+.161)*.141,1.149,-.406+(s[2]-.84)*.264],between(t,.045,.971),.523);
    }
  }
  if(key==='036.revisit'&&id==='jiaqiang'){
    const {handle,latch,brace,carry}=cageAt(p,t);
    touch('right',handle,1,.885);
    if(b==='rise')touch('left',brace,carry,.353);
    else {
      const slide=between(t,.056,.646,.138);
      touch('left',[mix(brace[0],latch[0],slide),mix(brace[1],latch[1],slide),mix(brace[2],latch[2],slide)],1,.484);
    }
  }
  if(key==='052.revisit'){
    const {center,pin,inspect,stitch}=embroidery(p,t);
    const [x,y,z]=center;
    if(id==='qingwen'){
      touch('left',[x-.154,y-.016,z],inspect?ease(t,.176,.641):1,.578);
      if(stitch)touch('right',[pin[0]+.016,pin[1]+.057,pin[2]],1,.87);
      else touch('right',[x+.144,y-.003,z],inspect?ease(t,.394,.812):1,.755);
    }
    if(id==='baoyu'&&inspect)touch('left',[x+.187,y,z],1-ease(t,.483,.813));
    if(id==='sheyue'&&b==='thread'){
      touch('right',[-.511,.978+.048*Math.sin(t*24),.454],1,.704);
      touch('left',[-.667,1.031,.414],1,.719);
    }
  }
  if(key==='097.revisit')result.push(...manuscriptContacts(p,id,t));
  if(key==='097.veil'&&b==='unveil'&&id==='baoyu'){
    const [x,y,z]=veilAt(t).center;
    touch('right',[x-.212,y+.171,z+.191],between(t,.024,.791,.14),.783);
  }
  if(key==='113.revisit'&&id==='qiaojie')touch('left',[-.333,.762,.356],1-ease(t,.36,.542),.251);
  if(key==='113.revisit'&&id==='wangxifeng')touch('right',[-.306,.77,.344],1-ease(t,.395,.57),.352);
  return result;
}
