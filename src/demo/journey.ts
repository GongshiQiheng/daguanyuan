import script from '../../data/canon/demo-journey.json';

export type Role='qingwen'|'daiyu'|'baochai'|'xiaohong'|'zhuier'|'baoyu';
export type Moment='gate'|'shadow'|'pool'|'path'|'slope'|'dawn'|'visit';
export type Memory={owner:Role;kind:'眼见'|'耳闻'|'推想'|'未辨'|'误信'|'核实'|'行动';text:string};
export type Point={key:string;name:string;detail:string;pin:[number,number];focus?:string;sound?:string;record?:Memory};
export type Answer={key:string;name:string;detail:string;canon?:boolean;right?:boolean};
export type Section={name:string;location:string;time:string;number:string;objective:string};
export type Beat={
  id:string;section:Moment;role:Role;shot:string;line:string;speaker?:string;source:[number,number,string?];
  place?:Place;location?:string;road?:boolean;
  when?:Record<string,string[]>;duration?:number;action?:string;fiction?:boolean;
  inspect?:Point[];ordered?:boolean;question?:string;choice?:Answer[];deduce?:Answer[];
  act?:import('./gesture').Gesture;notes?:Memory[];cue?:string;close?:string;
};
export type Duet={title:string;beats:[string,string];names:[string,string];chapter:number;voice:Role;duration:number;lines:[number,string,string][]};
export type Proof={duet:Duet;key:string;place:string;title:string;question:string;available:string;pair:[number,number];fragments:[number,number,string,string][];resolved:string};
export const unlocked=(r:Run)=>story.proofs.filter(q=>r.visits.some(v=>v.node.id===q.available));
export const solve=(q:Proof,pair:number[])=>pair.length===2&&q.pair.every(i=>pair.includes(i));
type Endings={titles:Record<string,Record<string,string>>;lines:Record<string,string>;visits:Record<string,string>};
export type Place='gate'|'pavilion'|'peach';
export type Sight=[string,string,number,[number,number,number],string,string];
type Ramble={name:string;beat:string;source:[number,number,string];basis:string;targets:Sight[]};
export type Comparison={key:string;decision:'answer'|'window'|'hillside';options:Record<string,[string,string]>};
type Script={comparisons:Comparison[];rambles:Record<Place,Ramble>;endings:Endings;proofs:Proof[];version:number;reviewStatus:string;sections:Record<Moment,Section>;actors:Record<Role,{name:string;bio:string}>;beats:Beat[]};
export const story=script as unknown as Script;
export const names=(id:Role)=>story.actors[id].name;
export const steps=story.beats;
export const gardenOf=(n:Beat):Place=>n.place??(['gate','shadow'].includes(n.section)?'gate':['pool','path'].includes(n.section)?'pavilion':'peach');
export const locationOf=(n:Beat)=>n.location??story.sections[n.section].location;
export type Move=[string,string];
export type Note=Memory&{node:string;section:Moment;step:number};
export type Visit={node:Beat;at:number};
export type Run={
  log:Move[];current:Beat|null;opened:string[];focus:string|null;reply:string|null;
  answers:Record<string,string>;notes:Note[];visits:Visit[];forkAt:number|null;
};
export const matches=(node:Beat,answers:Record<string,string>)=>
  Object.entries(node.when??{}).every(([key,options])=>options.includes(answers[key]));
export function first():Run{
  return {log:[],current:steps[0],opened:[],focus:null,reply:null,answers:{},notes:[],visits:[{node:steps[0],at:0}],forkAt:null};
}
export function canGo(r:Run){
  const b=r.current;
  return !!b&&!b.choice&&(!b.inspect||b.inspect.every(p=>r.opened.includes(p.key)))&&
    (!b.deduce||b.deduce.some(a=>a.key===r.reply&&a.right));
}
/** Only player actions enter this log. Camera, source reading, scrubbing,
 * hints and playback callbacks cannot advance the timeline. */
export function move(r:Run,key:string):Run{
  const node=r.current;
  if(!node)return r;
  const log:Move[]=[...r.log,[node.id,key]];
  const note=(n:Memory):Note=>({...n,node:node.id,section:node.section,step:r.log.length});
  const point=node.inspect?.find(p=>p.key===key);
  if(point){
    if(r.opened.includes(key))return r;
    if(node.ordered&&node.inspect?.[r.opened.length].key!==key)return r;
    return {...r,log,focus:key,opened:[...r.opened,key],notes:point.record?[...r.notes,note(point.record)]:r.notes};
  }
  const reply=node.deduce?.find(a=>a.key===key);
  if(reply){
    if(r.reply===key||canGo(r))return r;
    if(r.log.slice(r.visits.at(-1)!.at).some(([,v])=>v===key))return r;
    return {...r,log,reply:key};
  }
  const choice=node.choice?.find(a=>a.key===key);
  if(!choice&&(key!=='next'||!canGo(r)))return r;
  const answers=choice?{...r.answers,[node.id]:key}:r.answers;
  const forkAt=choice&&!choice.canon&&r.forkAt===null?r.log.length:r.forkAt;
  const current=steps.slice(steps.indexOf(node)+1).find(n=>matches(n,answers))??null;
  return {log,current,opened:[],focus:null,reply:null,answers,forkAt,
    notes:[...r.notes,...(node.notes??[]).map(note)],
    visits:current?[...r.visits,{node:current,at:log.length}]:r.visits};
}
export const maxActions=steps.reduce((n,s)=>n+(s.inspect?.length??0)+(s.deduce?.length??0)+1,0);
export function restore(log:unknown):Run|null{
  if(!Array.isArray(log)||log.length>maxActions)return null;
  let r=first();
  for(const item of log){
    if(!Array.isArray(item)||item.length!==2||item[0]!==r.current?.id||typeof item[1]!=='string')return null;
    const next=move(r,item[1]);
    if(next===r)return null;
    r=next;
  }
  return r;
}
export function rewind(r:Run,at:number){
  if(!Number.isInteger(at)||at<0||at>r.log.length||!r.visits.some(v=>v.at===at))return r;
  return restore(r.log.slice(0,at))??r;
}
export function originalPath(r:Run){
  let result=first();
  // Replay an independent copy up to the first changed event. Stop before
  // committing a decision so that neither original nor IF is overwritten.
  if(r.forkAt===null)return r;
  result=restore(r.log.slice(0,r.forkAt))??result;
  return result;
}
