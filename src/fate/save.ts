import {checkSequel,matches,turns,times,turnBack,type Sequel} from './sequel';
// A save records actions, never actor dialogue, game assets, paragraph text,
// access credentials or server state. Both local loading and backup import
// replay the same strictly bounded transition table.
export const mainProgressKey='daguanyuan:thread:v1';
export const options={
  gate:['shut','ask','open'],
  window:['pretend','hail','back'],
  linen:['silent','message','ask'],
  gathering:['draft','borrow','fine'],
} as const;
export type Decision=keyof typeof options;
export type Door=typeof options.gate[number];
export type Wind=typeof options.window[number];
export type Delivery=typeof options.linen[number];
export type Verse=typeof options.gathering[number];
export type Way=[Door,Wind,Delivery,Verse];
export type Step='gate'|'threshold'|'farewell'|'window'|'ripples'|'burial'|'hillside'|'linen'|'answer'|'ink'|'gathering'|'verse'|'ending';
export const chapters:Record<Step,number>={gate:26,threshold:26,farewell:27,window:27,ripples:27,burial:27,hillside:28,linen:34,answer:34,ink:34,gathering:37,verse:37,ending:37};
export const decisions:Decision[]=['gate','window','linen','gathering'];
export const belongs=(s:Step):s is Decision=>Object.hasOwn(options,s);
export const mayRead=(limit:number|null,step:Step)=>limit===null||limit>=chapters[step];
export const pass= (s:Step):Decision => chapters[s]===26?'gate':chapters[s]<=28?'window':chapters[s]===34?'linen':'gathering';
export type Progress={
  version:1;
  step:Step;
  picks:string[];
  seen:boolean;
  // A close look at the object is a separate, optional observation.
  observed:Decision[];
  // One route per distinct set of decisions, in discovery order.
  endings:Way[];
  later?:Sequel;
  ink?:number; // Only while at the writing desk, one tick per guided stroke.
};
export const emptyProgress=():Progress=>({version:1,step:'gate',picks:[],seen:false,observed:[],endings:[]});
export const wayKey=(way:readonly string[])=>way.join('/');
export function choices(steps:readonly string[]){
  return {door:steps[0] as Door|undefined,wind:steps[1] as Wind|undefined,delivery:steps[2] as Delivery|undefined,verse:steps[3] as Verse|undefined};
}
export function stepsFor(picks:readonly string[]):Step[]{
  const steps:Step[]=['gate'];
  if(picks[0])steps.push('threshold','farewell','window');
  if(picks[1])steps.push('ripples','burial','hillside','linen');
  if(picks[2]){
    if(picks[2]!=='silent')steps.push('answer');
    steps.push('ink','gathering');
  }
  if(picks[3])steps.push('verse','ending');
  return steps;
}
export function nextStep(p:Progress,pick?:string):Step|undefined{
  const {step,picks}=p;
  if(belongs(step)){
    if(!pick||!(options[step] as readonly string[]).includes(pick))return;
    const branch=stepsFor([...picks,pick]);
    return branch[branch.indexOf(step)+1];
  }
  if(pick!==undefined)return;
  const path=stepsFor(picks);
  return path[path.indexOf(step)+1];
}
export function advance(p:Progress,pick?:string):Progress{
  if(!p.seen)return p;
  const step=nextStep(p,pick);
  if(!step)return p;
  const picks=pick?[...p.picks,pick]:p.picks;
  if(step==='ending'){
    const add=!p.endings.some(w=>wayKey(w)===wayKey(picks));
    return {...p,step,picks,seen:true,endings:add?[...p.endings,picks.slice() as Way]:p.endings};
  }
  const next={...p,step,picks,seen:false};
  delete next.ink;
  return next;
}
export function returnTo(p:Progress,step:Decision):Progress{
  const i=decisions.indexOf(step);
  if(i<0||i>=p.picks.length)return p;
  const base={...pauseLater(p)};
  delete base.ink;
  return {...base,step,picks:p.picks.slice(0,i),seen:true,observed:p.observed.filter(s=>decisions.indexOf(s)<=i)};
}
export function revisitEnding(p:Progress,way:Way):Progress{
  if(!p.endings.some(s=>wayKey(s)===wayKey(way)))return p;
  const base={...pauseLater(p)};
  delete base.ink;
  return {...base,step:'ending',picks:way.slice(),seen:true,observed:[]};
}

export function pauseLater(p:Progress):Progress{
  return p.later?{...p,later:{...p.later,active:false}}:p;
}
/** Only after an explicit rewind. The edition, archives and collected
 * endings stay as they were, with subsequent events hidden by the cap. */
export function lastAllowedTurn(p:Progress,limit:number):Progress|undefined{
  if(!mayRead(limit,p.step)){
    const step=decisions.slice(0,p.picks.length).reverse().find(k=>mayRead(limit,k));
    return step?returnTo(p,step):undefined;
  }
  const later=p.later;
  if(!later?.active||times[later.step]<=limit)return;
  const step=turns.slice(0,later.acts.length).reverse().find(k=>times[k]<=limit);
  return step?{...p,later:turnBack(later,step)}:pauseLater(p);
}
export function restartMain(p:Progress):Progress{
  const {endings,later}=pauseLater(p);
  return {...emptyProgress(),endings,...later?{later}:{}};
}
function check(ok:unknown):asserts ok{
  if(!ok)throw Error('《一声叩门》的进度不完整或版本不匹配。');
}
function validChoices(value:unknown):asserts value is string[]{
  check(Array.isArray(value)&&value.length<=4);
  for(let i=0;i<value.length;i++)check((options[decisions[i]] as readonly unknown[]).includes(value[i]));
}
export function validateMainProgress(value:unknown):Progress{
  check(typeof value==='object'&&value!==null&&!Array.isArray(value));
  const x=value as Progress;
  const ink=Object.hasOwn(x,'ink');
  if(ink)check(x.step==='ink'&&Number.isInteger(x.ink)&&x.ink!>=1&&x.ink!<=4);
  check(Object.keys(x).length===(Object.hasOwn(x,'later')?7:6)+(ink?1:0)&&['version','step','picks','seen','observed','endings'].every(k=>Object.hasOwn(x,k)));
  check(x.version===1&&typeof x.step==='string'&&Object.hasOwn(chapters,x.step)&&typeof x.seen==='boolean');
  validChoices(x.picks);
  const path=stepsFor(x.picks);
  check(path.includes(x.step)&&path.filter(s=>belongs(s)&&path.indexOf(s)<path.indexOf(x.step)).length===x.picks.length);
  check(Array.isArray(x.observed)&&x.observed.length<=4&&new Set(x.observed).size===x.observed.length);
  for(const item of x.observed)check(decisions.includes(item)&&path.includes(item)&&path.indexOf(item)<=path.indexOf(x.step));
  check(Array.isArray(x.endings)&&x.endings.length<=81);
  const seen=new Set<string>();
  for(const route of x.endings){
    validChoices(route);check(route.length===4&&!seen.has(wayKey(route)));seen.add(wayKey(route));
  }
  if(x.step==='ending')check(x.seen&&seen.has(wayKey(x.picks)));
  const later=Object.hasOwn(x,'later')?checkSequel(x.later,x.endings):undefined;
  if(later?.active)check(x.step==='ending'&&matches(later.origin,x.picks));
  return {...ink?{ink:x.ink}:{},...later?{later}:{},version:1,step:x.step,picks:[...x.picks],seen:x.seen,observed:[...x.observed],endings:x.endings.map(w=>[...w])};
}
