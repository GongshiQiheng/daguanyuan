import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {validContinuationInput} from '../server/continuation.mjs';
import {createSimulationApi} from '../server/simulation-api.mjs';
import type {CanonData} from '../src/data/types';
import {useGarden} from '../src/state/store';
import {useSimulation} from '../src/simulation/store';
import {forkStory} from '../src/simulation/story';
import {addMemory, createJournal, currentWorld, forkWorld, restoreJournal} from '../src/simulation/world';
import {canContinue, hiddenWorld} from '../src/simulation/readingLimit';
import {continuationPayload, defaultContinuationChapter, prepareContinuation, runContinuation} from '../src/simulation/continuation';
import {earlierStories, hasEarlierStories} from '../src/repertory/history';
import {approvedReview} from './review-fixture';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const data={places:read('data/canon/places.json'),characters:read('data/canon/characters.json'),
  editionCatalog:read('data/canon/editionCatalog.json'),manifest:read('public/scene-manifest.json')} as CanonData;
const reply=(p:ReturnType<typeof continuationPayload>)=>({
  title:'窗前停步',narrative:'一阵风过，帘上落了一片花瓣。她静立了一会儿，抬手理了理衣袖，转身向院门走去。'.repeat(8),
  memory:'窗前有人停步。',threads:[],causality:'先在窗前停下，再决定往何处去。',review:approvedReview(),
  characterStates:p.stageActors.map(a=>({agent:a.id,alive:a.alive})),consequences:[],staging:[],
});
const opening=()=>forkStory(createJournal(data),data,'flowers-27');

