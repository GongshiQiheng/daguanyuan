import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {describe,expect,it,vi} from 'vitest';
import {validContinuationInput,validContinuationResult} from '../server/continuation.mjs';
import {cardFor,checkAction,directMessage,eligible,validLedger} from '../server/ensemble.mjs';
import {createSimulationApi} from '../server/simulation-api.mjs';
import {continuationIssues} from '../server/story-format.mjs';
import type {CanonData} from '../src/data/types';
import {stagePlan} from '../src/repertory/director';
import {replayEpisode} from '../src/repertory/saved';
import {continuationPayload,prepareContinuation,runContinuation} from '../src/simulation/continuation';
import type {EnsembleAction} from '../src/simulation/continuationTypes';
import {agentIds,type Journal} from '../src/simulation/types';
import {addMemory,createJournal,currentWorld,forkWorld,readJournal,restoreTick,resumeArchive} from '../src/simulation/world';
import {courtyards} from './ensemble-fixture';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const data=Object.fromEntries([
 ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
 ['manifest',read('public/scene-manifest.json')],
]) as CanonData;
const start=(id='tanchun',j=createJournal(data))=>prepareContinuation(j,data,'',80,undefined,id);
const roundTrip=(j:Journal)=>readJournal(JSON.stringify(j),data);
const run=(j:Journal,episode=courtyards(),cancel?:AbortController)=>{
 const draft=structuredClone(episode);
 const provider={name:'offline',narrative:vi.fn(async(op:string)=>{
  if(op==='story-review')cancel?.abort();
  return structuredClone(op==='story-review'?episode:draft);
 })};
 return runContinuation(j,data,provider,async()=>{throw Error('No extra spatial agent expected')},(cancel??new AbortController()).signal,()=>{});
};

