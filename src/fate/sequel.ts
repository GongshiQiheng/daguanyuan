import type {Way} from './save';

// Saving one chapter beyond the poetry club never unlocks a later chapter.
// Decisions are replayed from the beginning on read, including the outcome
// of the appeal. No user-supplied outcome, chapter or line is trusted.
export const alternatives={
  winter:['cover','admit'],search:['fold','record'],summons:['silence','plead','escort'],agency:['remain','free'],
} as const;
export type Turning=keyof typeof alternatives;
export const turns:Turning[]=['winter','search','summons','agency'];
export const traces=['box','shoes','cup'] as const;
export type Trace=typeof traces[number];
export const promises=['guess','saw','hush'] as const;
export type PromiseMade=typeof promises[number];
export const times={winter:52,needle:52,search:74,oath:74,witness:74,testimony:74,summons:77,ruling:77,visit:77,agency:77,vow:77,spring:78,end:78};
export type LateStep=keyof typeof times;
export type Result='elegy'|'refused'|'shelter'|'remain'|'free';
export type RecordOfLife={origin:Way;acts:string[];word?:PromiseMade};
export type Sequel=RecordOfLife&{
  active:boolean;step:LateStep;seen:boolean;stitches:number;tea?:1|2;deposited?:true;looked?:Trace[];collection:RecordOfLife[];
};
export const turn=(key:LateStep):key is Turning=>Object.hasOwn(alternatives,key);
export const matches=(a:readonly string[],b:readonly string[])=>a.join('/')===b.join('/');
export function startLater(origin:Way,collection:RecordOfLife[]=[]):Sequel{
  return {origin:origin.slice() as Way,acts:[],active:true,seen:false,step:'winter',stitches:0,collection};
}
export function witnesses({origin:[door,wind,delivery],acts:[winter,raid],word}:RecordOfLife){
  // Separate the reasons why someone is willing and able to vouch
  // for her. An unasked question is never retold as a fact.
  const name=winter==='admit';
  const record=raid==='record';
  const messenger=delivery==='message'||door!=='shut'&&delivery==='ask';
  const help=wind==='hail'&&record;
  return {name,record,messenger,help,firsthand:word==='saw'};
}
export function ruling(life:RecordOfLife):'choose'|'elegy'|'refused'|'shelter'{
  const {name,record,messenger,help,firsthand}=witnesses(life);
  const ask=life.acts[2];
  if(ask==='silence')return 'elegy';
  if(ask==='escort')return 'shelter';
  // A statement is independent of the search slip. Testimony alone buys
  // time for care. It needs another voice or the slip to earn a hearing.
  if(record&&(name||help||messenger||firsthand)||firsthand&&(name||messenger))return 'choose';
  return name||record||messenger||firsthand?'shelter':'refused';
}
export function settlement(life:RecordOfLife):Result{
  const decision=ruling(life);
  return decision==='choose'?life.acts[3] as 'remain'|'free':decision;
}
export const gone=(life:RecordOfLife)=>['elegy','refused'].includes(ruling(life));
function pathOf(life:RecordOfLife){
  const steps:LateStep[]=['winter'];
  if(life.acts[0])steps.push('needle','search');
  if(life.acts[1]){
    steps.push('oath');
    if(life.word)steps.push('witness','testimony');
    else if('looked' in life)steps.push('witness');
    steps.push('summons');
  }
  if(life.acts[2]){
    steps.push('ruling','visit');
    if(ruling(life)==='choose')steps.push('agency');
    if(life.acts[3])steps.push('vow');
    if(ruling(life)!=='choose'||life.acts[3])steps.push('spring','end');
  }
  return steps;
}
// A visit is optional. It never mutates the search decision, turns a
// private recollection into an official record, or bypasses the question.
export function returnToRoom(p:Sequel,retell=false):Sequel{
  if(retell?!p.word:!p.seen||p.step!=='oath')return p;
  const next:Sequel={...p,step:'witness',seen:retell,looked:retell?[...traces]:[],acts:p.acts.slice(0,2)};
  delete next.tea;
  delete next.deposited;
  delete next.word;
  return next;
}
export function inspectTrace(p:Sequel,trace:Trace):Sequel{
  if(p.step!=='witness'||!p.seen||!p.looked||!traces.includes(trace)||p.looked.includes(trace))return p;
  return {...p,seen:false,looked:[...p.looked,trace]};
}
export function giveWord(p:Sequel,word:PromiseMade):Sequel{
  if(p.step!=='witness'||!p.seen||!promises.includes(word)||!traces.every(x=>p.looked?.includes(x)))return p;
  const next:Sequel={...p,word,step:'testimony',seen:false};
  delete next.looked;
  return next;
}

