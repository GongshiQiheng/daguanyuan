import type {RepertoryActor} from './data';
import type {Performance} from './director';
import type {Contact} from './movement';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const episodes=new Set(['original80.078.flower-spirit','original80.078.requiem','original80.078.revisit','original80.079.revisit']);
export function hibiscusScene(p:Performance){
  return p.set==='stream'&&episodes.has(p.scene.id);
}
export const elegyHook:XYZ=[-.378,1.518,.328];
export const silkRest:XYZ=[-.128,.763,.619];
export const cupRest:XYZ=[.155,.812,.595];
export const fireBowl:XYZ=[.397,.816,.634];
export const reverence=(t:number)=>between(t,.051,.398,.137);

export function elegyAt(t:number){
  const bend=reverence(t);
  const lift=ease(t,.386,.734);
  const edge:XYZ=[mix(-.233,elegyHook[0],lift)-.084*bend,mix(1.069,elegyHook[1],lift)-.141*bend+.067*Math.sin(Math.PI*lift),
    mix(.374,elegyHook[2],lift)+.057*bend+.047*Math.sin(Math.PI*lift)];
  return {edge,bend,grasp:1-ease(t,.743,.861),unroll:ease(t,.398,.797)};
}

// The evidence distinguishes the elegy's written fabric, the offerings,
// and a later fire. Burning a piece of silk does not identify the text on it.
export function libationAt(t:number){
  const send=ease(t,.051,.214);
  const burn=ease(t,.216,.471);
  const silk:XYZ=[mix(silkRest[0],fireBowl[0],send),mix(silkRest[1],fireBowl[1]+.034,send)+.168*Math.sin(Math.PI*send),mix(silkRest[2],fireBowl[2],send)];
  const lift=between(t,.354,.868,.153),pour=between(t,.493,.771,.099);
  const angle=1.385*pour;
  const cup:XYZ=[cupRest[0]+.054*lift,cupRest[1]+.223*lift,cupRest[2]+.227*lift];
  const lip:XYZ=[cup[0],cup[1]+.036*Math.cos(angle)-.062*Math.sin(angle),cup[2]+.036*Math.sin(angle)+.062*Math.cos(angle)];
  const wrist:XYZ=[cup[0]+.05,cup[1]-.014*Math.cos(angle)+.029*Math.sin(angle),cup[2]-.014*Math.sin(angle)-.029*Math.cos(angle)];
  return {silk,burn,cup,lip,wrist,pour,angle,spent:ease(t,.522,.675),
    grasp:between(t,.261,.947,.079),cloth:1-ease(t,.213,.321)};
}
export function requiemMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  if(!hibiscusScene(p))return;
  switch(p.beat.id){
    case 'which':return forward(.41,.131,.877-.361*ease(t,.438,.876),0,-.101,.126);
    case 'point':
    case 'moment':
      if(p.scene.id==='original80.078.flower-spirit'){
        const turn=p.beat.id==='point'?1:ease(t,.205,.615);
        return forward(.41,.131,.516-1.39*turn,0,-.109-.377*turn,.126-.113*turn);
      }
      if(p.scene.id==='original80.079.revisit')return a.id==='daiyu'?
        forward(-.848,.533,1.047,0,.182-.316*between(t,.315,.826,.203),-.087):forward(.673,.158,-1.019,0,-.249,.168);
      return forward(.312+.385*ease(t,.027,.44),.204-.044*ease(t,.06,.394),
        -.191+1.246*ease(t,.018,.381)-2.802*ease(t,.512,.897),between(t,.03,.421,.139),
        .054-.647*between(t,.421,.92,.166),.244-.311*ease(t,.525,.783));
    case 'hang':{
      const step=ease(t,.773,.974);
      return forward(-.028+.252*step,.043+.061*step,-.79-.267*step,between(t,.805,.975,.081),
        -.165*step,.168+.103*reverence(t)-.334*ease(t,.413,.719));
    }
    case 'offerings':
    case 'recite':
      return forward(.224,.104,-1.057,0,-.161,.032+.297*ease(t,.256,.873));
    case 'libation':{
      const reach=ease(t,0,.083),retreat=ease(t,.857,.993);
      return forward(.224+.019*reach+.069*retreat,.104+.147*reach-.047*retreat,-.413+.589*reach-.367*retreat,
        0,-.047-.15*retreat,.34-.182*retreat);
    }
    case 'reveal': {
      const step=ease(t,.046,.829);
      if(a.id==='daiyu')return forward(-1.238+.39*step,-.655+1.188*step,.399+.648*step,between(t,.027,.869,.18),.151,.133-.22*step);
      return forward(.697-.024*step,.16,-1.747+.728*step,0,-.249,-.04+.208*step);
    }
  }
}