describe('chapter 80 personal continuity',()=>{
 it('opens only the 16 grounded candidates and excludes imports, historic starts and other editions',()=>{
  expect(eligible).toHaveLength(16);
  for(const card of eligible)expect(continuationPayload(start(card.id),data).ensemble?.focus).toBe(card.id);
  for(const id of ['siqi','qingwen','yingchun','yuanchun','constructor','daiyu']){
   expect(cardFor(id)).toBeUndefined();
   expect(()=>start(id)).toThrow();
  }
  for(const id of ['guiyou108','cheng120'] as const)expect(()=>start('tanchun',createJournal(data,id))).toThrow();
  const early=createJournal(data);
  currentWorld(early).storyChapter=27;
  expect(()=>start('pinger',early)).toThrow();
  const base=start(),p=continuationPayload(base,data);
  const source={...p.source,imported:true,sha256:'f'.repeat(64)};
  expect(validContinuationInput('story-continue',{...p,source})).toBe(false);
  const imported=prepareContinuation(base,data,'',80,source);
  expect(continuationPayload(imported,data).ensemble).toBeUndefined();
  expect(()=>start('pinger',imported)).toThrow();
  expect(validContinuationInput('story-continue',{...p,mode:'playback',edition:{id:'cheng120'},nextChapter:81})).toBe(false);
 });

 it('leaves the original request and response shape unchanged when unselected, including older journals',async()=>{
  const j=start('none'),p=continuationPayload(j,data);
  expect(p).not.toHaveProperty('ensemble');
  const {ensembleActions,...ordinary}=courtyards();
  expect(validContinuationResult('story-review',ordinary,p)).toBe(true);
  expect(validContinuationResult('story-review',{...ordinary,ensembleActions},p)).toBe(false);
  expect(roundTrip(j)).toEqual(j);
  const noAction=await run(start(),{...courtyards(),consequences:[],ensembleActions:[]});
  expect(currentWorld(noAction).continuation?.ensemble).toEqual({focus:'tanchun',people:[]});
  expect(replayEpisode(noAction,1,data)).toBeNull();
 });

 it('carries choices across episodes, delivers one private consequence and replays only the submitted quote',async()=>{
  const first=start(),old=JSON.stringify(first);
  const a=roundTrip(await run(first));
  expect(JSON.stringify(first)).toBe(old);
  const people=currentWorld(a).agents;
  expect(Object.keys(people)).toEqual([...agentIds]);
  for(const id of agentIds){
   const found=people[id].memories.filter(m=>m.content.includes('少了一张回单'));
   expect(found).toHaveLength(id==='wangxifeng'?1:0);
   for(const m of found)expect([m.type,m.participants,m.knowledgeId]).toEqual(['interaction',['wangxifeng'],undefined]);
  }
  const next=start('pinger',a),q=continuationPayload(next,data);
  expect(q.ensemble).toMatchObject({focus:'pinger',people:[{id:'tanchun',number:1,intention:'明早查一查收货的底簿。'}]});
  expect(q.history[0]).not.toHaveProperty('ensembleActions');
  expect(q.history[0]).not.toHaveProperty('review');
  expect(validContinuationInput('story-continue',q)).toBe(true);
  const second=roundTrip(await run(next,courtyards(true))),snapshot=JSON.stringify(second);
  expect(currentWorld(second).continuation?.ensemble?.people.map(r=>r.id)).toEqual(['tanchun','pinger']);
  for(const [i,id] of ['tanchun','pinger'].entries()){
   const replay=replayEpisode(second,i+1,data)!;
   const beat=replay.scene.beats[0];
   expect(replay.cast.map(c=>c.id)).toEqual([id]);
   expect(beat.highlight).toBeDefined();
   const h=beat.highlight!;
   expect(replay.paragraphs[h.paragraphId].slice(h.start,h.end)).toBe(beat.text);
   expect(stagePlan(replay.scene,beat,new Set([id]),true)?.set).toBe(i?'chamber':'hall');
  }
  expect(snapshot).toBe(JSON.stringify(second));
 });

 it('keeps a late selection and rolled back private conversations out of all other memories',()=>{
  const base=start(),w=currentWorld(base);
  addMemory(w.agents.daiyu,{tick:w.tick,type:'interaction',content:'给黛玉的悄悄话',participants:['daiyu'],origin:'player'});
  addMemory(w.agents.daiyu,{tick:w.tick,type:'knowledge',knowledgeId:'chosen',content:'正面告知的消息',participants:['daiyu'],origin:'player'});
  for(const j of [base,start('none',base)]){
   const p=continuationPayload(j,data);
   expect(JSON.stringify(p)).not.toContain('悄悄话');
   expect(p.stageActors.filter(a=>a.memories.some(m=>m.content==='正面告知的消息')).map(a=>a.id)).toEqual(['daiyu']);
  }
 });

 it('retains future snapshots on selection or cancellation, and isolates forks including archived ones',async()=>{
  const once=await run(start()),twice=await run(start('pinger',once),courtyards(true));
  const back=start('xiren',restoreTick(twice,1));
  expect(back.main.snapshots).toHaveLength(3);
  expect(replayEpisode(back,2,data)).toBeNull();
  expect(continuationPayload(back,data).ensemble?.people.map(p=>p.id)).toEqual(['tanchun']);
  const retry=start('tanchun',back),copy=JSON.stringify(retry);
  await expect(run(retry,courtyards(),new AbortController())).rejects.toMatchObject({name:'AbortError'});
  expect(JSON.stringify(retry)).toBe(copy);
  const bad=courtyards();bad.review.approved=false;
  await expect(run(retry,bad)).rejects.toThrow();
  expect(roundTrip(retry).main.snapshots).toHaveLength(3);
  const fork=forkWorld(once,{type:'knowledge',target:'baoyu',content:'新来一封信'},'另一个选择');
  const branch=roundTrip(await run(start('pinger',fork),courtyards(true)));
  expect(replayEpisode(branch,1,data)).toBeNull();
  expect(replayEpisode(branch,2,data)?.scene.characterIds).toEqual(['pinger']);
  expect(branch.main).toEqual(once.main);
  const other=forkWorld({...branch,active:'main'},{type:'knowledge',target:'daiyu',content:'原信未送出'},'另一封信');
  const recovered=roundTrip(resumeArchive(other,other.archives[0].id));
  expect(replayEpisode(recovered,2,data)?.scene.characterIds).toEqual(['pinger']);
  expect(recovered.main).toEqual(once.main);
 });

 it('keeps at most one action per episode, even after the three-episode text window',async()=>{
  let j=await run(start());
  for(let i=0;i<4;i++)j=await run(start('pinger',j),courtyards(true));
  const saved=currentWorld(roundTrip(j)).continuation!;
  expect(saved.episodes.map(ep=>ep.number)).toEqual([3,4,5]);
  expect(saved.ensemble!.people.map(r=>r.number)).toEqual([1,5]);
  expect(validLedger(saved.ensemble,5)).toBe(true);
  saved.ensemble!.people[1].number=1;
  expect(validLedger(saved.ensemble,5)).toBe(false);
 });

 it('excludes the deceased, requires a witnessed return and rejects tampered quotes and reviews',async()=>{
  const result=courtyards();
  Object.assign(result.ensembleActions[0],{state:'died',quote:'次年暮秋，探春病逝。',learned:'',intention:'',to:'none',place:'none',cue:'none'});
  result.narrative+='次年暮秋，探春病逝。';result.consequences=[];
  const j=roundTrip(await run(start(),result));
  expect(currentWorld(j).continuation?.ensemble?.focus).toBe('none');
  expect(()=>start('tanchun',j)).toThrow();
  expect(()=>start('tanchun',restoreTick(j,0))).not.toThrow();
  const leave=courtyards();
  Object.assign(leave.ensembleActions[0],{state:'left',to:'none',place:'none',cue:'none',quote:'探春随即告辞离府。'});
  leave.narrative+='探春随即告辞离府。';
  const away=await run(start(),leave);
  expect(validContinuationResult('story-review',courtyards(),continuationPayload(away,data))).toBe(false);
  const current=await run(start());
  for(const change of ['quote','review','place','time']){
   const copy=structuredClone(current),c=currentWorld(copy).continuation!,ep=c.episodes[0];
   if(change==='quote')ep.ensembleActions![0].quote='探春说，自己不曾读过。';
   if(change==='review')ep.review!.checks.pop();
   if(change==='place')ep.ensembleActions![0].place='yihongyuan';
   if(change==='time')c.ensemble!.people[0].number=3;
   expect(()=>roundTrip(copy)).toThrow();
   expect(replayEpisode(copy,1,data)).toBeNull();
  }
 });

 it('ties entry, cue, place and delivery to text instead of names alone',()=>{
  const first=courtyards(),base=first.ensembleActions[0];
  const valid=(a:EnsembleAction,r=first.narrative)=>!checkAction(a,r,data.places);
  expect(valid(base)).toBe(true);
  expect(valid({...base,cue:'read'})).toBe(false);
  expect(valid({...base,place:'yihongyuan'})).toBe(false);
  expect(valid({...base,quote:'探春入秋爽斋。'})).toBe(false);
  const quote='湘云应邀来到秋爽斋，提笔写一首诗。';
  const guest={...base,quote,id:'xiangyun',to:'none' as const};
  expect(valid(guest,quote)).toBe(false);
  expect(valid({...guest,entry:'湘云应邀来到秋爽斋'},quote)).toBe(true);
  expect(valid({...guest,entry:'湘云常住秋爽斋'},quote)).toBe(false);
  for(const line of ['湘云坐在秋爽斋写字。','湘云在秋爽斋写诗，往日住在这里。']){
   expect(valid({...guest,quote:line,entry:line},line)).toBe(false);
  }
  for(const [text,ok] of [
   ['香菱走到秋爽斋，写字。',false],['香菱病中在秋爽斋写字。',false],
   ['香菱病已大安，应邀来到秋爽斋写字。',true],
  ] as const)expect(valid({...guest,id:'xiangling',quote:text,entry:text},text)).toBe(ok);
  for(const line of ['探春在秋爽斋并没有写字。','探春站在秋爽斋，平儿提笔写了两行。','探春去了秋爽斋。凤姐提笔写字。','探春把笔搁在秋爽斋的桌上。']){
   expect(valid({...base,to:'none',quote:line},line)).toBe(false);
  }
  const p=continuationPayload(start(),data);
  expect(validContinuationResult('story-review',{...first,consequences:[...first.consequences,{agent:'daiyu',fact:'风闻旧账上少了一张回单。'}]},p)).toBe(false);
  expect(continuationIssues('story-review',{...first,narrative:first.narrative.replace(base.quote,'原句已删。')},p).join()).toContain('literal passage');
  expect(validContinuationResult('story-review',{...first,consequences:[]},p)).toBe(false);
  expect(validContinuationResult('story-review',{...first,ensembleActions:[base,base]},p)).toBe(false);
  expect(validContinuationResult('story-review',{...first,consequences:[{agent:'wangxifeng',fact:'谁也未曾说过的事'}]},p)).toBe(false);
 });

 it.each([
  ['探春在怡红院没见到宝玉。',false],
  ['探春坐着，袭人告诉宝玉，明日启程。',false],
  ['探春不告诉宝玉，明日启程。',false],
  ['探春告诉宝玉，明日启程的传言不实。',false],
  ['探春想对宝玉说，明日启程。',false],
  ['探春告诉宝玉，明日启程。',true],
  ['探春对宝玉说：“明日启程。”',true],
 ] as const)('checks the sender, recipient and full message in %s',(quote,answer)=>{
  expect(directMessage({id:'tanchun',quote,to:'baoyu'},'明日启程')).toBe(answer);
 });
});

