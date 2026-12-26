import scene from '../../data/canon/thread-encore.json';
import {answerAt,story} from '../fate/script';
import {options,type Decision} from '../fate/save';
import type {AgentId,ConversationContext,Memory,WorldState} from './types';
import type {EncounterChoice} from './participation';
import {addMemory,clamp,clockLabel} from './world';

const people=['daiyu','baoyu','baochai'] as const;
type Person=typeof people[number];
const turns=[...people,'daiyu'] as const;
const privateNote='【一声叩门 · 玩家经历】';
const witnessed='【散社以后 · 当面】';
const key=(w:WorldState,i:number)=>w.worldId+':encounter:thread:'+(w.editionId??'original80')+':'+i;
export const isThreadEncounter=(id:string)=>/^if:\d+:encounter:thread:(original80|cheng120|guiyou108):[0-3]$/.test(id);
export const threadQuestions=Object.values(scene.questions);
type Topic=keyof typeof scene.questions;
type Recollection={id:string;content:string};

function recall<D extends Decision>(w:WorldState,id:Person,decision:D){
  for(const pick of options[decision] as readonly (typeof options[D][number])[]){
    const content=privateNote+answerAt(decision,pick).memory;
    const memory=w.agents[id].memories.find(m=>m.type==='reflection'&&m.origin==='intervention'&&m.tick===0&&
      m.participants.length===1&&m.participants[0]===id&&m.content===content);
    if(memory)return {pick,memory};
  }
}
function heard(w:WorldState,id:Person,turn:number){
  const speaker=turns[turn];
  return w.agents[id].memories.find(m=>m.type==='interaction'&&m.origin==='player'&&m.sourceAgent===speaker&&
    m.tick===0&&m.sourceEventId?.includes(':moment:')&&m.sourceEventId.includes(':thread:'+turn+':')&&
    m.content.startsWith(witnessed)&&m.participants.length===people.length&&people.every(p=>m.participants.includes(p)));
}
function history(w:WorldState){
  return w.resolvedEncounters?.filter(e=>isThreadEncounter(e.id))??[];
}

/** Derive eligibility entirely from this snapshot. A normal poetry-37 world,
 * even with a player-supplied look-alike message, is not a thread handoff. */
function checkedTable(w:WorldState){
  if(w.branchId!=='if'||!/^if:\d+$/.test(w.worldId??'')||w.storyNodeId!==scene.node||w.storyChapter!==scene.chapter)return;
  if(!recall(w,'daiyu','gate')||!recall(w,'daiyu','linen')||
    !recall(w,'baoyu','gathering')||!recall(w,'baochai','window'))return;
  // An explicit fork remaps completed encounter IDs and keeps its witnesses.
  // Copying an outcome alone must never teach a listener what was said.
  const prior=history(w),choices:Option[]=[];
  if(prior.length>turns.length)return;
  for(const [i,event] of prior.entries()){
    if(event.id!==key(w,i)||event.tick!==0)return;
    const choice=build[i](w).choices.find(c=>c.id===event.choice);
    const source=heard(w,turns[i],i)?.sourceEventId;
    if(!choice||!source?.endsWith(':thread:'+i+':'+choice.topic))return;
    if(!people.every(id=>{
      const m=heard(w,id,i);
      return m?.sourceEventId===source&&m.content===witnessed+choice.line;
    }))return;
    choices.push(choice);
  }
  return choices;
}
export function isThreadWorld(w:WorldState):boolean{
  return w.tick===0&&w.minutes===16*60&&!w.continuation?.sequence&&
    people.every(id=>w.agents[id].alive&&w.agents[id].location===scene.place&&
      w.agents[id].spot===w.agents.daiyu.spot)&&!!checkedTable(w);
}

/** Only replay the lines heard at this table, even after time has advanced.
 * Reconstruct them from the script. Never send private chat, evidence IDs,
 * or untrusted text from an imported log as a witnessed line. */
export function threadContinuation(w:WorldState){
  const choices=checkedTable(w);
  if(!choices?.length)return;
  const goals:Partial<Record<AgentId,string>>={};
  choices.forEach((choice,i)=>{if(choice.goal)goals[turns[i]]=choice.goal;});
  function memories(id:AgentId):Memory[]{
    if(id==='wangxifeng')return [];
    return choices!.map((choice,i)=>({
      id:id+':table:'+i,tick:0,sourceAgent:turns[i],origin:'player',type:'interaction',
      content:witnessed+choice.line,participants:[...people],importance:96,
    }));
  }
  return {goals,memories};
}
export function threadTurn(w:WorldState):AgentId|null{
  return isThreadWorld(w)?turns[history(w).length]??null:null;
}
export function threadHistory(w:WorldState){
  return isThreadWorld(w)?history(w):[];
}