export function requiemContacts(p:Performance,id:string,t:number):Contact[]{
  if(id!=='baoyu'||!hibiscusScene(p))return [];
  if(p.beat.id==='hang'){
    const {edge:[x,y,z],grasp}=elegyAt(t);
    return (['left','right'] as const).map(side=>({side,point:[x+(side==='left'?-.134:.134),y,z],weight:grasp,curl:.734}));
  }
  if(p.beat.id==='libation'){
    const {wrist,grasp,cloth,silk}=libationAt(t);
    return [{side:'right',point:wrist,weight:grasp,curl:.716},
      {side:'left',point:[silk[0]-.054,silk[1]+.014,silk[2]-.015],weight:cloth,curl:.756}];
  }
  if(p.beat.id==='point'){
    return [{side:'right',point:[-.023,1.368+.068*ease(t,.384,.661),.211],weight:between(t,.174,.928,.188),curl:.182}];
  }
  return [];
}

export function requiemFrame(p:Performance,t:number,lens:Lens):Frame|undefined{
  if(!hibiscusScene(p))return;
  const b=p.beat.id,first=p.scene.id==='original80.078.flower-spirit',paired=p.scene.id==='original80.079.revisit';
  if(lens==='wide')return compose([.602,1.724,4.974],[-.288,1.013,.118],34);
  if(lens==='portrait'){
    const lead=requiemMark(p,p.visible[0],t)!;
    const id=p.visible[0].id,high=id==='baoyu'?1.46:1.37;
    const drop=b==='libation'?.216:b==='hang'?.115*reverence(t):0;
    const x=lead.x+Math.sin(lead.yaw*.647)*1.091;
    return compose([x,high+.059,lead.z+1.649],[lead.x,high-drop,lead.z],24);
  }
  if(first){
    const turn=b==='which'?0:b==='point'?1:ease(t,.21,.779);
    return compose([.913-.434*turn,1.451,2.446+.883*turn],[.486-.581*turn,1.288,.108],33);
  }
  if(b==='hang'){
    const rise=ease(t,.412,.764);
    return compose([-.781+.98*rise,1.288+.22*rise,3.447-1.102*rise],[-.113-.144*rise,1.067+.224*rise,.128+.151*rise],32);
  }
  if(b==='offerings'){
    const detail=between(t,.03,.979,.257);
    return compose([-.843+1.383*t,1.626+.215*detail,2.563-1.111*detail],
      [-.129+(.371*t-.125)*detail,1.114-.336*detail,.312+.329*detail],30-6*detail);
  }
  if(b==='recite'){
    const face=ease(t,.181,.857);
    return compose([-.096-.918*face,1.406+.047*face,2.304-.296*face],[-.238+.439*face,1.291+.153*face,.137],29-4*face);
  }
  if(b==='libation'){
    const tilt=between(t,.319,.907,.167);
    return compose([.653+.167*tilt,1.433-.254*tilt,2.587-.367*tilt],[.122+.117*tilt,1.011-.234*tilt,.513+.128*tilt],30);
  }
  if(!paired){
    const hear=ease(t,.449,.872);
    return compose([.596-.541*hear,1.564,3.076+.876*hear],[.317-.639*hear,1.214,.028],32);
  }
  if(b==='reveal'){
    const approach=ease(t,.135,.881);
    return compose([.28-.832*approach,1.324,3.811-.883*approach],[-.315-.153*approach,1.198,-.138+.266*approach],33);
  }
  return compose([.322-.649*t,1.404,3.444],[-.136,1.241,.178],31);
}

export function shadowAt(t:number){
  const enter=ease(t,.601,.985);
  return {enter,x:-1.876+.638*enter,z:-1.072+.417*enter};
}