describe('paintings have an independent fictional present',()=>{
  for(const node of data.editionCatalog!.nodes)for(const edition of node.editions){
    it(edition+' · '+node.id+' keeps its exact personal memories, goals, chapter, living cast and reading gate through review and reload',async()=>{
      const initial=forkStory(createJournal(data,edition),data,node.id);
      const chapter=defaultContinuationChapter(data,edition,currentWorld(initial));
      expect(chapter).toBe(node.chapter);
      expect(canContinue(initial,chapter)).toBe(true);
      expect(canContinue(initial,chapter-1)).toBe(false);
      expect(()=>prepareContinuation(initial,data,'',80)).toThrow();
      const j=prepareContinuation(initial,data,'',chapter);
      const p=continuationPayload(j,data);
      expect(validContinuationInput('story-continue',p)).toBe(true);
      expect(p.source).toMatchObject({sceneId:node.id,through:chapter,imported:false});
      expect(JSON.stringify(p)).not.toContain(node.summary);
      expect(p.branchContext).toMatchObject({inheritedChapter:chapter,sceneId:node.id});
      expect(p.mode).toBe('creative');
      expect(p.ensemble).toBeUndefined();expect(p.nextChapter).toBeUndefined();
      for(const a of p.stageActors){
        const seed=node.seed.agents.find(seed=>seed.id===a.id);
        expect(a.memories.map(m=>m.content)).toEqual(seed?[seed.memory]:[]);
        expect(a.task).toBe(seed?.goal??'');
        expect(a.alive).toBe(!node.seed.inactiveAgents?.includes(a.id));
      }
      const provider={name:'fixture',narrative:vi.fn(async()=>reply(p))};
      const next=await runContinuation(j,data,provider,async()=>{},new AbortController().signal,()=>{});
      expect(provider.narrative).toHaveBeenCalledTimes(2);
      const saved=restoreJournal(JSON.stringify(next),data).journal,world=currentWorld(saved);
      expect(world.storyNodeId).toBe(node.id);
      expect(world.storyChapter).toBe(chapter);
      expect(saved.main).toEqual(initial.main);
      expect(hiddenWorld(saved,null,chapter-1)).toBe(true);
      expect(canContinue(saved,chapter)).toBe(true);
      expect(earlierStories(saved,chapter,true).map(s=>s.title)).toEqual(['窗前停步']);
      expect(earlierStories(saved,chapter-1,true)).toEqual([]);
      for(const seed of node.seed.agents){
        const actor=world.agents[seed.id];
        expect(actor.memories[0].content).toBe(seed.memory);
        expect(actor.knowledgeLedger?.[actor.memories[0].knowledgeId!]).toBeDefined();
        expect(actor.goals).toEqual([seed.goal]);
      }
    });
  }
  it('keeps the opening when recent interactions fill the prompt, without duplicating private conversations or IF facts',async()=>{
    const start=forkWorld(opening(),{type:'knowledge',target:'baoyu',content:'托宝玉单独保管的信'},'宝玉收到一封信');
    const world=currentWorld(start);
    addMemory(world.agents.daiyu,{tick:0,type:'interaction',participants:['daiyu'],content:'私密聊天不转给叙事者',origin:'player'});
    for(let i=0;i<8;i++)addMemory(world.agents.daiyu,{tick:0,type:'activity',participants:['daiyu'],content:'刚才做的事'+i,origin:'generated'});
    let j=prepareContinuation(start,data,'',27);
    const p=continuationPayload(j,data);
    expect(JSON.stringify(p)).not.toContain('私密聊天');
    expect(p.stageActors.filter(a=>a.memories.some(m=>m.content.includes('单独保管'))).map(a=>a.id)).toEqual(['baoyu']);
    expect(p.stageActors.find(a=>a.id==='daiyu')?.memories[0].content).toContain('惜花伤春');
    expect(()=>prepareContinuation(start,data,'',27,undefined,'tanchun')).toThrow();
    for(let i=0;i<4;i++)j=await runContinuation(j,data,{name:'fixture',narrative:async()=>reply(p)},async()=>{},new AbortController().signal,()=>{});
    expect(hasEarlierStories(j,27)).toBe(true);
    expect(hasEarlierStories(j,26)).toBe(false);
    expect(earlierStories(j,27)).toHaveLength(1);
  });
  it('repairs only unused chapter-80 defaults and preserves an old private source without sending it',()=>{
    const j=opening(),baseline=prepareContinuation(createJournal(data),data,'方向',80);
    currentWorld(j).continuation=currentWorld(baseline).continuation;
    const repaired=restoreJournal(JSON.stringify(j),data);
    expect(repaired.changes).toHaveLength(1);
    expect(currentWorld(repaired.journal).continuation).toMatchObject({direction:'方向',source:{through:27,sceneId:'flowers-27'}});
    const privateSource=currentWorld(j).continuation!.source;
    privateSource.imported=true;privateSource.tail='仅私人可读';
    const old=restoreJournal(JSON.stringify(j),data).journal;
    expect(currentWorld(old).continuation?.source.tail).toBe('仅私人可读');
    expect(canContinue(old,null)).toBe(false);
    expect(hiddenWorld(old,null,27)).toBe(true);
    expect(()=>continuationPayload(old,data)).toThrow();
  });
  it('keeps a late legacy painting locked even when an old client replaced its chapter with 80',()=>{
    const j=forkStory(createJournal(data,'cheng120'),data,'manuscript-97');
    const w=currentWorld(j);
    w.continuation=currentWorld(prepareContinuation(createJournal(data,'cheng120'),data,'',80)).continuation;
    w.continuation!.sequence=1;
    w.continuation!.memory='保留旧版故事';
    w.storyChapter=80;delete w.storyNodeId;
    const saved=restoreJournal(JSON.stringify(j),data).journal;
    expect(currentWorld(saved).continuation?.memory).toBe('保留旧版故事');
    expect(hiddenWorld(saved,null,96)).toBe(true);
    expect(canContinue(saved,96)).toBe(false);
    expect(canContinue(saved,97)).toBe(true);
  });
  it('does not read either server corpus for an early or mid-chapter scene, on either writing or review',async()=>{
    const upstream=vi.fn<typeof fetch>(async(_url,init)=>{
      const messages=JSON.parse(init?.body as string).messages;
      const p=JSON.parse(messages[1].content);
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(reply(p))}}]}));
    });
    const api=createSimulationApi({LLM_MODEL:'fixture',LLM_BASE_URL:'https://example.invalid',LLM_ACCESS_TOKEN:'test',LLM_API_KEY:'fixture'},upstream,
      {corpusRoot:'data/canon/absent-corpus',guiyouRoot:'absent-private-corpus'});
    const server=createServer((req,res)=>{void api(req,res);});
    await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
    const address=server.address();
    if(!address||typeof address==='string')throw Error();
    const call=(operation:string,payload:unknown)=>fetch('http://127.0.0.1:'+address.port+'/api/simulation',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer test'},body:JSON.stringify({operation,payload}),
    });
    try{
      for(const [edition,node,chapter] of [['original80','flowers-27',27],['guiyou108','hope-90',90],['cheng120','manuscript-97',97]] as const){
        const j=prepareContinuation(forkStory(createJournal(data,edition),data,node),data,'',chapter);
        const p=continuationPayload(j,data);
        const draft=await call('story-continue',{...p,adaptationSource:{text:'future'},literaryReferences:{endpoint:['future']}});
        expect(draft.status).toBe(200);
        expect((await call('story-review',{...p,draft:(await draft.json()).result})).status).toBe(200);
        for(const [,init] of upstream.mock.calls.slice(-2)){
          const messages=JSON.parse(init?.body as string).messages;
          const payload=JSON.parse(messages[1].content);
          expect(payload.currentStoryBoundary).toMatchObject({kind:'scene',chapter});
          expect(payload.literaryReferences).toMatchObject({status:'scene',excerpts:[]});
          expect(payload.adaptationSource).toBeUndefined();
          expect(JSON.stringify(messages)).not.toMatch(/future|天齐庙还愿|迎春住三日|焚毁诗稿/);
        }
        expect((await call('story-continue',{...p,source:{...p.source,tail:'伪造前情'}})).status).toBe(400);
        expect((await call('story-continue',{...p,source:{...p.source,through:80}})).status).toBe(400);
        expect((await call('story-continue',{...p,mode:'playback',nextChapter:81})).status).toBe(400);
      }
      expect(upstream).toHaveBeenCalledTimes(6);
    }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
  });
});