export function nextLater(p:Sequel,pick?:string):LateStep|undefined{
  if(p.step==='witness')return;
  if(turn(p.step)){
    if(!pick||!(alternatives[p.step] as readonly string[]).includes(pick))return;
  }else if(pick!==undefined)return;
  const path=pathOf({...p,acts:pick?[...p.acts,pick]:p.acts});
  return path[path.indexOf(p.step)+1];
}
export function progressLater(p:Sequel,pick?:string):Sequel{
  if(!p.seen)return p;
  const step=nextLater(p,pick);
  if(!step)return p;
  const acts=pick?[...p.acts,pick]:p.acts;
  const next={...p,step,acts,seen:step==='end'};
  delete next.tea;
  delete next.deposited;
  if(step==='end'){
    const result=settlement(next);
    next.collection=[...p.collection.filter(w=>settlement(w)!==result),{origin:p.origin,acts,...p.word?{word:p.word}:{}}];
  }
  return next;
}
export function turnBack(p:Sequel,key:Turning):Sequel{
  const index=turns.indexOf(key);
  if(index<0||!p.acts[index])return p;
  const next={...p,acts:p.acts.slice(0,index),stitches:index===0?0:p.stitches,step:key,seen:true};
  delete next.tea;
  delete next.deposited;
  delete next.looked;
  if(index<=1)delete next.word;
  return next;
}
function check(pass:unknown):asserts pass{if(!pass)throw Error('晴雯篇的存档有误。')}
function valid(life:RecordOfLife,endings:Way[],complete:boolean){
  check(life&&Array.isArray(life.origin)&&life.origin.length===4&&endings.some(route=>route.every((id,i)=>life.origin[i]===id)));
  check(Array.isArray(life.acts)&&life.acts.length<=4);
  for(let i=0;i<life.acts.length;i++)check((alternatives[turns[i]] as readonly string[]).includes(life.acts[i]));
  if(Object.hasOwn(life,'word'))check(life.acts.length>=2&&promises.includes(life.word!));
  if(life.acts.length===4)check(ruling(life)==='choose');
  if(complete)check(pathOf(life).includes('end'));
}
export function checkSequel(value:unknown,endings:Way[]):Sequel{
  const p=value as Sequel;
  check(!!p&&typeof p==='object'&&!Array.isArray(p));
  const served=Object.hasOwn(p,'tea'),slip=Object.hasOwn(p,'deposited');
  const visit=Object.hasOwn(p,'looked'),spoken=Object.hasOwn(p,'word');
  check(Object.keys(p).length===7+Number(served)+Number(visit)+Number(spoken)+Number(slip));
  check(visit===(p.step==='witness'));
  if(visit){
    const clues=p.looked;
    check(!spoken&&Array.isArray(clues)&&clues.length<=traces.length&&
      new Set(clues).size===clues.length&&clues.every(k=>traces.includes(k)));
  }
  if(spoken)check(p.step!=='oath'&&p.step!=='witness');
  if(served)check(p.step==='visit'&&(p.tea===1||p.tea===2));
  check(['step','active','origin','acts','seen','stitches','collection'].every(k=>Object.hasOwn(p,k)));
  valid(p,endings,false);
  if(slip)check(p.deposited===true&&p.step==='ruling'&&p.acts[1]==='record'&&p.acts[2]==='plead');
  check(typeof p.active==='boolean'&&typeof p.seen==='boolean'&&Number.isInteger(p.stitches)&&p.stitches>=0&&p.stitches<=4);
  const path=pathOf(p),index=path.indexOf(p.step);
  check(index>=0&&path.slice(0,index).filter(turn).length===p.acts.length);
  check(p.step!=='winter'||!p.stitches);
  check(Array.isArray(p.collection)&&p.collection.length<=5);
  const names=new Set<Result>();
  for(const record of p.collection){
    valid(record,endings,true);
    check(Object.keys(record).length===(record.word?3:2)&&!names.has(settlement(record)));
    names.add(settlement(record));
  }
  if(p.step==='end')check(p.seen&&p.collection.some(w=>matches(w.origin,p.origin)&&matches(w.acts,p.acts)&&w.word===p.word));
  const copy=(w:RecordOfLife)=>({acts:w.acts.slice(),origin:w.origin.slice() as Way,...w.word?{word:w.word}:{}});
  return {...copy(p),...slip?{deposited:true as const}:{},...visit?{looked:p.looked!.slice()}:{},...served?{tea:p.tea}:{},active:p.active,seen:p.seen,step:p.step,stitches:p.stitches,collection:p.collection.map(copy)};
}
