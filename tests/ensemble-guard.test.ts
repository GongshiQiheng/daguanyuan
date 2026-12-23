import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {validContinuationResult} from '../server/continuation.mjs';
import {checkAction,checkRecordedAction} from '../server/ensemble.mjs';
import type {CanonData} from '../src/data/types';
import {replayEpisode} from '../src/repertory/saved';
import {continuationPayload,prepareContinuation,runContinuation} from '../src/simulation/continuation';
import type {EnsembleAction} from '../src/simulation/continuationTypes';
import {createJournal,currentWorld,readJournal} from '../src/simulation/world';
import {courtyards} from './ensemble-fixture';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const data=Object.fromEntries([
 ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
 ['manifest',read('public/scene-manifest.json')],
]) as CanonData;
const start=(id='tanchun')=>prepareContinuation(createJournal(data),data,'',80,undefined,id);
const roundTrip=(j:ReturnType<typeof start>)=>readJournal(JSON.stringify(j),data);
const fact='旧账上少了一张回单。';
const speech='探春在潇湘馆告诉黛玉，'+fact;

// These are offline test stories. Vary exactly the passage offered as
// evidence, keeping a complete review and a matching personal consequence.
function story(quote:string,changes:Partial<EnsembleAction>={},after='',before=''){
 const base=courtyards();
 const action:EnsembleAction={...base.ensembleActions[0],quote,to:'daiyu',cue:'talk',place:'xiaoxiangguan',...changes};
 return {...base,narrative:base.narrative.replace(base.ensembleActions[0].quote,before+quote+after),
  ensembleActions:[action],consequences:action.to==='none'?[]:[{agent:action.to,fact}]};
}
type Story=ReturnType<typeof story>;
const run=(ep:Story,j=start(ep.ensembleActions[0].id))=>runContinuation(j,data,
 {name:'offline',narrative:async()=>structuredClone(ep)},async()=>{},new AbortController().signal,()=>{});
function accepted(ep:Story,j=start(ep.ensembleActions[0].id)){
 const payload=continuationPayload(j,data);
 return (['story-continue','story-review'] as const).map(op=>validContinuationResult(op,ep,payload));
}

describe('personal knowledge belongs only to a witnessed handoff',()=>{
 it.each([
  ['窗外又落雨了。黛玉一句也没听见。',''],
  ['雨下了半日。黛玉仍旧一无所知。',''],
  ['过了许久。黛玉却听不清她说的什么。',''],
  ['”那人便走了。','外面人道：“那是昨日的事。'],
  ['','紫鹃想起了昨日的情形。'],
 ])('does not install a receipt even with a complete review (%s %s)',async(after,before)=>{
  const ep=story(speech,{},after,before),j=start(),original=JSON.stringify(j);
  expect(accepted(ep,j)).toEqual([false,false]);
  await expect(run(ep,j)).rejects.toThrow();
  expect(JSON.stringify(j)).toBe(original);
 });

 it('rejects reported speech even when the excerpt begins outside the quotation',()=>{
  expect(accepted(story('紫鹃说道：“这还是昨日的事。'+speech+'”'))).toEqual([false,false]);
 });

 it('also rejects a retained consequence when the sender clears the delivery field',()=>{
  const ep=story(speech,{},'黛玉没有听见。');
  ep.ensembleActions[0].to='none';
  expect(accepted(ep)).toEqual([false,false]);
 });

 it.each([speech,'探春在潇湘馆对黛玉说：“'+fact+'”'])('accepts an affirmative statement, %s',async line=>{
  const ep=story(line,{},'黛玉听了，点点头。');
  expect(accepted(ep)).toEqual([true,true]);
  const j=roundTrip(await run(ep));
  expect(currentWorld(j).agents.daiyu.memories.filter(m=>m.content===fact)).toHaveLength(1);
  expect(replayEpisode(j,1,data)?.scene.characterIds).toEqual(['tanchun','daiyu']);
 });

 it('retains the old story and speaker when later words contradict its receipt',async()=>{
  const j=await run(story(speech)),w=currentWorld(j);
  const denied=story(speech,{},'雷声骤起。黛玉一句也没听见。').narrative;
  w.continuation!.episodes[0].narrative=denied;
  w.events.find(e=>e.kind==='story')!.text=denied;
  const old=roundTrip(j),before=JSON.stringify(old);
  const replay=replayEpisode(old,1,data)!;
  expect(replay.scene.characterIds).toEqual(['tanchun']);
  expect(Object.values(replay.paragraphs)).toEqual([denied]);
  expect(JSON.stringify(old)).toBe(before);
 });
});

