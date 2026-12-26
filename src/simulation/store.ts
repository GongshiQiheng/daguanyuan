import {canContinue,hiddenWorld} from './readingLimit';
import {throwIfAborted} from '../loading/abort';
import {savedAccess} from './access';
import {runTick} from './engine';
import {setStoryTask} from './openstory';
import {create} from 'zustand';
import type {CanonData} from '../data/types';
import {useGarden} from '../state/store';
import {defaultContinuationChapter, prepareContinuation, readStorySource, runContinuation, isBookPlayback, playbackComplete} from './continuation';
import {MockProvider, RemoteProvider} from './providers';
import {interventionSchema, type AgentId, type ConversationTurn, type Gathering, type Journal, type PlayerDirective, type SceneCommand, type WorldState} from './types';
import {cancelGathering, chooseEncounter, conversationContext, forkMoment, inviteGathering, recordConversation} from './participation';
import {clone, currentBranch, currentWorld, forkWorld, queueDirective, restoreTick, resumeArchive} from './world';
import {evidenceReport} from './insights';
import {editionIdSchema, type EditionId} from '../data/editions';
import {forkStory} from './story';
import {isThreadEncounter,isThreadWorld,threadReply,threadTurn} from './threadEncore';
import {carryThread} from '../fate/echoWorld';
import type {Progress as ThreadProgress} from '../fate/save';
import {useDreams} from '../dreams/store';
import {captureMoment} from '../dreams/moments';
import {PlaybackTimeline} from './playback';
import {commandDuration, prepareRoute} from './presentation';

import {registerSimulation} from './entry';
import {savedEdition} from './selectedEdition';
import {editionStorageKey, readLocalJournal, SaveError, storageFailure, writeLocalJournal} from './journalStorage';
import {needsSaveCodec, prepareSaveCodec} from './journalEncoding';
export {EDITION_KEY, STORAGE_KEY, editionStorageKey} from './journalStorage';
export interface ComicCue {nodeId: string; serial: number; kind: 'story' | 'if'; text?: string}
interface Playback {id: number; command: SceneCommand; progress: () => number; done: () => void}
interface SimulationState {
  editionId: EditionId; editionJournals: Partial<Record<EditionId, Journal>>;
  unsavedEditions: EditionId[];
  libraryOpen: boolean; libraryFocus?:string; comicCue: ComicCue | null; comicAutomatic: boolean;
  enterThread:(progress:ThreadProgress,beforeOpen:()=>void)=>boolean;
  selectEdition: (id: EditionId) => void; enterStory: (id: string, play?: boolean, beforeOpen?: () => void) => void;
  openComic: (id: string, kind?: 'story' | 'if', text?: string) => void; closeComic: () => void;
  open: boolean; ifComposerOpen: boolean; openWorld: (branch: 'main' | 'if') => void; journal: Journal | null; preview: WorldState | null;
  phase: 'ready' | 'deciding' | 'reviewing' | 'executing' | 'parsing' | 'conversing'; actor: AgentId | null;
  paused: boolean; automatic: boolean; playback: Playback | null; playbackProgress: number; director: boolean; sceneReady: boolean;
  focused: AgentId | null; focusRevision: number; sceneRevision: number;
  immersive: boolean; cameraMode: 'follow' | 'close' | 'portrait'; playbackRate: 1 | 2 | 4;
  recordView: 'events' | 'people' | 'history' | 'flow' | 'worlds' | 'participate';
  participationView: 'chat' | 'choice' | 'gathering';
  conversationDrafts: Partial<Record<AgentId, {message: string; tone: ConversationTurn['tone']}>>;
  inspectionTarget: AgentId | null; inspectionRevision: number;
  provider: 'mock' | 'remote'; remoteLabel: string; accessToken: string; error: string; storageNotice: string; backgroundNotice: string;
  initialize: (data: CanonData) => Promise<void>; toggle: () => void; next: () => Promise<void>; advanceParticipation: () => Promise<void>;
  createIf: (prompt: string) => Promise<void>; switchBranch: (id: 'main' | 'if') => void;
  restore: (index: number) => void; pause: () => void; cancel: () => void;
  focus: (id: AgentId | null) => void;
  inspect: (id: AgentId) => void;
  participate: (id: AgentId) => void;
  converse: (id: AgentId, message: string, tone: ConversationTurn['tone']) => Promise<boolean>;
  choose: (agent: AgentId, encounter: string, choice: string) => void;
  forkHere: () => void;
  invite: (input: Pick<Gathering, 'place' | 'kind' | 'participants'>) => void;
  dismissGathering: () => void;
  issueDirective: (input: Omit<PlayerDirective, 'id' | 'tick'>) => boolean;
  readingProgress: string;
  setContinuation: (direction:string, through:number, focus?:string) => void;
  importSource: (file:File,through:number,consent?:boolean) => Promise<void>;
  assignStoryTask: (id: AgentId, task: string) => boolean;
  withdrawDirective: (id: AgentId) => void;
  resumeBranch: (id: string) => void; deleteArchive: (id: string) => void;
}
let controller: AbortController | null = null;
let playbackId = 0;
let previousTime: 'day' | 'night' = 'day';
const providerFor = () => useSimulation.getState().provider === 'remote' ? new RemoteProvider(useSimulation.getState().accessToken, useSimulation.getState().remoteLabel) : new MockProvider();

