import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import {editionIds,type EditionId} from '../src/data/editions';
import {carryThread} from '../src/fate/echoWorld';
import {emptyProgress,options,type Progress,type Way} from '../src/fate/save';
import {continuationPayload,prepareContinuation} from '../src/simulation/continuation';
import {validContinuationInput} from '../server/continuation.mjs';
import {useStoryHost} from '../src/simulation/entry';
import {prepare} from '../src/progress/prepare';
import {processBackup} from '../src/progress/backup';
import {STORAGE_KEY,readLocalJournal} from '../src/simulation/journalStorage';
import {prepareSaveCodec} from '../src/simulation/journalEncoding';
import {chooseEncounter,conversationContext,encounterFor,forkMoment,recordConversation} from '../src/simulation/participation';
import {perceive} from '../src/simulation/perception';
import {hiddenWorld} from '../src/simulation/readingLimit';
import {forkStory} from '../src/simulation/story';
import {isThreadEncounter,isThreadWorld,threadHistory,threadQuestions,threadReply,threadTurn} from '../src/simulation/threadEncore';
import type {AgentId,Journal} from '../src/simulation/types';
import {createJournal,currentBranch,currentWorld,forkWorld,readJournal,restoreJournal,restoreTick,resumeArchive} from '../src/simulation/world';
import {useGarden} from '../src/state/store';
import {useSimulation} from '../src/simulation/store';
import {useDreams} from '../src/dreams/store';
import script from '../data/canon/thread-encore.json';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const data=Object.fromEntries([
  ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
  ['manifest',read('public/scene-manifest.json')],
]) as unknown as CanonData;
const original:Way=['shut','pretend','silent','draft'];
const finished=(way:Way=original):Progress=>({...emptyProgress(),step:'ending',seen:true,picks:way,endings:[way]});
const start=(way:Way=original,edition:EditionId='original80')=>carryThread(createJournal(data,edition),data,finished(way));
const turn=(journal:Journal,choice:string)=>{
  const world=currentWorld(journal),actor=threadTurn(world)!;
  const encounter=encounterFor(world,actor,data)!;
  return chooseEncounter(journal,data,actor,encounter.id,choice);
};
const ask=(journal:Journal,id:AgentId,question:number)=>
  threadReply(conversationContext(currentWorld(journal),id,threadQuestions[question],'chat',data));
const events=(j:Journal)=>threadHistory(currentWorld(j));
const play=(j:Journal,...choices:string[])=>choices.reduce(turn,j);

