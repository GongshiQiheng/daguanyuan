import {checkAction,directMessage,inQuotation} from '../../server/ensemble.mjs';
import type {CanonData} from '../data/types';
import type {Continuation} from '../simulation/continuationTypes';
import {agentIds,type AgentId,type WorldState} from '../simulation/types';
import type {RepertoryBeat} from './data';

type Episode=Continuation['episodes'][number];
type Highlight=NonNullable<RepertoryBeat['highlight']>;
const names: Record<AgentId,string[]>={
  baoyu:['贾宝玉','賈寶玉','宝玉','寶玉'],daiyu:['林黛玉','黛玉','林姑娘'],
  baochai:['薛宝钗','薛寶釵','宝钗','寶釵','宝姑娘'],wangxifeng:['王熙凤','王熙鳳','凤姐','鳳姐','琏二奶奶','熙凤'],
};

// The viewer slices the unmodified saved prose with UTF-16 offsets.
// Never search a different branch, a summary or the source novel.
export function literal(narrative:string,paragraphId:string,words:string):Highlight|undefined{
  const start=narrative.indexOf(words);
  if(start>=0&&start===narrative.lastIndexOf(words))return {paragraphId,start,end:start+words.length};
}

const overlap=(a:Highlight,b:Highlight)=>a.start<b.end&&b.start<a.end;
const movement={
  observe:/看|望|瞧|眺|观|觀|凝视|打量|端详|留意/,
  read:/读|讀|阅|閱|翻|看[书書信纸紙账帳帖册冊]/,
  write:/写|寫|题|題|誊|抄|落笔|提笔|下笔|挥毫|记下/,
  rest:/歇|休息|卧|躺|小憩|闭目|养神|入睡|睡下/,
};
const uncertain=/听说|据说|听闻|传言|传话|传闻|转述|转告|托人|梦|想象|假如|假使|要是|倘|仿佛|好像|打算|回想|想起|忆起|回忆|原想|本想|若是/;

// A caption is normally a paraphrase. Even an exact substring may be a
// different person's action or a line of dialogue. Accept a narrow subset:
// an affirmative clause naming this actor and carrying this exact action.
export function shotHighlights(ep:Episode,paragraphId:string,places:CanonData['places'],speech?:Highlight){
  const hits=(ep.shots??[]).map(shot=>{
    const text=ep.narrative,words=shot.caption;
    const hit=literal(text,paragraphId,words);
    if(!hit||words.trim()!==words||Array.from(words).length<4||!movement[shot.action].test(words))return;
    const before=text.slice(0,hit.start).split(/[。！？；\n]/u).at(-1)!;
    const after=/[。！？；\n]$/u.test(words)?'':text.slice(hit.end).split(/[。！？；\n]/u,1)[0];
    const sentence=before+words+after;
    if(inQuotation(text.slice(0,hit.start))||uncertain.test(sentence)||
       /[“”「」『』"：:]/.test(sentence)||/[。！？；\n]/.test(words.slice(0,-1)))return;
    if(places.some(p=>p.id!==shot.place&&sentence.includes(p.name)))return;
    const clause=(before.split(/[，,]/u).at(-1)!+words+after.split(/[，,]/u,1)[0]).trim();
    const place=places.find(p=>p.id===shot.place);
    if(!place||/并未|没有|没|未|不|无意|莫|别|欲|想|将要|准备|命|叫|让|请|替|帮|劝|嘱|聞|闻|听|说|道[，：]/.test(clause))return;
    const line=clause.replace('在'+place.name,'');
    const subject=names[shot.agent].find(n=>line.startsWith(n));
    if(!subject||agentIds.some(id=>id!==shot.agent&&names[id].some(n=>line.includes(n))))return;
    // No implied switch of subject, e.g. 宝玉见袭人翻开旧书.
    const verb=line.search(movement[shot.action]);
    const leadIn=line.slice(subject.length,verb);
    if(verb<subject.length||!/^(?:正|便|忙|才|只|又|仍|轻轻|悄悄|仔细|俯身|低头|临窗|依窗|抬头|抬眼|铺纸|独自|静静|坐下|靠窗|顺手|挑灯|缓缓)*$/.test(leadIn))return;
    return hit;
  });
  return hits.map((hit,i)=>hit&&!(speech&&overlap(hit,speech))&&
    !hits.some((other,j)=>i!==j&&other&&overlap(hit,other))?hit:undefined);
}

// The server permits a quote with an earlier gesture in one sentence and
// a later message in another. That is sufficient for a ledger entry, not
// for putting a listener inside the earlier shot.
function onStage(quote:string,place:string,to:AgentId){
  const statement=quote.replace(/[。！？!?”」』]+$/u,'');
  const head=statement.split(/[，,：:“「『]/u,1)[0];
  return head.includes('在'+place)&&names[to].some(n=>head.includes(n))&&
    !/[。！？!?；;\n]/u.test(statement)&&!uncertain.test(statement);
}

/** Called only after recordedEpisode, approvedForReplay and
 * validSnapshotEnsemble. Old saves pass their original structural checks.
 * Only a handoff that would still pass today can add a listener. The receipt
 * corroborates a direct address, never supplies dialogue or a new actor. */
export function recordedListener(ep:Episode,world:WorldState,data:CanonData,
  speech:Highlight|undefined,other:(Highlight|undefined)[]):AgentId|undefined{
  const a=ep.ensembleActions?.[0];
  if(!speech||!a||a.state!=='active'||a.cue!=='talk'||a.to==='none'||!ep.shots||checkAction(a,ep.narrative,data.places))return;
  const to=a.to,agent=world.agents[to],place=data.places.find(p=>p.id===a.place);
  if(!agent?.alive||agent.id!==to||agent.location!==a.place||!place||
     !data.manifest.pathNodes.some(p=>p.id===a.place)||!onStage(a.quote,place.name,to))return;
  // The supporting beat is appended, never reordered. Do not repeat an
  // encounter, assume an unseen move, or interrupt the listener's action.
  let cursor=0;
  for(const [i,shot] of ep.shots.entries()){
    const h=other[i];
    if(!h||h.start<cursor||h.end>speech.start||!world.agents[shot.agent]?.alive)return;
    if(shot.agent===to&&(shot.place!==a.place||shot.action!=='observe'))return;
    cursor=h.end;
  }
  const current=agent.currentAction;
  if(current&&!(current.action==='observe'&&current.agent===to&&ep.shots.some(s=>s.agent===to&&s.caption===current.reason)))return;
  if(!world.events.some(e=>e.tick===world.tick&&e.kind==='story'&&e.contentType==='generated'&&e.text===ep.narrative))return;
  const receipts=agent.memories.filter(m=>m.tick===world.tick&&m.origin==='generated'&&m.type==='interaction');
  const receipt=receipts[0];
  if(receipts.length!==1||receipt.participants.length!==1||receipt.participants[0]!==to||
     receipt.sourceAgent||receipt.knowledgeId||receipt.sourceEventId||!directMessage(a,receipt.content,data.places))return;
  // Mirror ensembleIssues: even embedding the message in a second
  // consequence breaks the private handoff. Ignore unrelated chat.
  const message=receipt.content.trim().replace(/[。！？!?”」』]+$/u,'');
  if(agentIds.some(id=>id!==to&&world.agents[id]?.memories.some(m=>m.tick===world.tick&&
    m.origin==='generated'&&m.type==='interaction'&&m.content.includes(message))))return;
  return to;
}