/** Recheck a changed reading limit before another chunk or editorial pass.
 * Changing a limit never grants the operation permission to advance further. */
function beginOperation(journal: Journal, advancing = false) {
  const active = new AbortController();
  controller = active;
  const unsubscribe = useGarden.subscribe((state, previous) => {
    if (state.spoilerLimit !== previous.spoilerLimit && (hiddenWorld(journal, null, state.spoilerLimit) ||
        advancing && !canContinue(journal, state.spoilerLimit))) active.abort();
  });
  return {active, finish() {
    unsubscribe();
    if (controller === active) controller = null;
  }};
}
function persist(journal: Journal, publish=false) {
  const editionId = journal.editionId ?? 'original80';
  let storageNotice:string,failed=false;
  try { storageNotice=writeLocalJournal(journal); }
  catch (error) { failed=true;storageNotice=error instanceof SaveError ? error.message : storageFailure; }
  // Publish the new world, its edition and its actual save result together.
  useSimulation.setState(s=>({
    editionJournals:{...s.editionJournals,[editionId]:journal},storageNotice,
    // A successful write for a different edition must never clear an
    // in-memory fork. A mere read or an empty migration fallback is clean.
    unsavedEditions:failed?(publish&&!s.unsavedEditions.includes(editionId)?
      [...s.unsavedEditions,editionId]:s.unsavedEditions):s.unsavedEditions.filter(id=>id!==editionId),
    ...(publish?{journal}:{}),
    ...(publish&&!s.open&&s.phase!=='ready'?{backgroundNotice:failed?'本次任务已完成，存档未写入，请返回导出':'本次任务已完成，已存到本机'}:{}),
  }));
}
function commit(journal: Journal) {
  persist(journal,true);
}
function execute(command: SceneCommand, signal: AbortSignal): Promise<void> {
  throwIfAborted(signal);
  // Narrative validation and authoritative state transitions never depend on
  // a GPU or asset download. Unavailable/hidden staging commits its real result
  // immediately; the scene catches up from that snapshot when it becomes ready.
  if (!useSimulation.getState().sceneReady || !useSimulation.getState().open) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeline = new PlaybackTimeline(commandDuration(command, prepareRoute(command.path).length));
    const progress = () => {const s = useSimulation.getState(); return timeline.sample(s.paused, s.playbackRate);};
    // Settle elapsed time with the OLD controls before a pause/speed change.
    const unsubscribe = useSimulation.subscribe((state, previous) => {
      if (state.paused !== previous.paused || state.playbackRate !== previous.playbackRate) timeline.sample(previous.paused, previous.playbackRate);
    });
    const cleanup = () => {clearInterval(timer); unsubscribe(); signal.removeEventListener('abort', abort);};
    const abort = () => { if (!settled) { settled = true; cleanup(); reject(new DOMException('本步已取消', 'AbortError')); } };
    const playback: Playback = {id: ++playbackId, command, progress, done: () => {
      if (settled) return;
      settled = true; cleanup();
      useSimulation.setState({playback: null}); resolve();
    }};
    const timer = setInterval(() => {
      const state=useSimulation.getState();
      if (settled||state.paused) return;
      const value = progress();
      if (value >= 1) playback.done();
      else if (state.open&&!globalThis.document?.hidden&&Math.floor(value*10)!==Math.floor(state.playbackProgress*10))
        useSimulation.setState({playbackProgress:value});
    }, 100);
    signal.addEventListener('abort', abort, {once: true});
    if (signal.aborted) { abort(); return; }
    useSimulation.setState({playbackProgress: 0, playback});
  });
}