interface Option extends EncounterChoice {
  topic:Topic;line:string;reason:string;proof:Memory[];
  trust?:[Person,Person,number];goal?:string;ending?:string;
}
interface Turn {title:string;text:string;choices:Option[]}
const quiet='now';
function first(w:WorldState):Turn{
  const gate=recall(w,'daiyu','gate')!,linen=recall(w,'daiyu','linen')!;
  const door=scene.door[gate.pick],cloth=scene.linen[linen.pick],skip=scene.first.quiet;
  return {title:scene.first.title,text:door.memory,choices:[
    {id:'door',label:door.label,consequence:scene.first.door,tone:'chat',line:door.say,
      topic:'door',proof:[gate.memory],reason:'宝玉听她当面提起那夜的事，肯把诗笺搁下，先听她说完。',trust:['baoyu','daiyu',2]},
    {id:'linen',label:cloth.label,consequence:scene.first.linen,tone:'comfort',line:cloth.say,
      topic:'linen',proof:[linen.memory],reason:'她把当日收帕的事说给了两人听。',trust:['baoyu','daiyu',2]},
    {id:'quiet',label:skip.label,consequence:skip.consequence,tone:'chat',line:skip.say,
      topic:quiet,proof:[],reason:'她没开口，两人无从猜知纸外的事。'},
  ]};
}

function second(w:WorldState):Turn{
  // Read Baoyu's own observation. He must not see Daiyu's private choice
  // as a result of looking up the answer in a global progress store.
  const remembered=heard(w,'baoyu',0)!;
  const door=Object.values(scene.door).find(item=>remembered.content===witnessed+item.say);
  const linen=Object.values(scene.linen).find(item=>remembered.content===witnessed+item.say);
  const topic=door?'door':linen?'linen':quiet;
  const verse=recall(w,'baoyu','gathering')!;
  const direct=door??linen;
  const prior=scene.second;
  return {title:prior.title,text:remembered.content.slice(witnessed.length),choices:[
    {id:'answer',label:prior.speak[topic===quiet?'quiet':topic],tone:'comfort',topic,
      line:direct?.answer??prior.quiet[verse.pick],proof:direct?[remembered]:[remembered,verse.memory],
      consequence:direct?'只答她刚说的这一件事，旁人也会听见。':'只说方才作诗的事，过往仍由她自己开口。',
      reason:direct?'黛玉亲耳听到了宝玉的回答。':'宝玉没有替沉默的黛玉猜心事。',
      trust:['daiyu','baoyu',direct?5:2]},
    {id:'wait',label:prior.wait,consequence:direct?prior.cost:prior.respect,tone:'chat',
      topic,line:prior.hold,proof:[remembered],reason:direct?'她当面说出旧事，却没有等到回音。':'她没有开口，宝玉也没有追问。',
      trust:['daiyu','baoyu',direct?-3:1]},
  ]};
}

function third(w:WorldState):Turn{
  const wind=recall(w,'baochai','window')!,item=scene.window[wind.pick],borrowed=wind.pick==='pretend';
  return {title:scene.third.title,text:item.memory,choices:[
    {id:'speak',label:item.label,consequence:item.consequence,tone:'chat',topic:'window',line:item.say,proof:[wind.memory],
      reason:borrowed?'宝钗认下借名的事。黛玉听见了，小红还没有。':'宝钗只说了自己的行止，未转述旁人的私话。',
      trust:['daiyu','baochai',borrowed?3:2],goal:borrowed?'找小红当面澄清滴翠亭的误会':undefined},
    {id:'keep',label:scene.third.keep,consequence:scene.third.consequence,tone:'chat',
      topic:quiet,line:scene.third.say,proof:[],reason:'她没有开口，旁人只看见她搁下扇子。'},
  ]};
}

