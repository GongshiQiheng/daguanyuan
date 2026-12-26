import {validEnsembleInput} from '../../server/ensemble.mjs';
import {atChapter80,focusPerson,rememberEnsemble} from './ensemble';
import {throwIfAborted} from '../loading/abort';
import {z} from 'zod';
import type {CanonData} from '../data/types';
import {editionFor, type EditionId, type StoryNode} from '../data/editions';
import {sceneSource, validContinuationResult} from '../../server/continuation.mjs';
import {continuationResultSchema, type NarrativeProvider, type StorySource} from './continuationTypes';
import {agentIds, type Agent, type AgentId, type Journal, type Memory, type SceneExecutor, type WorldState} from './types';
import {addMemory, appendSnapshot, branchOrigin, clockLabel, clone, currentBranch, currentWorld, createWorld} from './world';
import {threadContinuation} from './threadEncore';
import {perceive} from './perception';
import {validateAction} from './rules';

function currentScene(data:CanonData,id:EditionId,world:WorldState) {
 if(!world.storyNodeId)return;
 const node=data.editionCatalog?.nodes.find(n=>n.id===world.storyNodeId&&n.editions.includes(id)&&n.chapter===world.storyChapter);
 if(!node||world.branchId!=='if'||(world.editionId??'original80')!==id)throw Error('画卷时点与当前世界不符。');
 return node;
}
export function defaultContinuationChapter(data:CanonData,id:EditionId,world:WorldState){
 return currentScene(data,id,world)?.chapter??80;
}
export const isBookPlayback=(journal:Journal)=>journal.active==='main'&&(journal.editionId??'original80')!=='original80';
export const playbackComplete=(journal:Journal)=>isBookPlayback(journal)&&(currentWorld(journal).continuation?.playbackChapter??80)>=editionFor(journal.editionId!).chapters;
export function reviewedSource(data:CanonData,id:EditionId,through:number):StorySource {
 if(through!==80)throw Error('主故事从第80回结束开始。');
 const edition=editionFor(id,data.editionCatalog);
 const nodes=(data.editionCatalog?.nodes??[]).filter(n=>n.editions.includes(id)&&n.chapter<=through).sort((a,b)=>a.chapter-b.chapter);
 const detail=(n:typeof nodes[number])=>`第${n.chapter}回 ${n.title}：${n.summary}\n`+n.sourceRefs.map(ref=>data.editionCatalog?.sources.find(s=>s.id===ref)).filter(Boolean).map(s=>`审核摘录（${s!.locator}）：${s!.excerpt}`).join('\n');
 return {label:`${edition.shortTitle} · 第80回结束`,through,summary:[edition.coverage,...nodes.map(detail),'统一从第80回结束开始。服务器须提供该版本第80回结尾正文，以上早期节选不是终点。'].join('\n').slice(0,16000),tail:'第80回结尾由服务器核验正文提供，不能把早期节选当当前场景。',characters:0,sha256:'reviewed-canon',imported:false};
}
export function prepareContinuation(journal:Journal,data:CanonData,direction:string,through:number,source?:StorySource,focus?:string):Journal {
 const result=clone(journal),world=currentWorld(result),edition=result.editionId??'original80';
 const scene=currentScene(data,edition,world);
 if(through!==(scene?.chapter??80))throw Error(scene?`本幕从第${scene.chapter}回画卷当下继续。`:'三个版本的主故事统一从第80回结束开始。');
 if(scene&&(source||world.continuation?.source.imported)||source&&(source.through!==through||source.sceneId||isBookPlayback(journal)))throw Error('不能以其他前情替换画卷或续本的时点。');
 if(world.continuation?.sequence && (source||through!==world.continuation.source.through))throw new Error('故事已开始。请先在时间快照回到续演前，再更换原文或起点。');
 const initial=scene?sceneSource(scene):source??world.continuation?.source??reviewedSource(data,edition,through);
 if(!world.continuation){world.continuation={source:initial,sequence:0,direction:'',memory:'',threads:[],episodes:[]};}
 else if(!world.continuation.sequence)world.continuation.source=initial;
 if(source?.imported)delete world.continuation.ensemble;
 if(focus!==undefined&&!atChapter80(world))throw Error('本场尚未到第80回末，不能预用后续人物近况。');
 if(focus!==undefined)focusPerson(world.continuation,edition,focus);
 world.continuation.direction=direction.trim().slice(0,800);
 // Changing who to follow or editing a direction is reversible. Only a
 // successfully reviewed continuation replaces later snapshots on this path.
 return result;
}
/** The entire text is sent in bounded chunks after explicit consent. The
 * digest and tail are private simulation data, never published as canon. */
