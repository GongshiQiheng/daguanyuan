import pages from '../../data/canon/garden-volumes.json';
import sites from '../../data/canon/garden-shots.json';

export type Station=typeof pages.volumes[number]['steps'][number];
export type Volume=typeof pages.volumes[number];
export type ReadingLimit=number|null;
export type Ledger={last?:string;solved:string[]};
export const volumes=pages.volumes;
const marks=volumes.flatMap(v=>v.steps);
const marked=new Set(marks.map(s=>s.sceneId));
export const firstAt=(step:Station)=>sites.shots.find(s=>s.sceneId===step.sceneId)!;
export const forScene=(id?:string)=>volumes.find(v=>v.steps.some(s=>s.sceneId===id));
export const actFor=(id?:string):Station|undefined=>marks.find(s=>s.sceneId===id);
export const visible=(step:Station,limit:ReadingLimit)=>limit===null||firstAt(step).chapter<=limit;
export const titleAt=(step:Station,known=true)=>!known&&step.curtain?step.curtain:(sites.programs as Record<string,string>)[step.sceneId]??firstAt(step).label;
export const visibleSteps=(v:Volume,limit:ReadingLimit)=>v.steps.filter(s=>visible(s,limit));
export const readTo=(v:Volume)=>firstAt(v.steps[v.steps.length-1]).chapter;
export const wholeVolume=(v:Volume,limit:ReadingLimit)=>limit===null||readTo(v)<=limit;
export const allSolved=(v:Volume,ledger:Ledger)=>v.steps.every(s=>ledger.solved.includes(s.sceneId));
export const remaining=(v:Volume,ledger:Ledger,limit:ReadingLimit)=>visibleSteps(v,limit).some(s=>!ledger.solved.includes(s.sceneId));
// When later scenes are hidden, even the cover must not give away their subject.
export const visibleTitle=(v:Volume,limit:ReadingLimit)=>wholeVolume(v,limit)?v.title:visible(v.steps[0],limit)?titleAt(v.steps[0],false):'未读';
export const numerals=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
export const volumeNumber=(v:Volume)=>'卷'+numerals[volumes.indexOf(v)];
export const volumeOf=(s:Station)=>forScene(s.sceneId)!;
export const chapterSpan=(v:Volume,limit:ReadingLimit)=>{
  const scenes=visibleSteps(v,limit);
  if(!scenes.length)return '';
  const start=firstAt(scenes[0]).chapter,end=firstAt(scenes.at(-1)!).chapter;
  return (start>80?'程高续回 · ':'')+'第'+start+(start===end?'':'至'+end)+'回';
};
export function nextStep(step:Station,limit:ReadingLimit){
  const list=visibleSteps(volumeOf(step),limit);
  const index=list.indexOf(step);
  return index<0?undefined:list[index+1];
}
/** A late entry or a detour must not skip an earlier unsolved page on closing. */
export function onward(step:Station,ledger:Ledger,limit:ReadingLimit) {
  const v=volumeOf(step);
  const list=visibleSteps(v,limit);
  const pos=list.indexOf(step);
  if(pos<0)return;
  const next=list[pos+1];
  const rest=[...list.slice(pos+1),...list.slice(0,pos)];
  return rest.find(s=>!ledger.solved.includes(s.sceneId))??next;
}
export function bookmark(v:Volume,ledger:Ledger,limit:ReadingLimit){
  const list=visibleSteps(v,limit);
  const last=list.find(s=>s.sceneId===ledger.last);
  if(last&&!ledger.solved.includes(last.sceneId))return last;
  const next=last&&nextStep(last,limit);
  return (next&&!ledger.solved.includes(next.sceneId)?next:undefined)??list.find(s=>!ledger.solved.includes(s.sceneId))??list[0];
}
export function openingVolume(ledger:Ledger,limit:ReadingLimit,place?:string|null) {
  const available=volumes.filter(v=>visible(v.steps[0],limit));
  const last=actFor(ledger.last);
  const current=last&&visible(last,limit)&&volumeOf(last);
  const here=place?available.filter(v=>v.steps.some(s=>visible(s,limit)&&firstAt(s).placeId===place)):[];
  const list=here.length?here:available;
  if(current&&list.includes(current)&&remaining(current,ledger,limit))return current;
  return list.find(v=>remaining(v,ledger,limit))??list[0];
}
export function answerPair(step:Station){
  // A stable order for screen readers, repeat visits, and keyboard shortcuts.
  const even=Array.from(step.sceneId).reduce((a,c)=>a+c.charCodeAt(0),0)%2===0;
  return even?[step.other,step.answer]:[step.answer,step.other];
}

export const ledgerKey='garden.reading.visits.1';
export function decodeLedger(raw:string|null):Ledger {
  if(!raw||raw.length>16000)return {solved:[]};
  try{
    const data=JSON.parse(raw);
    if(!Array.isArray(data.solved))return {solved:[]};
    const solved=Array.from(new Set<string>(data.solved.filter((id:unknown)=>typeof id==='string'&&marked.has(id))));
    return {solved,...(marked.has(data.last)?{last:data.last}:{})};
  }catch{return {solved:[]};}
}
export function enterPage(ledger:Ledger,step:Station,solve=false):Ledger{
  const solved=solve&&!ledger.solved.includes(step.sceneId)?[...ledger.solved,step.sceneId]:ledger.solved;
  return {last:step.sceneId,solved};
}
export function mergeLedgers(current:Ledger,previous:Ledger):Ledger{
  return {...current,solved:[...new Set([...current.solved,...previous.solved])]};
}