describe('散社以后 · a witnessed, local IF encounter',()=>{
  it('remembers that Daiyu already told Baoyu about the apology on the slope',()=>{
    const j=start(['ask','pretend','silent','draft']);
    const w=currentWorld(j);
    expect(w.agents.baoyu.memories.some(m=>m.content.includes('认了气话'))).toBe(true);
    expect(encounterFor(w,'daiyu',data)?.text).toContain('在花坡上');
    expect(events(play(j,'door','answer'))[1].outcome).toContain('你同我说起的时候');
  });
  it('carries only witnessed lines and promises into a requested continuation',()=>{
    const original=start(['ask','pretend','message','borrow']);
    const open=play(original,'door','answer','speak','together');
    const ctx=conversationContext(currentWorld(open),'daiyu','此语只说与你听','chat',data);
    const withChat=recordConversation(open,ctx,{reply:'枕下有信，记得藏好。',evidenceIds:[]},'本地');
    const payload=(j:Journal)=>continuationPayload(prepareContinuation(j,data,'',37),data);
    const lines=(p:ReturnType<typeof payload>,who:AgentId)=>p.stageActors.find(actor=>actor.id===who)!
      .memories.filter(m=>m.origin==='player'&&m.type==='interaction');
    const p=payload(withChat);
    expect(validContinuationInput('story-continue',p)).toBe(true);
    expect(JSON.stringify(p)).not.toMatch(/只说与你听|枕下有信/);
    expect(lines(p,'wangxifeng')).toEqual([]);
    expect(lines(payload(original),'baoyu')).toEqual([]);
    for(const who of ['baoyu','baochai','daiyu'] as const){
      const heard=lines(p,who);
      expect(heard.map(m=>m.sourceAgent)).toEqual(['daiyu','baoyu','baochai','daiyu']);
      expect(heard[0].content).toContain(script.door.ask.say);
      expect(heard[2].content).toContain(script.window.pretend.say);
      expect(heard[3].content).toContain(script.endings.name.together.say);
      expect(heard.every(m=>m.evidenceIds===undefined)).toBe(true);
    }
    expect(p.stageActors.find(a=>a.id==='baochai')!.task).toContain('澄清');
    expect(p.stageActors.find(a=>a.id==='daiyu')!.task).toBe(script.endings.name.together.next);
    const other=payload(play(original,'quiet','wait','keep','apart'));
    expect(lines(other,'baoyu')).not.toEqual(lines(p,'baoyu'));
    expect(other.stageActors.find(a=>a.id==='baochai')!.task).not.toContain('澄清');
    const w=currentWorld(withChat);
    w.tick=1;
    expect(lines(payload(withChat),'daiyu')).toHaveLength(4);
    w.agents.baoyu.memories.find(m=>m.sourceEventId?.includes(':thread:2:'))!.content+='异文不可传播';
    expect(lines(payload(withChat),'daiyu')).toEqual([]);
    expect(JSON.stringify(payload(withChat))).not.toContain('异文不可传播');
  });
  it('keeps all 81 authorings playable, with a spoken and a silent path and no rewriting of their sources',()=>{
    expect(script.kind).toBe('fiction');
    expect(script.reviewStatus).toBe('staging_checked');
    expect(read(script.source).title).toBe('一声叩门');
    const endings=new Set<string>();
    let count=0;
    for(const door of options.gate)for(const wind of options.window)for(const linen of options.linen)for(const verse of options.gathering){
      const journal=start([door,wind,linen,verse]);
      const initial=JSON.stringify(journal);
      for(const choice of ['door','linen','quiet']){
        const intro=turn(journal,choice);
        expect(threadTurn(currentWorld(intro))).toBe('baoyu');
        if(choice!=='quiet')expect(events(intro)[0].outcome).toContain(choice==='door'?script.door[door].say:script.linen[linen].say);
        for(const reply of ['answer','wait']){
          const answer=turn(intro,reply);
          if(reply==='answer')expect(events(answer)[1].outcome).toContain(choice==='quiet'?script.second.quiet[verse]:
            choice==='door'?script.door[door].answer:script.linen[linen].answer);
          for(const window of ['speak','keep']){
            const debate=turn(answer,window);
            for(const closing of ['together','apart']){
              const path=turn(debate,closing);
              const w=currentWorld(path);
              expect(threadTurn(w)).toBeNull();
              expect(events(path)).toHaveLength(4);
              expect(w.events[0].reason).toBeTruthy();
              expect(w.minutes).toBe(16*60);
              expect(w.tick).toBe(0);
              expect(w.agents.wangxifeng.memories).toHaveLength(0);
              expect(currentBranch(path).snapshots).toHaveLength(5);
              const title=events(path)[3].outcome.split('》')[0];
              if(!endings.has(title)){
                const replies=['daiyu','baoyu','baochai'].map(id=>ask(path,id as AgentId,3)!);
                expect(new Set(replies.map(r=>r.reply)).size).toBe(3);
                expect(replies.every(r=>r.evidenceIds[0].includes(':thread:3:'))).toBe(true);
                endings.add(title);
              }
              count++;
            }
          }
        }
      }
      expect(JSON.stringify(journal)).toBe(initial);
    }
    expect(count).toBe(1944);
    expect(endings.size).toBe(8);
  });

  it('records what was said, without lending a name, motive, letter or unseen event to a listener',()=>{
    const j=start(['shut','pretend','ask','draft']);
    expect(ask(j,'daiyu',0)?.reply).toContain('我以为宝玉恼了我');
    expect(ask(j,'daiyu',1)?.reply).toContain('亲手拣');
    expect(ask(j,'baoyu',1)?.reply).not.toContain('亲手拣');
    expect(ask(j,'baoyu',0)?.reply).toContain('确实没见她来');
    expect(ask(j,'baoyu',0)?.reply).not.toContain('我以为宝玉恼了我');
    expect(ask(j,'baochai',2)?.reply).toContain('颦儿');
    expect(ask(j,'daiyu',2)?.evidenceIds).toEqual([]);
    expect(ask(j,'wangxifeng',2)).toBeUndefined();
    const a=turn(j,'door');
    expect(ask(a,'baoyu',0)?.reply).toContain('替你发话');
    expect(ask(a,'baoyu',0)?.reply).not.toContain('我以为宝玉恼了我');
    expect(ask(a,'baoyu',1)?.reply).not.toContain('亲手拣');
    const direct=turn(a,'answer'),silent=turn(a,'wait');
    expect(ask(direct,'daiyu',0)?.reply).toContain('自己去开');
    expect(ask(silent,'daiyu',0)?.reply).not.toContain('自己去开');
    expect(currentWorld(direct).agents.daiyu.relationships.baoyu.trust).toBeGreaterThan(currentWorld(silent).agents.daiyu.relationships.baoyu.trust);
    const admit=turn(direct,'speak'),hidden=turn(direct,'keep');
    for(const id of ['daiyu','baoyu'] as const){
      expect(ask(admit,id,2)?.reply).toContain('借你的名');
      expect(ask(hidden,id,2)?.evidenceIds).toEqual([]);
      expect(JSON.stringify(currentWorld(hidden).agents[id].memories)).not.toMatch(/滴翠亭|小红/);
    }
    expect(currentWorld(admit).agents.baochai.goals[0]).toContain('澄清');
    expect(currentWorld(hidden).agents.baochai.goals).not.toContain('找小红当面澄清滴翠亭的误会');
    expect(perceive(currentWorld(admit),'daiyu',data).dialogueOptions.some(o=>o.content.includes('滴翠亭'))).toBe(false);
    const together=turn(admit,'together'),apart=turn(admit,'apart');
    expect(currentWorld(together).agents.daiyu.goals[0]).toContain('陪宝钗');
    expect(currentWorld(apart).agents.daiyu.goals[0]).toContain('准信');
    expect(currentWorld(together).agents.baochai.relationships.daiyu.trust).toBeGreaterThan(currentWorld(apart).agents.baochai.relationships.daiyu.trust);
    expect(ask(together,'baochai',3)?.reply).toContain('明儿同去');
    expect(ask(apart,'baochai',3)?.reply).toContain('捎个信');
    expect(currentWorld(together).agents.wangxifeng).toEqual(currentWorld(j).agents.wangxifeng);
    for(const {worldState:w} of currentBranch(together).snapshots.slice(1)){
      const event=w.events[0];
      expect(event.text).toContain('另演');
      expect(event.reason!.length).toBeLessThanOrEqual(240);
      expect(event.evidenceIds!.every(id=>w.agents[event.agent!].memories.some(m=>m.id===id))).toBe(true);
      for(const actor of Object.values(w.agents)){
        const entry=actor.memories.find(m=>m.sourceEventId===event.id);
        if(actor.id==='wangxifeng')expect(entry).toBeUndefined();
        else{
          expect(entry?.knowledgeId).toBeUndefined();
          if(actor.id!==event.agent)expect(entry?.evidenceIds).toBeUndefined();
          expect(entry?.content).not.toMatch(/信任|玩家经历/);
        }
      }
    }
  });

  it('rewards letting silence stand without disclosing the hidden reasons and keeps private questions private',()=>{
    const j=start(),context=conversationContext(currentWorld(j),'baochai',threadQuestions[2],'chat',data);
    const personal=recordConversation(j,context,threadReply(context),'本地另演');
    expect(ask(personal,'daiyu',2)?.evidenceIds).toEqual([]);
    expect(ask(personal,'baoyu',2)?.evidenceIds).toEqual([]);
    const quiet=play(personal,'quiet','wait','keep','apart');
    expect(events(quiet).map(e=>e.outcome).join('')).not.toMatch(/颦儿|小红|帕子|门外|桥响/);
    expect(ask(quiet,'baoyu',0)).toEqual(ask(j,'baoyu',0));
    expect(ask(quiet,'baochai',1)?.evidenceIds).toEqual([]);
    expect(events(quiet).at(-1)?.outcome).toContain('纸外留白');
    expect(currentWorld(quiet).agents.daiyu.relationships.baoyu.trust).toBeGreaterThan(currentWorld(j).agents.daiyu.relationships.baoyu.trust);
  });

  it('does not attach to a normal story, forged knowledge, moved participants or the wrong branch',()=>{
    const j=start(),first=encounterFor(currentWorld(j),'daiyu',data)!;
    const plain=forkStory(createJournal(data),data,'poetry-37');
    const spoof=forkWorld(plain,{type:'knowledge',target:'daiyu',content:currentWorld(j).agents.daiyu.memories[0].content},'留言');
    for(const other of [createJournal(data),plain,spoof]){
      expect(isThreadWorld(currentWorld(other))).toBe(false);
      expect(isThreadEncounter(encounterFor(currentWorld(other),'daiyu',data)!.id)).toBe(false);
      expect(()=>chooseEncounter(other,data,'daiyu',first.id,'door')).toThrow();
    }
    const lost=structuredClone(j);
    currentWorld(lost).agents.baochai.location='hengwuyuan';
    expect(isThreadWorld(currentWorld(lost))).toBe(false);
    const done=turn(j,'door');
    expect(()=>chooseEncounter(done,data,'daiyu',first.id,'door')).toThrow();
    expect(()=>chooseEncounter(j,data,'baochai',first.id,'door')).toThrow();
    expect(()=>chooseEncounter(start(original,'cheng120'),data,'daiyu',first.id,'door')).toThrow();
    const forged=structuredClone(j);
    currentWorld(forged).resolvedEncounters=events(done);
    expect(isThreadWorld(currentWorld(forged))).toBe(false);
    const mixed=structuredClone(done);
    currentWorld(mixed).agents.baoyu.memories=currentWorld(turn(j,'linen')).agents.baoyu.memories;
    expect(isThreadWorld(currentWorld(mixed))).toBe(false);
    const another=forkMoment(j);
    expect(()=>chooseEncounter(another,data,'daiyu',first.id,'door')).toThrow();
    const newChoice=turn(another,'linen');
    expect(newChoice.archives[0].branch).toEqual(j.if);
    expect(ask(newChoice,'baoyu',0)).toEqual(ask(j,'baoyu',0));
  });

  it('keeps the table open after a long local conversation without raising the memory cap',()=>{
    let j=turn(start(),'door');
    for(let i=0;i<55;i++){
      const context=conversationContext(currentWorld(j),'baoyu',threadQuestions[0],'chat',data);
      j=recordConversation(j,context,threadReply(context),'本地另演');
    }
    expect(currentWorld(j).agents.baoyu.memories).toHaveLength(48);
    expect(threadTurn(currentWorld(j))).toBe('baoyu');
    const finished=play(j,'wait','speak','apart');
    expect(events(finished)).toHaveLength(4);
    expect(ask(finished,'baoyu',0)?.reply).toContain('不许人进来');
    expect(ask(finished,'baoyu',2)?.reply).toContain('借你的名');
    expect(isThreadWorld(currentWorld(readJournal(JSON.stringify(finished),data)))).toBe(true);
  });

  it.each(editionIds)('survives a real JSON and unified backup round-trip, branch fork and rewind in %s',async edition=>{
    const j=start(original,edition);
    const spoken=play(j,'door','answer','speak','together');
    const replayed=readJournal(JSON.stringify(spoken),data);
    expect(hiddenWorld(replayed,null,36)).toBe(true);
    expect(hiddenWorld(replayed,null,37)).toBe(false);
    expect(threadHistory(currentWorld(replayed))).toEqual(events(spoken));
    const back=restoreTick(replayed,2),fork=forkMoment(back);
    expect(threadTurn(currentWorld(fork))).toBe('baochai');
    expect(ask(fork,'daiyu',2)?.evidenceIds).toEqual([]);
    const diverted=play(fork,'keep','apart');
    expect(diverted.main).toEqual(j.main);
    expect(diverted.archives[0].branch.snapshots).toEqual(spoken.if?.snapshots);
    expect(events(diverted)[3].outcome).toContain('今日话今日了');
    const book=vi.fn(async()=>{throw Error();});
    const saved=await processBackup({mode:'export',stories:true,values:{[edition]:JSON.stringify(diverted)},data,limit:37},book);
    expect(saved.blob).toBeTruthy();
    const incoming=await processBackup({mode:'import',file:new File([saved.blob!],'复游.json'),data,limit:37,values:{}},book);
    await prepareSaveCodec();
    const roundTrip=restoreJournal(incoming.updates[edition]!,data).journal;
    expect(book).not.toHaveBeenCalled();
    expect(roundTrip.editionId).toBe(edition);
    expect(events(roundTrip)).toEqual(events(diverted));
    const originalLine=resumeArchive(roundTrip,roundTrip.archives[0].id);
    expect(events(restoreTick(originalLine,4))).toEqual(events(spoken));
  });
});