export function useWorldHidden(){
  const limit=useGarden(s=>s.spoilerLimit);
  return useSimulation(s=>s.open&&hiddenWorld(s.journal,s.preview,limit));
}

export const useSimulation = create<SimulationState>((set, get) => ({
  editionId: 'original80', editionJournals: {}, unsavedEditions: [], libraryOpen: false, comicCue: null, comicAutomatic: true,
  open: false, ifComposerOpen: false, journal: null, preview: null, phase: 'ready', actor: null,
  paused: false, automatic: false, playback: null, playbackProgress: 0, director: true, sceneReady: false,
  focused: null, focusRevision: 0, sceneRevision: 0, provider: 'remote', remoteLabel: '故事推演', accessToken: savedAccess(), error: '', storageNotice: '',
  backgroundNotice: '',
  immersive: false, cameraMode: 'close', playbackRate: 1, recordView: 'events', participationView: 'chat',
  conversationDrafts: {},
  inspectionTarget: null, inspectionRevision: 0,
  readingProgress: '',
  setContinuation: (direction,through,focus) => {
    const {journal,phase}=get(),data=useGarden.getState().data;if(!journal||!data||phase!=='ready')return;
    try{commit(prepareContinuation(journal,data,direction,through,undefined,focus));set({error:''});}catch(e){set({error:(e as Error).message});}
  },
  importSource: async(file,through,consent) => {
    const {journal,phase}=get(),data=useGarden.getState().data;if(!journal||!data||phase!=='ready')return;
    if(consent!==true){set({error:'请先阅读上传说明，并确认同意发送全文。'});return;}
    if(!canContinue(journal,useGarden.getState().spoilerLimit)){set({error:'前情超出当前阅读进度。'});return;}
    if(through!==80||isBookPlayback(journal)||currentWorld(journal).storyNodeId){set({error:'续本演绎使用该版本已核验正文。自选前情仅用于80回后的自由创作或IF世界。'});return;}
    if(!get().accessToken.trim()){set({error:'请先在页面顶部解锁访问口令。'});return;}
    if(currentWorld(journal).continuation?.sequence){set({error:'请先在时间快照回到续演前，再更换原文。'});return;}
    if(file.size>5*1024*1024||! /\.(txt|md)$/i.test(file.name)){set({error:'请选择不超过5MB的TXT或Markdown纯文本。'});return;}
    const {active,finish}=beginOperation(journal,true);set({phase:'parsing',automatic:false,error:'',readingProgress:'正在读取原文…'});
    try{const bytes=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('gb18030',{fatal:true}).decode(bytes);}text=text.replace(/^\uFEFF/,'');const source=await readStorySource(text,file.name,through,get().editionId,new RemoteProvider(get().accessToken,get().remoteLabel),active.signal,(done,total)=>set({readingProgress:`正在整理原文 ${done}/${total}`}));throwIfAborted(active.signal);commit(prepareContinuation(journal,data,currentWorld(journal).continuation?.direction??'',through,source));}
    catch(e){set({error:active.signal.aborted?'原文读取已取消，原存档未更改。':(e as Error).message});}
    finally{finish();set({phase:'ready',readingProgress:''});}
  },
  initialize: async data => {
    if (get().journal) return;
    const editionId = savedEdition();
    if (needsSaveCodec(editionStorageKey(editionId))) {
      try { await prepareSaveCodec(); } catch { /* readLocalJournal safeguards the unavailable original. */ }
      if (get().journal) return;
    }
    const {journal, storageNotice} = readLocalJournal(data, editionId);
    set({journal, editionId, storageNotice, unsavedEditions: [], editionJournals: {[editionId]: journal}});
  },
  selectEdition: async id => {
    const data = useGarden.getState().data;
    if (!data || !editionIdSchema.safeParse(id).success || get().phase !== 'ready' || id === get().editionId) return;
    if (!get().editionJournals[id] && needsSaveCodec(editionStorageKey(id))) {
      const initial = get().journal;
      try { await prepareSaveCodec(); }
      catch { set({storageNotice:'暂时无法载入存档工具，请刷新重试。原档未更改。'}); return; }
      if (get().journal !== initial || get().phase !== 'ready') return;
    }
    if (get().journal) persist(get().journal!);
    const cached = get().editionJournals[id];
    const {journal, storageNotice} = cached ? {journal: cached, storageNotice: ''} : readLocalJournal(data, id);
    set({editionId: id, journal, ifComposerOpen: get().ifComposerOpen && !journal.if, comicCue: null, preview: null, automatic: false, conversationDrafts: {}, error: '', sceneRevision: get().sceneRevision + 1, focusRevision: get().focusRevision + 1});
    useGarden.setState({selectedEventId: null, selectedChapter: null, panelOpen: false});
    persist(journal);
    if (storageNotice && !get().storageNotice) set({storageNotice});
  },
  enterThread:(progress,beforeOpen)=>{
    const {data,spoilerLimit}=useGarden.getState(),s=get();
    if(!data||!s.journal||s.phase!=='ready'||s.open||s.preview||spoilerLimit!==null&&spoilerLimit<37)return false;
    try{
      const next=carryThread(s.journal,data,progress);
      beforeOpen();
      s.toggle();
      commit(next);
      // This handoff is entirely local. No automatic drawing, comic or
      // model request is implicitly authorised by starting an IF line.
      set({libraryOpen:false,libraryFocus:undefined,ifComposerOpen:false,comicCue:null,automatic:false,
        error:'',focused:'daiyu',director:false,cameraMode:'follow',recordView:'participate',participationView:'choice',
        sceneRevision:s.sceneRevision+1,focusRevision:s.focusRevision+1});
      return true;
    }catch(error){set({error:(error as Error).message});return false}
  },
  enterStory: (id, play = true, beforeOpen) => {
    const data = useGarden.getState().data, garden = useGarden.getState(), journal = get().journal;
    if (!data || !journal || get().phase !== 'ready') return;
    const node = data.editionCatalog?.nodes.find(n => n.id === id && n.editions.includes(get().editionId));
    if (!node || garden.spoilerLimit !== null && node.chapter > garden.spoilerLimit) return;
    try {
      const next = forkStory(journal, data, id);
      // Restore a staged scene’s original season and time before the world borrows them.
      beforeOpen?.();
      if (!get().open) get().toggle();
      commit(next);
      set({libraryOpen: false, libraryFocus:undefined, ifComposerOpen: false, comicCue: null, automatic: false, error: '', focused: node.focus, recordView: 'participate', participationView: 'choice', sceneRevision: get().sceneRevision + 1, focusRevision: get().focusRevision + 1});
      useDreams.getState().offer({...captureMoment(next, data, 'story', node.focus), title: node.title});
      if (play && get().comicAutomatic && !(useDreams.getState().config?.configured && useDreams.getState().accessToken && useDreams.getState().automatic)) get().openComic(id);
    } catch (error) { set({error: (error as Error).message}); }
  },
  openComic: (id, kind = 'story', text) => {
    const garden = useGarden.getState(), node = garden.data?.editionCatalog?.nodes.find(n => n.id === id && n.editions.includes(get().editionId));
    if (!node || get().phase !== 'ready' || garden.spoilerLimit !== null && node.chapter > garden.spoilerLimit) return;
    set({automatic: false, comicCue: {nodeId: id, serial: (get().comicCue?.serial ?? 0) + 1, kind, text}});
  },
  closeComic: () => set({comicCue: null}),
  toggle: () => {
    const open = !get().open;
    if (open) void prepareSaveCodec().catch(() => { /* Small JSON saves still work offline. */ });
    if (open) previousTime = useGarden.getState().timeOfDay;
    useGarden.getState().exitTour();
    useGarden.setState({panelOpen: false, indexOpen: false, sourcesOpen: false, settingsOpen: false, galleryOpen: false, selectedPlaceId: null, hotspotId: null});
    set({open, ifComposerOpen: false, automatic: false, immersive: false, inspectionTarget: null, ...(open ? {backgroundNotice: ''} : {paused: false}), focused: open ? get().actor ?? get().focused ?? 'baoyu' : get().focused, focusRevision: get().focusRevision + 1});
    if (!open) useGarden.setState({timeOfDay: previousTime});
  },
  openWorld: branch => {
    if (!get().journal) return;
    if (get().phase !== 'ready') {
      if (branch !== get().journal?.active) return;
      if (!get().open) get().toggle();
      set({immersive: false}); return;
    }
    if (!get().open) get().toggle();
    if (get().journal?.[branch]) get().switchBranch(branch);
    const current=get().journal!;
    const world=currentWorld(current);
    if(branch==='if'&&current.active==='if'&&isThreadWorld(world)){
      set({ifComposerOpen:false,immersive:false,recordView:'participate',participationView:'choice',automatic:false,
        focused:threadTurn(world)??'daiyu',director:false,cameraMode:'follow',focusRevision:get().focusRevision+1});
    }else set({ifComposerOpen:branch==='if'&&!current.if,immersive:false,recordView:'events',automatic:false});
  },
  next: async () => {
    const {journal, phase} = get(), data = useGarden.getState().data;
    if (!journal || !data || phase !== 'ready') return;
    if(!canContinue(journal,useGarden.getState().spoilerLimit)){
      set({error:'下一段已超出阅读进度，可在游园设置中调整。',automatic:false});
      return;
    }
    if(!get().accessToken.trim()){set({error:'请先在页面顶部解锁访问口令，再推演后续故事。',automatic:false});return;}
    const {active, finish} = beginOperation(journal, true);
    set({phase: 'deciding', paused: false, error: ''});
    try {
      const prepared = currentWorld(journal).continuation ? journal : prepareContinuation(journal,data,'',defaultContinuationChapter(data,get().editionId,currentWorld(journal)));
      const result = await runContinuation(prepared, data, new RemoteProvider(get().accessToken,get().remoteLabel), execute, active.signal, (world, phase, actor) => set(current => ({preview: world, phase, actor, ...(current.open && current.director && current.focused !== actor ? {focused: actor, focusRevision: current.focusRevision + 1} : {})})));
      if (active.signal.aborted) return;
      commit(result);
      if(playbackComplete(result)||!canContinue(result,useGarden.getState().spoilerLimit))set({automatic:false});
      const after = currentWorld(result), before = currentWorld(journal);
      if (get().open && get().director && after.gathering?.status === 'completed' && before.gathering?.status === 'pending') {
        set({focused:after.gathering.participants[0],cameraMode:'follow',focusRevision:get().focusRevision+1});
      }
      if (after.gathering?.status === 'completed' && before.gathering?.status === 'pending') useDreams.getState().offer(captureMoment(result, data, 'gathering', after.gathering.participants[0]));
      if (get().comicAutomatic && !(useDreams.getState().config?.configured && useDreams.getState().accessToken && useDreams.getState().automatic) && after.gathering?.status === 'completed' && before.gathering?.status === 'pending' && (after.storyChapter ?? 23) >= 37) {
        set({phase: 'ready'});
        get().openComic('poetry-37', 'if', after.events.find(e => e.kind === 'gathering')?.text);
      }
    } catch (error) {
      const cancelled = active.signal.aborted;
      set({error: cancelled ? '本步已取消，人物与状态已回到上一个完整快照。' : error instanceof Error ? error.message : '本步未完成，请重试。', automatic: false, sceneRevision: get().sceneRevision + 1});
    } finally {
      finish();
      set({phase: 'ready', actor: null, preview: null, playback: null, paused: false});
    }
  },
  advanceParticipation: async () => {
    const {journal, phase} = get(), data = useGarden.getState().data;
    if (!journal || !data || phase !== 'ready') return;
    if (hiddenWorld(journal, null, useGarden.getState().spoilerLimit)) {set({error:'当前故事超出阅读进度。'}); return;}
    if (!get().accessToken.trim()) {set({error:'请先在页面顶部解锁访问口令。'}); return;}
    const {active, finish} = beginOperation(journal);
    set({phase:'deciding',automatic:false,error:''});
    try {
      const result = await runTick(journal,data,new RemoteProvider(get().accessToken,get().remoteLabel),execute,active.signal,(world,phase,actor)=>set({preview:world,phase,actor}));
      if (!active.signal.aborted) commit(result);
    } catch(error) {set({error:active.signal.aborted?'本步已取消，未写入存档。':error instanceof Error?error.message:'互动未完成，请重试。',sceneRevision:get().sceneRevision+1});}
    finally {finish();set({phase:'ready',actor:null,preview:null,playback:null,paused:false});}
  },
  createIf: async prompt => {
    const journal = get().journal;
    if (!journal || get().phase !== 'ready') return;
    if (hiddenWorld(journal, null, useGarden.getState().spoilerLimit)) {set({error:'当前故事超出阅读进度。'}); return;}
    if (!prompt.trim() || prompt.length > 400) { set({error: '请写下1至400字的假设条件。'}); return; }
    if (!get().accessToken.trim()) { set({error: '请先在页面顶部填写访问口令，即可创建分支和推演故事。'}); return; }
    const {active, finish} = beginOperation(journal);
    set({phase: 'parsing', error: '', automatic: false});
    try {
      const raw = await new RemoteProvider(get().accessToken,get().remoteLabel).parseIntervention(prompt, active.signal);
      if (active.signal.aborted) return;
      const parsed = interventionSchema.safeParse(raw);
      if (!parsed.success) throw new Error('条件格式无效。数值应在0至100之间，且只能改变知情、情绪或贾府状态。');
      commit(forkWorld(journal, parsed.data, prompt.trim()));
      set({ifComposerOpen: false, sceneRevision: get().sceneRevision + 1, focused: parsed.data.type === 'world' ? 'wangxifeng' : parsed.data.target, focusRevision: get().focusRevision + 1});
    } catch (error) { if (!active.signal.aborted) set({error: error instanceof Error ? error.message : '条件解析失败，请调整输入。'}); }
    finally { finish(); set({phase: 'ready'}); }
  },
  switchBranch: id => {
    if (get().phase !== 'ready' || !get().journal?.[id]) return;
    const journal = clone(get().journal!); journal.active = id;
    commit(journal); set({automatic: false, error: '', sceneRevision: get().sceneRevision + 1, focusRevision: get().focusRevision + 1});
  },
  restore: index => {
    if (get().phase !== 'ready' || !get().journal) return;
    try { commit(restoreTick(get().journal!, index)); set({automatic: false, error: '', sceneRevision: get().sceneRevision + 1, focusRevision: get().focusRevision + 1}); }
    catch (error) { set({error: (error as Error).message}); }
  },
  pause: () => set({paused: !get().paused, automatic: false}),
  cancel: () => { set({automatic: false, ...(get().phase === 'conversing' ? {error: '这次交谈已取消，未写入存档。输入仍可修改后重试。'} : {})}); controller?.abort(); },
  focus: id => {
    useGarden.setState({panelOpen: false, hotspotId: null});
    set({focused: id, director: false, focusRevision: get().focusRevision + 1});
  },
  inspect: id => {
    get().focus(id);
    set({ifComposerOpen: false, recordView: 'people', immersive: false, automatic: false, inspectionTarget: id, inspectionRevision: get().inspectionRevision + 1});
  },
  participate: id => {
    get().focus(id);
    set({ifComposerOpen: false, recordView: 'participate', immersive: false, automatic: false, cameraMode: 'follow', participationView: 'chat', inspectionRevision: get().inspectionRevision + 1});
  },
  converse: async (id, message, tone) => {
    const journal = get().journal, data = useGarden.getState().data;
    if (!journal || !data || get().phase !== 'ready') return false;
    if (hiddenWorld(journal, null, useGarden.getState().spoilerLimit)) {set({error:'当前故事超出阅读进度。'}); return false;}
    const world=currentWorld(journal);
    if (isThreadWorld(world)) {
      try {
        const context=conversationContext(world,id,message,tone,data);
        const answer=threadReply(context);
        if(answer){
          commit(recordConversation(journal,context,answer,'本地另演'));
          set({automatic:false,error:''});
          return true;
        }
      } catch(error){set({error:(error as Error).message});return false}
    }
    if (!get().accessToken.trim() && get().provider === 'remote') {set({error:'请先在页面顶部解锁访问口令。'});return false;}
    const {active, finish} = beginOperation(journal);
    set({phase: 'conversing', actor: id, automatic: false, error: ''});
    try {
      const context = conversationContext(currentWorld(journal), id, message, tone, data), provider = providerFor();
      const reply = await provider.converse(context, active.signal);
      if (active.signal.aborted || get().journal !== journal) return false;
      commit(recordConversation(journal, context, reply, provider.name));
      return true;
    } catch (error) { if (!active.signal.aborted) set({error: error instanceof Error ? error.message : '这次交谈未保存，请重试。'}); return false; }
    finally { finish(); set({phase: 'ready', actor: null}); }
  },
  choose: (agent, encounter, choice) => {
    const journal = get().journal, data = useGarden.getState().data;
    if (!journal || !data || get().phase !== 'ready') return;
    if(hiddenWorld(journal,null,useGarden.getState().spoilerLimit)){set({error:'当前故事超出阅读进度。'});return}
    try {
      const next = chooseEncounter(journal, data, agent, encounter, choice);
      commit(next);
      set({automatic: false, error: ''});
      if(isThreadEncounter(encounter))return;
      const world = currentWorld(next);
      useDreams.getState().offer(captureMoment(next, data, 'choice', agent)); if (get().comicAutomatic && world.storyNodeId && !(useDreams.getState().config?.configured && useDreams.getState().accessToken && useDreams.getState().automatic)) get().openComic(world.storyNodeId, 'if', world.events.find(e => e.kind === 'choice')?.text); }
    catch (error) { set({error: (error as Error).message}); }
  },
  forkHere: () => {
    if (!get().journal || get().phase !== 'ready') return;
    try { commit(forkMoment(get().journal!)); set({automatic: false, error: '', sceneRevision: get().sceneRevision + 1}); }
    catch (error) { set({error: (error as Error).message}); }
  },
  invite: input => {
    const journal = get().journal, data = useGarden.getState().data;
    if (!journal || !data || get().phase !== 'ready') return;
    try { commit(inviteGathering(journal, data, input)); set({automatic: false, error: ''}); }
    catch (error) { set({error: (error as Error).message}); }
  },
  dismissGathering: () => {
    if (!get().journal || get().phase !== 'ready') return;
    commit(cancelGathering(get().journal!)); set({automatic: false, error: ''});
  },
  issueDirective: input => {
    const journal = get().journal, data = useGarden.getState().data;
    if (!journal || !data || get().phase !== 'ready') return false;
    try { commit(queueDirective(journal, data, input)); set({error: '', automatic: false}); return true; }
    catch (error) { set({error: (error as Error).message}); return false; }
  },
  assignStoryTask: (id, task) => {
    if (!get().journal || get().phase !== 'ready') return false;
    try { commit(setStoryTask(get().journal!, id, task)); set({automatic:false,error:''}); return true; }
    catch(error) { set({error:(error as Error).message}); return false; }
  },
  withdrawDirective: id => {
    if (get().phase !== 'ready' || !get().journal) return;
    const journal = clone(get().journal!);
    currentWorld(journal).directives = currentWorld(journal).directives.filter(d => d.agent !== id);
    const branch = currentBranch(journal); branch.snapshots = branch.snapshots.slice(0, branch.cursor + 1);
    commit(journal); set({automatic: false});
  },
  resumeBranch: id => {
    if (get().phase !== 'ready' || !get().journal) return;
    try { commit(resumeArchive(get().journal!, id)); set({automatic: false, error: '', sceneRevision: get().sceneRevision + 1, focusRevision: get().focusRevision + 1}); }
    catch (error) { set({error: (error as Error).message}); }
  },
  deleteArchive: id => {
    if (get().phase !== 'ready' || !get().journal) return;
    const journal = clone(get().journal!); journal.archives = journal.archives.filter(a => a.id !== id);
    commit(journal); set({automatic: false, error: ''});
  },
}));
registerSimulation(useSimulation);