function last(w:WorldState):Turn{
  const answer=heard(w,'daiyu',1)!,fan=heard(w,'daiyu',2)!;
  const owedName=fan.content===witnessed+scene.window.pretend.say;
  const unanswered=answer.content===witnessed+scene.second.hold;
  const type=owedName?'name':answer.sourceEventId!.endsWith(':now')?'quiet':unanswered?'owed':'answered';
  const ending=scene.endings[type];
  const target=owedName?'baochai':'baoyu';
  return {title:'帘前留步',text:ending.prompt,choices:(['together','apart'] as const).map(id=>{
    const choice=ending[id];
    return {id,label:choice.label,consequence:choice.next,tone:id==='together'?'comfort':'chat',
      topic:owedName?'window':quiet,line:choice.say,proof:owedName?[fan]:[heard(w,'daiyu',0)!,answer],
      goal:choice.next,reason:choice.next,ending:choice.title,
      trust:id==='together'?[target,'daiyu',4]:undefined};
  })};
}
const build=[first,second,third,last];
export function threadEncounter(w:WorldState,id:AgentId){
  if(id==='wangxifeng'||!isThreadWorld(w))return;
  const prior=history(w),n=prior.length,speaker=turns[n];
  if(id!==speaker)return {id:key(w,Math.max(0,n-1)),title:scene.title,
    text:speaker?'下一句，且听'+w.agents[speaker].name+'。':'散席的三人各有所得。',
    choices:[] as EncounterChoice[],resolved:prior.at(-1)};
  const turn=build[n](w);
  return {id:key(w,n),title:turn.title,text:turn.text,resolved:undefined,
    choices:turn.choices.map(({id,label,consequence,tone}):EncounterChoice=>({id,label,consequence,tone}))};
}

/** A long private exchange should evict a routine chat before the shared
 * scene it refers to. Keep the same 48-memory ceiling as ordinary play. */
export function makeRoomAtTable(w:WorldState,id:AgentId){
  const memories=w.agents[id].memories;
  if(memories.length<48||id==='wangxifeng'||!isThreadWorld(w))return;
  const oldest=memories.findIndex(m=>m.origin==='player'&&m.type==='interaction'&&!m.sourceEventId?.includes(':thread:'));
  if(oldest>=0)memories.splice(oldest,1);
}
export function applyThreadChoice(w:WorldState,encounter:string,choiceId:string,momentId:string){
  const prior=history(w),n=prior.length,speaker=turns[n];
  if(!speaker||key(w,n)!==encounter||!isThreadWorld(w))throw Error('这一刻已经过去。');
  const chosen=build[n](w).choices.find(c=>c.id===choiceId);
  if(!chosen)throw Error('请重新选择眼前的应答。');
  const eventId=momentId+':thread:'+n+':'+chosen.topic;
  const evidenceIds=chosen.proof.map(m=>m.id);
  let reason=chosen.reason;
  if(chosen.trust){
    const [from,to,by]=chosen.trust;
    const relation=w.agents[from].relationships[to],before=relation.trust;
    relation.trust=clamp(before+by);
    reason+=' '+w.agents[from].name+'对'+w.agents[to].name+'的信任 '+before+' → '+relation.trust+'。';
  }
  if(chosen.goal){
    const actor=w.agents[speaker];
    actor.goals=[chosen.goal,...actor.goals.filter(g=>g!==chosen.goal)];
    actor.plan=null;
    if(actor.story)actor.story.steps=[];
  }
  // All three hear the words or see the gesture, not the speaker's reasons,
  // trust scores or evidence. This is not a fact for automatic gossip.
  for(const id of people)makeRoomAtTable(w,id);
  for(const id of people)addMemory(w.agents[id],{
    tick:w.tick,type:'interaction',participants:[...people],sourceAgent:speaker,
    origin:'player',sourceEventId:eventId,content:witnessed+chosen.line,importance:96,
    ...(id===speaker&&evidenceIds.length?{evidenceIds}:{}),
  });
  const outcome=(chosen.ending?'《'+chosen.ending+'》 ':'')+chosen.line+' '+reason;
  w.resolvedEncounters=[...(w.resolvedEncounters??[]),{id:encounter,choice:chosen.id,outcome,tick:w.tick}].slice(-32);
  w.events.push({id:eventId,tick:w.tick,time:clockLabel(w.minutes),kind:'choice',agent:speaker,
    location:scene.place,contentType:'generated',text:'【散社以后 · 另演】'+outcome,reason,evidenceIds});
  return chosen.ending??chosen.label;
}

function topicOf(message:string):Topic|undefined{
  if(/滴翠|亭外|窗下|借名|桥响|小红/.test(message))return 'window';
  if(/手帕|旧帕|帕子|捎话|养着/.test(message))return 'linen';
  if(/叩门|敲门|门外|门口|关门|怡红院|晴雯/.test(message))return 'door';
  if(/刚才|方才|散社|海棠社|明日|明儿|约定|明天|沉默/.test(message))return 'now';
}
export const localThreadTopic=(message:string)=>!!topicOf(message);