const garden=useGarden.getState(),state=useSimulation.getState;
const simulation=state();
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();useGarden.setState(garden);useSimulation.setState(simulation);});
it('plays through the real store with no pass, charge, generated art, hidden chapter or network request',async()=>{
  const files=new Map<string,string>(),request=vi.fn();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>files.get(k)??null,setItem:(k:string,v:string)=>files.set(k,v),removeItem:(k:string)=>files.delete(k)});
  vi.stubGlobal('fetch',request);
  const dream=vi.spyOn(useDreams.getState(),'offer');
  useGarden.setState({data,spoilerLimit:36});
  useSimulation.setState({...simulation,accessToken:'',provider:'remote',open:false,comicAutomatic:true});
  await state().initialize(data);
  expect(state().enterThread(finished(),()=>{})).toBe(false);
  useGarden.setState({spoilerLimit:37});
  expect(state().enterThread(finished(),()=>{})).toBe(true);
  const journal=()=>state().journal!;
  const pick=(choice:string)=>{
    const w=currentWorld(journal()),actor=threadTurn(w)!;
    state().choose(actor,encounterFor(w,actor,data)!.id,choice);
  };
  useGarden.setState({spoilerLimit:36});
  pick('door');
  expect(events(journal())).toHaveLength(0);
  expect(await state().converse('daiyu',threadQuestions[0],'chat')).toBe(false);
  useGarden.setState({spoilerLimit:37});
  for(const choice of ['door','answer','speak','together'])pick(choice);
  expect(state().error).toBe('');
  expect(events(journal())).toHaveLength(4);
  for(const topic of threadQuestions)expect(await state().converse('daiyu',topic,'chat')).toBe(true);
  expect(currentWorld(journal()).conversations?.every(t=>t.provider==='本地另演')).toBe(true);
  expect(await state().converse('daiyu','谈谈今日饭食','chat')).toBe(false);
  expect(state().error).toContain('口令');
  expect(state().comicCue).toBeNull();
  expect(dream).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(files.has(STORAGE_KEY)).toBe(true);
  const restored=readLocalJournal(data,'original80');
  expect(restored.storageNotice).toBe('');
  expect(events(restored.journal)).toEqual(events(journal()));
  expect(currentWorld(restored.journal).conversations).toHaveLength(4);
});