export function displayedWorld() {
  const state = useSimulation.getState();
  return state.preview ?? (state.journal ? currentWorld(state.journal) : null);
}
export function exportJournal() {
  const journal = useSimulation.getState().journal;
  if (!journal) return;
  downloadJournal(JSON.stringify(journal), '大观园-' + (journal.editionId ?? 'original80') + '-' + journal.active + '-Tick' + currentWorld(journal).tick + '.json');
}
export function downloadJournal(raw: string, filename: string) {
  const link = document.createElement('a'), url = URL.createObjectURL(new Blob([raw], {type: 'application/json'}));
  link.href = url; link.download = filename;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const previousKeys=['daguanyuan.simulation.v1','daguanyuan.simulation.v1.cheng120','daguanyuan.simulation.v1.guiyou108'];
export function hasPreviousSaves(){try{return previousKeys.some(key=>!!localStorage.getItem(key));}catch{return false;}}
export function exportPreviousSaves(){
 try{const saves=Object.fromEntries(previousKeys.map(key=>[key,localStorage.getItem(key)]).filter(([,value])=>value));if(!Object.keys(saves).length)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:'daguanyuan-previous-timelines',saves},null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='大观园-旧版世界存档.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{useSimulation.setState({storageNotice:'旧版存档暂时无法读取，浏览器中的原始数据未更改。'});}
}
export function activeSnapshot() { const journal = useSimulation.getState().journal!; const branch = currentBranch(journal); return branch.snapshots[branch.cursor]; }
export function exportEvidenceReport() {
  const journal = useSimulation.getState().journal, data = useGarden.getState().data;
  if (!journal || !data) return;
  const link = document.createElement('a'), url = URL.createObjectURL(new Blob([evidenceReport(journal, data)], {type: 'text/markdown;charset=utf-8'}));
  link.href = url; link.download = `大观园-推演纪要-Tick${currentWorld(journal).tick}.md`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