export async function readStorySource(text:string,label:string,through:number,edition:EditionId,provider:NarrativeProvider,signal:AbortSignal,progress:(done:number,total:number)=>void):Promise<StorySource>{
 if(text.trim().length<100||text.length>1500000)throw new Error('请选择100字至150万字的纯文本原文。');
 if(through<1||through>editionFor(edition).chapters)throw new Error('原文终点超出所选版本。');
 const digits:Record<string,number>={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
 for(const match of text.normalize('NFKC').matchAll(/(?:^|[\r\n])[ \t#*_《【(]*第[ \t]*([0-9零〇一二两三四五六七八九十百]+)[ \t]*回/g)){
  let chapter=0,number=0;const token=match[1];
  if(/^\d+$/.test(token))chapter=Number(token);else{for(const char of token){if(char==='十'||char==='百'){chapter+=(number||1)*(char==='十'?10:100);number=0;}else number=digits[char]??0;}chapter+=number;}
  if(chapter>through)throw new Error('原文包含第'+chapter+'回，超过所选起点。请只导入截至第'+through+'回的内容。');
 }
 const chunks:string[]=[];let offset=0;
 while(offset<text.length){let end=Math.min(offset+16000,text.length);if(end<text.length){const line=text.lastIndexOf('\n',end);if(line>offset+12000)end=line;}chunks.push(text.slice(offset,end));offset=end;}
 let summary='';progress(0,chunks.length);
 for(let i=0;i<chunks.length;i++){throwIfAborted(signal);const result=await provider.narrative('story-read',{edition:{id:edition},part:i+1,text:chunks[i],previous:summary},signal);throwIfAborted(signal);summary=z.object({summary:z.string().min(1).max(10000)}).strict().parse(result).summary;progress(i+1,chunks.length);}
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return {label:label.slice(0,160),through,summary,tail:text.slice(-6000),characters:text.length,sha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''),imported:true};
}
function actorMemories(a:Agent,scene:StoryNode|undefined,sequence:number) {
 const seed=scene?.seed.agents.find(person=>person.id===a.id);
 const opening=seed&&a.memories.find(m=>m.origin==='initial'&&m.type==='knowledge'&&m.content===seed.memory);
 // Private player chats stay in this person's conversation. Only a delivered
 // message or this person's own lived experience can inform the narrator.
 const recent=a.memories.filter(m=>m.origin!=='initial'&&!(m.origin==='player'&&m.type==='interaction')&&
    (scene||sequence>0||m.origin==='intervention'||m.origin==='player'));
 return opening?[opening,...recent.slice(-5)]:recent.slice(-6);
}
function keepOpeningMemory(m:Memory,scene:StoryNode|undefined) {
 return scene ? m.origin!=='initial'||m.type==='knowledge' : m.origin==='intervention'||m.origin==='player';
}
export function continuationPayload(journal:Journal,data:CanonData){
 const world=currentWorld(journal),c=world.continuation;if(!c)throw new Error('请先选择续演起点。');
 const id=journal.editionId??'original80',scene=currentScene(data,id,world);
 const playback=isBookPlayback(journal),branch=currentBranch(journal),origin=branchOrigin(branch);
 if(c.source.sceneId!==scene?.id||c.source.through!==(scene?.chapter??80)||scene&&(journal.active!=='if'||c.source.imported||c.playbackChapter||c.ensemble||c.episodes.some(e=>e.sourceChapter)))throw Error('前情与当前画卷不符。请从对应画卷重新入局，原进度会保留。');
 const inactive=scene?.seed.inactiveAgents??[],table=scene?threadContinuation(world):undefined;
 const edition=editionFor(id,data.editionCatalog);
 return {edition:scene?{id,title:edition.title}:edition,source:scene?sceneSource(scene):c.source.imported?{...c.source,label:'自选私人前情'}:c.source,mode:playback?'playback' as const:'creative' as const,...(playback?{nextChapter:(c.playbackChapter??80)+1}:{}),direction:playback?'':c.direction,memory:c.memory,threads:c.threads,history:c.episodes.map(({number,title,narrative,causality,sourceChapter})=>({number,title,narrative,causality,...(sourceChapter?{sourceChapter}:{})})),
 ...(c.ensemble?{ensemble:clone(c.ensemble)}:{}),branchCondition:scene&&!branch.intervention?`从第${scene.chapter}回画卷当下另作选择`:branch.prompt,
 branchContext:branch.intervention||scene?{forkTick:branch.forkTick,inheritedSequence:origin.sequence,inheritedChapter:scene?.chapter??origin.chapter,intervention:branch.intervention,...(scene?{sceneId:scene.id,stageTime:clockLabel(world.minutes)}:{})}:null,
 householdState:world.world,
 stageActors:agentIds.map(id=>{
   const a=world.agents[id],goal=scene&&!c.sequence?scene.seed.agents.find(seed=>seed.id===id)?.goal:'';
   const promise=!c.sequence&&table?.goals[id];
   return {id,name:a.name,alive:!inactive.includes(id)&&a.alive,personality:a.personality,mood:a.mood,
     memories:[...actorMemories(a,scene,c.sequence),...(table?.memories(id)??[])],
     task:scene||c.sequence?promise||a.story?.task||goal||'':'',
     directives:world.directives.filter(d=>d.agent===id)};
 }),
 places:data.places.filter(p=>data.manifest.pathNodes.some(n=>n.id===p.id)).map(p=>({id:p.id,name:p.name}))};
}
export async function runContinuation(journal:Journal,data:CanonData,provider:NarrativeProvider&{name:string},execute:SceneExecutor,signal:AbortSignal,progress:(world:WorldState,phase:'deciding'|'reviewing'|'executing',actor:AgentId)=>void):Promise<Journal>{
 if(playbackComplete(journal))throw new Error('本版本后续回目已演绎完毕。可在时间快照重看，或创建IF世界。');
 const payload=continuationPayload(journal,data),world=clone(currentWorld(journal)),c=world.continuation!;
 if(!validEnsembleInput(payload))throw Error('当前资料不支持这组群像，请检查版本和前情。');
 progress(clone(world),'deciding','baoyu');
 const draft=await provider.narrative('story-continue',payload,signal);throwIfAborted(signal);
 if(!validContinuationResult('story-continue',draft,payload))throw new Error('模型剧情格式不完整，本段未保存，请重试。');
 progress(clone(world),'reviewing','baoyu');
 const raw=await provider.narrative('story-review',{...payload,draft},signal);throwIfAborted(signal);
 if(!validContinuationResult('story-review',raw,payload))throw new Error('情节复核未返回完整核对记录，本段未保存，请重试。');
 if(!(raw as {review:{approved:boolean}}).review.approved)throw new Error('情节复核仍有未解决的矛盾，本段未保存。请调整方向或重试。');
 const result=continuationResultSchema.parse(raw);world.tick++;world.events=[];
 const draftSource=continuationResultSchema.parse(draft).sourceChapter;
 if(payload.mode==='playback'&&(!draftSource||result.sourceChapter?.sha256!==draftSource.sha256))throw new Error('创作与复核的原文来源不一致，本回未保存。');
 for(const state of result.characterStates)world.agents[state.agent].alive=state.alive;
 if(!c.sequence){
  const scene=currentScene(data,journal.editionId??'original80',world);
  const fresh=scene?null:createWorld(data,world.editionId);
  for(const id of agentIds){
   const a=world.agents[id];
   a.memories=a.memories.filter(m=>keepOpeningMemory(m,scene));
   a.plan=null;a.currentAction=null;
   if(fresh){a.story=undefined;a.goals=fresh.agents[id].goals;}
   else if(a.story)a.story.steps=[];
   for(const key of Object.keys(a.knowledgeLedger??{}))if(!a.memories.some(m=>m.knowledgeId===key))delete a.knowledgeLedger![key];
  }
  world.storyChapter=c.source.through;
 }
 const actions:import('./types').SemanticAction[]=[];
 const log:(kind:import('./types').SimulationEvent['kind'],text:string,agent?:AgentId,details?:Partial<import('./types').SimulationEvent>)=>import('./types').SimulationEvent=(kind,text,agent,details={})=>{const e:import('./types').SimulationEvent={id:`${world.worldId}:${world.tick}:${world.events.length}`,tick:world.tick,time:clockLabel(world.minutes),kind,text,agent,contentType:'generated',...details};world.events.push(e);return e;};
 // Stage only supported scenes; narration is generated independently of animation assets.
 for(const beat of result.staging){const a=world.agents[beat.agent];if(!a.alive)continue;
  for(const action of [...(a.location!==beat.place?[{agent:beat.agent,action:'move' as const,target:beat.place,reason:beat.caption}]:[]),{agent:beat.agent,action:beat.action,reason:beat.caption}]){
   throwIfAborted(signal);const p=perceive(world,beat.agent,data);p.self.plan=null;const {command}=validateAction(action,beat.agent,world,p,data);world.agents[beat.agent].currentAction=command.action;progress(clone(world),'executing',beat.agent);await execute(command,signal);throwIfAborted(signal);if(command.destination){a.location=command.destination;a.spot=command.destinationSpot??'gate';a.position=[...command.path.at(-1)!];}actions.push(command.action);
  }
 }
 for(const item of result.consequences)addMemory(world.agents[item.agent],{tick:world.tick,type:'interaction',content:item.fact,participants:[item.agent],origin:'generated',importance:90});
 c.sequence++;c.memory=result.memory;c.threads=result.threads;
 rememberEnsemble(world,result.ensembleActions?.[0]);
 if(result.sourceChapter){c.playbackChapter=result.sourceChapter.chapter;world.storyChapter=result.sourceChapter.chapter;}
 c.episodes=[...c.episodes,{number:c.sequence,title:result.title,narrative:result.narrative,causality:result.causality,...(result.ensembleActions?.length?{ensembleActions:result.ensembleActions}:{}),shots:result.staging.filter(shot=>world.agents[shot.agent].alive),review:result.review,...(result.sourceChapter?{sourceChapter:result.sourceChapter}:{})}].slice(-3);
 log('story',result.narrative);world.minutes+=120;
 return appendSnapshot(clone(journal), {worldState:world,actions,summary:result.narrative,provider:provider.name,label:`${result.sourceChapter?`第${result.sourceChapter.chapter}回演绎`:`续演${c.sequence}`} · ${result.title}`.slice(0,100)});
}

/** A shot is eligible only while its living actor is actually in that modeled place. */
export function supportedStoryFocus(world:WorldState):AgentId|undefined {
 return world.continuation?.episodes.at(-1)?.shots?.find(shot=>world.agents[shot.agent].alive&&world.agents[shot.agent].location===shot.place)?.agent;
}