it('keeps the production API, proof checks and rewrite guard in the loop with a local substitute',async()=>{
 const settings={LLM_BASE_URL:'https://fixture.invalid',LLM_MODEL:'fixture',LLM_API_KEY:'test',LLM_ACCESS_TOKEN:'offline'};
 const payload=continuationPayload(start(),data),draft=courtyards(),long={...draft,narrative:draft.narrative+'。'.repeat(3000)};
 const calls:string[]=[];
 const mock=async(_url:unknown,options?:RequestInit)=>{
  calls.push(String(options?.body));
  const content=calls.length===1?long:calls.length===2?{narrative:'压缩稿丢失了原句。'.repeat(32)}:draft;
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(content)}}]});
 };
 const api=createSimulationApi(settings,mock as typeof fetch,{corpusRoot:'data/canon/corpus'});
 const server=createServer((req,res)=>void api(req,res));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const port=(server.address() as {port:number}).port;
  const response=await fetch('http://127.0.0.1:'+port+'/api/simulation',{method:'POST',headers:{Authorization:'Bearer offline','Content-Type':'application/json'},body:JSON.stringify({operation:'story-review',payload:{...payload,draft}})});
  const body=await response.json();
  expect(response.status,JSON.stringify(body.error)).toBe(200);
  expect(body.result.narrative).toBe(draft.narrative);
  expect(calls).toHaveLength(3);
  expect(calls[0]).toContain('本段关注贾探春');
  expect(calls[1]).toContain('探春只告诉凤姐');
  expect(calls[2]).toContain('$.ensembleActions');
  expect(calls[2]).toContain('重新实际复核');
 }finally{server.close();}
});