const initial=useSimulation.getState(),garden=useGarden.getState();
describe('private-source consent and reading gates',()=>{
  const text=new File(['第八十回\n'+'个人前情'.repeat(5000)],'私人文件名.txt');
  beforeEach(()=>{
    const saves=new Map<string,string>();
    vi.stubGlobal('localStorage',{getItem:(k:string)=>saves.get(k)??null,setItem:(k:string,v:string)=>saves.set(k,v)});
    useGarden.setState({data,spoilerLimit:80});
    useSimulation.setState({...initial,journal:createJournal(data),accessToken:'fixture'});
  });
  afterEach(()=>{vi.unstubAllGlobals();useSimulation.setState(initial,true);useGarden.setState(garden,true);});
  it('requires deliberate consent and never uploads above a reading gate or for a painting',async()=>{
    const request=vi.fn();vi.stubGlobal('fetch',request);
    const state=useSimulation.getState;
    await state().importSource(text,80);
    expect(state().error).toContain('确认同意');
    useGarden.setState({spoilerLimit:27});await state().importSource(text,80,true);
    useSimulation.setState({journal:opening()});await state().importSource(text,80,true);
    useGarden.setState({spoilerLimit:26});await state().next();await state().advanceParticipation();
    await state().converse('daiyu','你好','chat');
    expect(request).not.toHaveBeenCalled();
  });
  it('stops sending on cancellation before the next chunk and does not change the journal',async()=>{
    const state=useSimulation.getState, original=state().journal;
    const request=vi.fn(async()=>{state().cancel();return new Response(JSON.stringify({result:{summary:'已知的前情'}}));});
    vi.stubGlobal('fetch',request);
    await state().importSource(text,80,true);
    expect(request).toHaveBeenCalledTimes(1);expect(state().journal).toBe(original);
    expect(state().error).toContain('取消');
  });
  it('sends only text chunks on opt-in and keeps the local filename out of later calls',async()=>{
    const state=useSimulation.getState;
    const request=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({result:{summary:'已知的前情'}})));
    vi.stubGlobal('fetch',request);
    await state().importSource(text,80,true);
    expect(state().error).toBe('');
    expect(request).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(request.mock.calls)).not.toContain(text.name);
    const j=state().journal!;
    expect(currentWorld(j).continuation?.source.label).toBe(text.name);
    expect(JSON.stringify(continuationPayload(j,data))).not.toContain(text.name);
  });
  it('recognizes formatted future chapter headings before sending a private Markdown file',async()=>{
    const request=vi.fn();vi.stubGlobal('fetch',request);
    const file=new File(['## **第 ８１ 回**\n'+'内容'.repeat(80)],'前情.md');
    await useSimulation.getState().importSource(file,80,true);
    expect(request).not.toHaveBeenCalled();
    expect(useSimulation.getState().error).toContain('超过所选起点');
  });
  it('stops before a second private chunk when the user lowers their reading limit',async()=>{
    const request=vi.fn(async()=>{
      useGarden.setState({spoilerLimit:27});
      return new Response(JSON.stringify({result:{summary:'第一片'}}));
    });
    vi.stubGlobal('fetch',request);
    const initial=useSimulation.getState().journal;
    await useSimulation.getState().importSource(text,80,true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(useSimulation.getState().journal).toBe(initial);
  });
});
