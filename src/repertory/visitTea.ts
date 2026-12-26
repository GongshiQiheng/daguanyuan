import type {RepertoryActor} from './data';
import {between,ease,forward,mix,type Frame,type XYZ} from './staging';

export const visitId='thread.077.visit';
export const teaCues={pour:{start:.245,end:.734},sip:{start:.308,end:.618}} as const;
export const teaTable=.705;
export const kettleDown=.884;
export const bowlRadius=.068,bowlHeight=.073;
const table:XYZ=[.168,teaTable+bowlHeight,.448],cot:XYZ=[-.11,.48+bowlHeight,-.088];
const stand:XYZ=[.571,teaTable+.078,.452];
const boy=-.864,maid=.963;

export function visitMark(_beat:string,actor:RepertoryActor,_t:number){
  return actor.id==='qingwen'?forward(-.43,0,maid):forward(.43,.08,boy);
}
function glide(a:XYZ,b:XYZ,u:number,lift=0):XYZ{
  return [mix(a[0],b[0],u),mix(a[1],b[1],u)+lift*4*u*(1-u),mix(a[2],b[2],u)];
}

// The giver releases the weight only after the receiver has closed her
// hand. An absolute timeline also works when a hold is resumed mid-pour.
export function teaAct(beat:string,t:number){
  const ask=beat==='ask',pour=beat==='pour',sip=beat==='sip',trust=beat==='trust';
  const taste=sip?ease(t,.145,.218):0;
  const swallow=sip?ease(t,.732,.844):0;
  const atBoy=sip?between(t,.038,.305,.092):0;
  const atMaid=sip?between(t,.617,.949,.095):0;
  const level=pour?.5*ease(t,teaCues.pour.start,teaCues.pour.end):sip?(.5-.068*taste)*(1-swallow):0;
  const exchange=sip?ease(t,teaCues.sip.start,teaCues.sip.end):0;
  return {ask,pour,sip,trust,taste,swallow,level,atBoy,atMaid,exchange};
}

export function teaBearing(beat:string,t:number,q:boolean){
  const a=teaAct(beat,t);
  // At the lips the body is still. The head follows the last draught up.
  const contact=q?a.atMaid:a.atBoy;
  const lean=q?.053+(a.ask?-.079*(1-ease(t,.137,.683)):a.trust?-.067*ease(t,.126,.692):0):
    .053+.068*(a.ask?ease(t,.447,.909):a.pour?1:a.sip?1-ease(t,0,.038):0);
  const turn=q?(a.ask?.516-.515*ease(t,.61,.946):a.trust?.526*ease(t,.119,.478):
    a.sip?.535*ease(t,.911,.996):.048):
    a.ask?-.551*(1-ease(t,.439,.939)):a.trust?-.546:-.517*a.exchange;
  const down=q?(a.trust?.187:a.pour?.23:.077):
    a.ask?.322*ease(t,.39,.812):a.pour?.326:a.sip?.254-.206*a.exchange:.043;
  const tip=q?-.093-.543*a.swallow:-.077-.041*a.taste;
  return {lean,turn:turn*(1-contact),nod:mix(down,tip,contact),contact};
}

// Mouth seam on the streamed heads, measured in the seated rig. Rotating
// the bowl about its near lip, instead of its centre, preserves the touch.
function atMouth(q:boolean,nod:number,angle:number):XYZ{
  const c=Math.cos(nod),s=Math.sin(nod);
  const neck=q?.113:.119,chin=q?.035:.026;
  const depth=(q?.1869:.2089)+neck*(c-1)+chin*s+bowlRadius*Math.cos(angle);
  const height=(q?1.0463-.003*ease(-nod,.1,.63):1.163)+chin*(c-1)-neck*s+bowlRadius*Math.sin(angle);
  return [(q?-.43:.43)+Math.sin(q?maid:boy)*depth,height,(q?0:.08)+Math.cos(q?maid:boy)*depth];
}

export function teaAt(beat:string,t:number){
  const a=teaAct(beat,t);
  const raised=a.pour?ease(t,.021,.226)*(1-ease(t,.744,kettleDown)):0;
  const roll=a.pour?.827*between(t,.126,.864,.119):0;
  const pot=glide(stand,[.329,.911,table[2]],raised,.046);
  // Carry it round the cuff and settle the spout directly over the bowl.
  pot[2]+=.079*4*raised*(1-raised);
  const c=Math.cos(roll),s=Math.sin(roll);
  const spout:XYZ=[pot[0]-.141*c-.082*s,pot[1]-.141*s+.082*c,pot[2]];
  const handle:XYZ=[pot[0]-.142*s,pot[1]+.142*c,pot[2]];
  const flow=a.pour?between(t,.224,.734,.028):0;
  const heading=mix(boy,maid,a.exchange);
  const tilt=(a.atBoy+a.atMaid)*Math.asin(Math.min(.957,1-a.level));
  let bowl=a.trust?cot:table;
  if(a.sip){
    const offer:XYZ=[.133,.935,.326],receive:XYZ=[-.102,.916,.228];
    const waiting=glide(offer,receive,a.exchange,.021);
    const q=t>.5;
    const lip=atMouth(q,teaBearing(beat,t,q).nod,tilt);
    bowl=glide(table,waiting,ease(t,0,.099));
    bowl=glide(bowl,lip,q?a.atMaid:a.atBoy,.055);
    if(t>.854){
      bowl=glide(bowl,cot,ease(t,.854,1));
      bowl[0]+=.049*between(t,.854,1,.07);
    }
  }
  return {...a,bowl,heading,tilt,pot,spout,handle,roll,flow};
}

export function visitCamera(beat:string,t:number,aspect:number):Frame{
  const narrow=1-ease(aspect,.58,1.44),a=teaAct(beat,t);
  let eye:XYZ=[.116,1.494,2.325],aim:XYZ=[-.038,.939,.148],fov=32;
  if(a.pour){
    eye=[.318,1.598,2.473];aim=[.062,.989,.309];fov=26.4;
  }else if(a.sip){
    const x=.183-.418*a.exchange;
    eye=[x+.072,1.394,2.264];
    aim=[x,.921+.113*a.atBoy+.051*a.atMaid,.228];
    fov=30;
  }else if(a.trust){
    eye=[.061,1.353,2.191];aim=[-.025,1.029,.124];fov=31;
  }
  // A shared two-shot keeps both expressions and the moving cup in
  // frame as the player advances the handover on a narrow screen.
  eye=glide(eye,[.03,1.41,2.355+Math.max(0,.46-aspect)*4.6],narrow);
  aim=glide(aim,[-.046,.843,.153],narrow);
  return {eye,aim,fov:Math.min(82,Math.max(fov,2*Math.atan(.39/Math.max(.31,aspect))*180/Math.PI))};
}
