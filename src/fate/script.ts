import thread from '../../data/canon/garden-thread.json';
import {decisions,options,type Decision,type Progress,type Step,type Way} from './save';
export const story=thread;
export const info=(step:Step)=>story.scenes[step];
export type Answer={label:string;line:string;effect:string;memory:string;trace:string};
export function answerAt(where:Decision,key:string):Answer{
  const choice=story.answers[where];
  if(!Object.hasOwn(choice,key))throw Error('未知的应答');
  return choice[key as keyof typeof choice];
}
export const decisionAt=(p:Progress)=>decisions[p.picks.length-1];
export const original=(where:Decision,key:string)=>options[where][0]===key;
export const changed=(p:Progress)=>p.picks.some((pick,i)=>!original(decisions[i],pick));
export function outcome(way:Way){
  const [door,wind,parcel,verse]=way;
  const {end}=story.codas;
  return verse==='draft'?end.draft[door]:verse==='borrow'?end.borrow[wind]:end.fine[parcel];
}

export function coda([door,wind,parcel,verse]:Way){
  const notes=story.codas;
  return notes.door[door]+notes.wind[wind]+(verse==='fine'?notes.afterFine:notes.delivery)[parcel];
}