function personal(m:Recollection,id:Person,topic:Topic){
  if(!m.id.startsWith(id+':0:')||!m.id.endsWith(':reflection:')||!m.content.startsWith(privateNote))return false;
  const text=m.content.slice(privateNote.length);
  if(topic==='now')return true;
  if(topic==='door')return id==='baoyu'&&Object.values(story.hillside.baoyu).includes(text)||
    id==='daiyu'&&Object.values(story.answers.gate).some(x=>x.memory===text);
  if(topic==='window')return id==='baochai'&&Object.values(story.answers.window).some(x=>x.memory===text);
  return id!=='baochai'&&Object.values(story.codas.end.fine).some(x=>x[1]===text)||
    id==='daiyu'&&Object.values(story.answers.linen).some(x=>x.memory===text)||
    id==='baoyu'&&Object.values(story.parting).includes(text);
}
function publicLine(m:Recollection,id:Person,topic:Topic){
  return m.id.startsWith(id+':interaction:')&&m.id.includes(':thread:')&&m.content.startsWith(witnessed)&&
    (topic==='now'||m.id.endsWith(':'+topic));
}

/** Local questions can reach an earlier personal memory even after the
 * general six-item relevance window has moved past this scene. */
export function threadEvidence(w:WorldState,id:AgentId,message:string,regular:Memory[]){
  const topic=topicOf(message);
  if(!topic||id==='wangxifeng'||!isThreadWorld(w))return regular;
  const own=w.agents[id].memories,spoken=own.filter(m=>publicLine(m,id,topic)).reverse();
  const recalled=own.filter(m=>personal(m,id,topic)).reverse();
  const ordered=[...spoken,...recalled,...regular];
  return ordered.filter((m,i)=>ordered.findIndex(other=>other.id===m.id)===i).slice(0,6);
}

export function threadReply(context:ConversationContext):{reply:string;evidenceIds:string[]}|undefined{
  const topic=topicOf(context.message),id=context.agent;
  if(!topic||id==='wangxifeng'||context.literary?.chapter!==37)return;
  // An invitation is evidence of an intention, never of tomorrow's outcome.
  // Look it up in the respondent's memory, without consulting other actors.
  if(topic==='now'){
    const ending=context.memories.find(m=>publicLine(m,id,topic)&&m.id.includes(':thread:3:'));
    if(ending)for(const route of Object.values(scene.endings)){
      const pick=[route.together,route.apart].find(item=>ending.content===witnessed+item.say);
      if(pick)return {reply:pick.after[id],evidenceIds:[ending.id]};
    }
  }
  const prior=context.memories.find(m=>personal(m,id,topic));
  const spoken=context.memories.filter(m=>publicLine(m,id,topic)).slice(0,topic==='now'?1:2).reverse();
  const evidence=prior&&(!spoken.length||topic!=='now')?[prior,...spoken]:spoken;
  if(!evidence.length)return {reply:scene.unknown[id],evidenceIds:[]};
  const name={daiyu:'黛玉',baoyu:'宝玉',baochai:'宝钗'}[id];
  const firstPerson=(line:string)=>line.startsWith(name)?'我'+line.slice(name.length):line;
  const reply=evidence.map((m,i)=>{
    if(m.content.startsWith(privateNote))return (spoken.length?'原先我只记得这些。':'')+firstPerson(m.content.slice(privateNote.length));
    return (m===spoken[0]?(i?'方才又有这一段。':'方才的事，我倒记得清楚。'):'')+firstPerson(m.content.slice(witnessed.length));
  }).join(' ');
  return {reply,evidenceIds:evidence.map(m=>m.id)};
}

/** Supply just the words spoken at the table. An unquoted gesture has no
 * voice. Narration, the grounds for a choice and trust changes stay offstage. */
export function newThreadLine(before:WorldState,after:WorldState){
  if(after.events[0]?.kind!=='choice'||after.worldId!==before.worldId||after.editionId!==before.editionId||
    after.interactionSerial!==(before.interactionSerial??0)+1||!isThreadWorld(before)||!isThreadWorld(after))return;
  const prior=history(before),next=history(after),index=prior.length,speaker=turns[index];
  if(next.length!==index+1||speaker!==after.events[0].agent||prior.some((e,i)=>e.choice!==next[i].choice))return;
  const option=build[index](after).choices.find(c=>c.id===next[index].choice)!;
  const listener:Person=speaker!=='daiyu'?'daiyu':option.topic==='window'?'baochai':'baoyu';
  const words=Array.from(option.line.matchAll(/“([^”]+)”/gu),match=>match[1]).join('');
  return {speaker,listener,words};
}