describe('an actor is not a homonym, an object or the destination of a message',()=>{
 it.each([
  ['yuanyang','黛玉在潇湘馆把一幅鸳鸯图翻开细看。','read'],
  ['xiren','黛玉在潇湘馆拿起袭人的信，翻开细看。','read'],
  ['tanchun','探春提笔写信，托人送往潇湘馆。','write'],
  ['tanchun','探春并没有在潇湘馆写字。','write'],
  ['tanchun','探春在潇湘馆，叫丫鬟提笔写字。','write'],
  ['tanchun','探春在潇湘馆避雨，门房的婆子翻开书来。','read'],
  ['tanchun','探春到了潇湘馆，又到秋爽斋提笔写字。','write'],
 ] as const)('omits only the doubtful camera in an old save, %s %s',async(id,line,cue)=>{
  const ep=story(line,{id,cue,to:'none'}),a=ep.ensembleActions[0];
  expect(checkRecordedAction(a,ep.narrative,data.places)).toBeUndefined();
  expect(accepted(ep)).toEqual([false,false]);
  // Construct the legacy journal from an actual, valid snapshot. The
  // original lookup fields still match, but semantic checks are now stricter.
  const j=await run(story('探春在潇湘馆写字。',{cue:'write',to:'none'}));
  const w=currentWorld(j),c=w.continuation!,saved=c.episodes[0];
  c.ensemble!.focus=id;
  Object.assign(c.ensemble!.people[0],{id,quote:line});
  saved.narrative=ep.narrative;
  saved.ensembleActions=[a];
  w.events.find(e=>e.kind==='story')!.text=ep.narrative;
  expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
  saved.shots=[{agent:'wangxifeng',action:'read',place:'xiaoxiangguan',caption:'凤姐把那一页翻过来。'}];
  const old=roundTrip(j);
  const replay=replayEpisode(old,1,data)!;
  expect(replay.scene.characterIds).toEqual(['wangxifeng']);
  expect(Object.values(replay.paragraphs)).toEqual([ep.narrative]);
 });
});

describe('persistent changes require an explicit predicate about the right person',()=>{
 const died={state:'died',cue:'none',place:'none',to:'none',learned:'',intention:''} as const;
 it.each([
  ['探春并没有死，仍在秋爽斋读书。','',''],
  ['探春病逝。','传闻',''],
  ['探春病逝','','是假话。'],
  ['探春听人说老太太去世了。','',''],
  ['探春死了？','',''],
  ['探春病逝。','','众人愣了一愣。待问明白，探春还活着。'],
 ])('does not persist a death from %s',async(line,before,after)=>{
  const ep=story(line,died,after,before);
  expect(accepted(ep)).toEqual([false,false]);
  await expect(run(ep)).rejects.toThrow();
 });
 it('does not infer a departure or a return from a negation or a wish',async()=>{
  const left={...died,state:'left'} as const;
  expect(accepted(story('探春并未离府。',left))).toEqual([false,false]);
  const j=roundTrip(await run(story('探春随即告辞离府。',left)));
  for(const entry of ['探春尚未回来。','探春盼平儿回来。','探春想要回来。','探春终于回来了。']){
   const ep=story(speech,{entry},'黛玉听见了。',entry);
   expect(accepted(ep,j),entry).toEqual(Array(2).fill(entry==='探春终于回来了。'));
  }
 });
 it('requires an actual visit by a restricted guest',()=>{
  for(const [line,ok] of [['湘云未曾来访。',false],['湘云应邀来访。',true]] as const){
   const a=story('湘云在潇湘馆提笔写字。',{id:'xiangyun',entry:line,cue:'write',to:'none'},'',line);
   expect(!checkAction(a.ensembleActions[0],a.narrative,data.places)).toBe(ok);
  }
 });
});