it('keeps an unsaved IF exportable across a storage conflict and edition switch',async()=>{
  const files=new Map<string,string>(),host=useStoryHost.getState(),signal=new AbortController().signal;
  vi.stubGlobal('localStorage',{getItem:(k:string)=>files.get(k)??null,setItem:(k:string,v:string)=>files.set(k,v),removeItem:(k:string)=>files.delete(k)});
  try{
    useGarden.setState({data,spoilerLimit:null});
    useStoryHost.setState({runtime:useSimulation,status:'idle'});
    await state().initialize(data);
    const otherTab=JSON.stringify(createJournal(data));
    files.set(STORAGE_KEY,otherTab);
    expect(state().enterThread(finished(),()=>{})).toBe(true);
    expect(state().unsavedEditions).toEqual(['original80']);
    await state().selectEdition('cheng120');
    expect(state().editionId).toBe('cheng120');
    expect(state().unsavedEditions).toEqual(['original80']);
    expect((await prepare({mode:'export',stories:false},signal)).notices.join('')).toContain('未包含');
    const preview=await prepare({mode:'export',stories:true},signal);
    expect(preview.notices.join('')).toContain('本页');
    const exported=JSON.parse(await preview.blob!.text()).records.original80;
    expect(exported.active).toBe('if');
    expect(isThreadWorld(currentWorld(exported))).toBe(true);
    await expect(prepare({mode:'import',file:preview.blob! as File},signal)).rejects.toThrow('只保存在本页');
    expect(files.get(STORAGE_KEY)).toBe(otherTab);
  }finally{useStoryHost.setState(host,true);}
});
