import {StoryDoors} from '../journey/StoryBridge';
import StageLeaf from './StageLeaf';
import {chapterLabel} from './chapter';
import {StoryLinks} from './StoryLinks';
import {chapterSelection,chapterStarts,entranceLens,unseenVoice,previewLine} from './readingChapter';
import {personScenes} from './personScenes';
import {readBookmark,savePage,restorePath,motifPath,previousPage} from './readingPath';
import {GardenLink} from './GardenLink';
import {resolveShot} from './address';
import {stillPhase} from './stagePhase';
import {Passage,useLines,type PlayLine} from './Passages';
import {TrialEcho} from './TrialEcho';
import {Choices,TrialLocation,variationFor,type VariationProps} from './Variations';
import {lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, BookOpen, ChevronLeft, ChevronRight, Captions, Clapperboard, Expand, Eye, Feather, Info, List, Minimize2, Pause, Play, RotateCcw, Users, X} from 'lucide-react';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {closeReplay, type ReplayRequest} from './navigation';
import {isSaved, placeForBeat, type StageScene} from './saved';
import {fromSide,viewpoints} from './viewpoint';
import {costume,type Lens} from './staging';
import {type Onlooker, type RepertoryScene, type Repertory, type MotifRun,type VariationTake} from './data';
import {allowedRepertory, entranceOffset, fetchRepertory, firstScene, formatTime, loadChapter, locationNames, observationNames, sourceNumber, subtitleAt, subtitlePhrases} from './reading';
import {retryChunk} from '../loading/retryChunk';
import {RenderGuard,stageUnavailable,supportsStage} from './RenderGuard';
import {canPerform, stagePlan} from './stagePlan';
import {useTimeline} from './useTimeline';
import Library, {edition, type Shelf} from './Library';
import {Portrait} from './Portrait';
import './repertory.css';

const MorningStudy=lazy(()=>import('./MorningStudy').then(m=>({default:m.MorningStudy})));
const Playhouse=lazy(()=>import('./Playhouse'));
const StageSoundButton=retryChunk(()=>import('./StageSoundButton'));
function useNarrow() {
  const [compact,set]=useState(()=>window.innerWidth<=760);
  useEffect(()=>{
    const m=window.matchMedia('(max-width: 760px)');
    const update=()=>set(m.matches);update();m.addEventListener('change',update);
    return ()=>m.removeEventListener('change',update);
  },[]);
  return compact;
}

export default function RepertoryDialog({request}:{request: ReplayRequest}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [data,store]=useState<Repertory>();
  const [error,fail]=useState(false);
  const [attempt,retry]=useState(0);
  const limit=useGarden(s=>s.spoilerLimit);
  const allowed=useMemo(()=>request.episode ? {
    characters:request.episode.cast,scenes:[],trails:[],relations:[],
  } : data?allowedRepertory(data,limit):null,[data,limit,request]);
  const [shelf,open]=useState<Shelf|null>(()=>request.library?{
    view:request.personId!==undefined?'people':'scenes',personId:request.personId,placeId:request.placeId,query:request.query,
  }:null);
  const [entered,enter]=useState(!request.library);
  const dismiss=()=>shelf&&entered?open(null):closeReplay();
  useLayoutEffect(()=>{
    const el=dialog.current!;
    const focus=document.activeElement;
    const previous=useGarden.getState().tourState;
    if(previous.status==='playing')useGarden.getState().toggleTour();
    el.showModal();
    return ()=>{
      el.close();
      const current=useGarden.getState().tourState;
      if(previous.status==='playing'&&current.revision===previous.revision&&current.status==='paused')useGarden.getState().toggleTour();
      if(focus instanceof HTMLElement)focus.focus({preventScroll:true});
    };
  },[]);
  useEffect(()=>{
    if(request.episode||request.sketch)return;
    const controller=new AbortController();
    fetchRepertory(controller.signal).then(store).catch(()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[attempt,request]);
  const blocked=limit!==null&&((!!request.sketch&&limit<23)||(!!request.episode&&request.episode.scene.chapter>limit));
  const unavailable=!!allowed&&((!!request.shot&&!resolveShot(allowed.scenes,request.shot))||
    (request.fullText&&!allowed.scenes.some(s=>s.chapter===request.chapter)));
  return <dialog className="replay" aria-label={request.sketch?'园中小景':request.episode?'故事回放':'原著重游'} ref={dialog}
    onCancel={e=>{e.preventDefault();dismiss()}}>
    {blocked?<div className="replay-loading" role="status"><p>当前阅读进度尚未开放这段演出。</p><button onClick={closeReplay}>返回</button></div>:request.sketch?<Suspense fallback={<p className="replay-loading">正在打开园中小景…</p>}><MorningStudy/></Suspense>:allowed&&!unavailable&&(allowed.scenes.length||request.episode) ? <Reader data={allowed} request={request} shelf={shelf} open={open} entered={entered} enter={()=>enter(true)} dismiss={dismiss}/> :
      <div className="replay-loading" role="status">
        {error?<><p>剧目未能载入。可稍后重试，游园和存档不受影响。</p><button onClick={()=>{fail(false);retry(x=>x+1)}}>重试</button></>
          :unavailable?<p>此镜头不在当前可读范围，或链接已经失效。</p>
          :allowed?<p>当前阅读进度没有可见的场次。</p>:<p>正在翻开回目…</p>}
        <button onClick={closeReplay}>返回</button>
      </div>}
  </dialog>;
}

type ReaderProps={entered:boolean;enter:()=>void;dismiss:()=>void;data:Pick<Repertory,'characters'|'scenes'|'trails'|'relations'|'motifs'|'fiction'>;request:ReplayRequest;shelf:Shelf|null;open:(s:Shelf|null)=>void};
function Reader({data,request,shelf,open,entered,enter,dismiss}:ReaderProps) {
  const preview=useSimulation(s=>s.libraryOpen);
  const [continuous,setContinuous]=useState(false);
  const compact=useNarrow();
  const [bookmark]=useState(readBookmark);
  const [linked]=useState(()=>resolveShot(data.scenes,request.shot));
  const [last]=useState(()=>!Object.keys(request).length?previousPage(data,bookmark):undefined);
  const pageStart=linked??last;
  const [origin]=useState(()=>pageStart?restorePath(data,{
    sceneId:pageStart.scene.id,beatId:pageStart.scene.beats[pageStart.index].id,
  },linked?request.path:bookmark.path):{});
  const [scene,setScene]=useState(()=>pageStart?.scene??firstScene(data,request,bookmark.scene));
  const [passage,setPassage]=useState<{id:string;take:number}>();
  const [prompt,setPrompt]=useState<{id:string;take:number}|undefined>(()=>{
    if(!request.choices||!linked)return;
    const fork=variationFor(data,linked.scene);
    if(fork?.after===linked.scene.beats[linked.index]?.id)return {id:linked.scene.id,take:0};
  });
  const [queue,setQueue]=useState<string[]>(()=>origin.trail===undefined?[]:data.trails[origin.trail].sceneIds);
  const [directory,setDirectory]=useState<Shelf>(()=>({view:'scenes',trail:origin.trail}));
  const [run,trace]=useState<MotifRun|undefined>(origin.run);
  const [returnTo,remember]=useState<MotifRun|undefined>(origin.returnTo);
  const [fullCast,expand]=useState(false);
  const [landing,setLanding]=useState<{take:number;ms:number}>();
  const [take,restart]=useState(0);
  const [fresh,setFresh]=useState(false);
  const [entrance,begin]=useState(pageStart?.index??0);
  const [reading,read]=useState(()=>!!request.fullText||!!(linked&&request.excerpt)||(!request.choices&&!!linked&&!supportsStage()));
  const [fromStart,startChapter]=useState(!!request.fullText);
  const [lens,setLens]=useState<Lens>('director');
  // Returning from a manual seek opens a paused frame, even with reduced
  // motion. Do not substitute the scene's default tableau for that frame.
  const [still,reduce]=useState(()=>request.offsetMs===undefined&&last?.offsetMs===undefined&&!useGarden.getState().motion);
  const [focus,focusStage]=useState(false);
  const available=useMemo(()=>new Set(data.characters.filter(p=>p.modelId).map(p=>p.id)),[data]);
  const relatedScenes=useMemo(()=>queue.length ? queue.map(id=>data.scenes.find(s=>s.id===id)!).filter(Boolean) : data.scenes,[queue,data]);
  const isEpisode=scene===request.episode?.scene;
  const trail=directory.trail;
  const pages=useMemo(()=>chapterStarts(data.scenes),[data]);
  const actorEntries=useMemo(()=>directory.personId?personScenes(data,directory.personId,compact):[],[directory.personId,compact,data]);
  const path=useMemo(()=>{
    if(run)return motifPath(run,false);
    if(returnTo)return motifPath(returnTo,true);
    const track=trail===undefined?undefined:data.trails[trail];
    // Custom filters and queries belong to this session. Don't silently
    // broaden a restricted playlist after re-opening a bookmark.
    if(track&&queue.length===track.sceneIds.length&&queue.every((id,i)=>id===track.sceneIds[i]))
      return {kind:'trail' as const,title:track.title};
  },[run,returnTo,data,trail,queue]);
  const switchTrail=(i?:number)=>{
    if(i!==undefined&&!data.trails[i]?.sceneIds.includes(scene.id))return;
    setDirectory({view:'scenes',trail:i});
    setQueue(i===undefined?[]:data.trails[i].sceneIds);
    setContinuous(false);
  };
  const [alternate,selectTake]=useState<VariationTake>();
  const fork=!run?variationFor(data,scene):undefined;
  const option=fork?.options.find(o=>o===alternate);
  const tryTake=(newTake?:VariationTake)=>{
    if(!fork||newTake&&!fork.options.includes(newTake))return;
    const resume=scene.beats.findIndex(b=>b.id===fork.after)+1;
    startChapter(false);selectTake(newTake);begin(newTake?0:resume);restart(t=>t+1);expand(false);remember(undefined);
    setContinuous(false);setLens('director');read(false);setFresh(true);focusStage(false);
  };
  const choose=(s:RepertoryScene,list:string[],index?:number,choices=false,all=false,context?:Shelf)=>{
    startChapter(false);
    setDirectory(context??{view:'scenes'});
    remember(undefined);expand(all);
    if(choices){setPrompt({id:s.id,take:take+1});setContinuous(false)}
    selectTake(undefined);begin(index??0);
    if(index!==undefined){read(false);setLens(entranceLens(s,index,context?.personId))}
    const entireBook=context?.trail===undefined&&list.length===data.scenes.length&&list.every((id,i)=>data.scenes[i].id===id);
    trace(undefined);enter();setQueue(entireBook?[]:list);setFresh(true);restart(t=>t+1);setScene(s);open(null);focusStage(false);
  };
  const playLine:PlayLine=(s,index)=>{
    if(!data.scenes.includes(s)||!s.beats[index]?.highlight||isEpisode||option)return;
    setPassage({id:s.id,take:take+1});setContinuous(false);
    const filtered=queue.includes(s.id);
    choose(s,filtered?queue:[],index,false,false,filtered?directory:undefined);
  };
  const follow=(r:MotifRun,offset?:number)=>{
    const target=r.motif.nodes[r.position];
    const s=data.scenes.find(s=>s.id===target?.sceneId);
    if(!s||!s.beats.some(b=>b.id===target.beatId&&b.highlight?.paragraphId===target.paragraphId))return;
    startChapter(false);
    if(shelf)focusStage(false);
    if(offset!==undefined){setLanding({take:take+1,ms:offset});setContinuous(false)}
    expand(false);remember(undefined);setDirectory({view:'scenes'});
    selectTake(undefined);enter();begin(0);trace(r);setQueue([]);setFresh(true);restart(t=>t+1);setScene(s);open(null);
  };
  const fullScene=(index:number,ms:number)=>{
    if(isSaved(scene)||!run)return;
    // Changing the range of the timeline keeps this exact shot and pose.
    choose(scene,[],index);remember(run);setContinuous(false);setLanding({take:take+1,ms});
  };
  const offsetMs=!fresh?request.offsetMs??last?.offsetMs:landing?.take===take?landing.ms:undefined;
  const current=run?.position??relatedScenes.findIndex(s=>s.id===scene.id);
  const count=run?.motif.nodes.length??relatedScenes.length;
  const page=(dir:number)=>{
    if(run){follow({...run,position:run.position+dir});return}
    const next=relatedScenes[current+dir];
    if(next){
      const entry=actorEntries.find(e=>e.scene.id===next.id);
      begin(entry?.index??0);startChapter(false);
      setScene(next);setFresh(true);setPassage(undefined);setPrompt(undefined);
      expand(!!entry?.fullCast);remember(undefined);setLanding(undefined);
      if(entry)setLens(entranceLens(next,entry.index,directory.personId));
    }
  };
  const turnPage=(target:RepertoryScene)=>{
    choose(target,[]);
    read(true);startChapter(true);setContinuous(false);
  };
  const hasScene=canPerform(scene,available);
  return <>
    {entered?<><header className="replay-top" inert={!!shelf}>
      <div className="replay-heading"><span className="chapter-seal" aria-hidden="true">夢</span>
        <span><strong>{isEpisode?'故事回放':option?'虚构试演':'原著重游'}</strong>
          <small>{isEpisode ? request.episode?.title : option?scene.title+' · '+option.title:edition(scene)+' · 第 '+scene.chapter+' 回'}</small>
        </span>
      </div>
      <div className="replay-actions">
        {!isEpisode&&<>
          <button onClick={()=>open(run?{view:'motifs',motifId:run.motif.id}:directory.view==='scenes'?directory:{view:'scenes'})}><List size={18}/>目录</button>
          <button onClick={()=>open({view:'people'})}><Users size={17}/>人物谱</button>
        </>}
        {hasScene&&<button aria-pressed={reading} aria-label={reading?stageUnavailable()?'看图文分镜':'返回三维演出':'专注阅读'} onClick={()=>{read(!reading);startChapter(false);focusStage(false)}}>{reading?<Clapperboard size={17}/>:<BookOpen size={17}/>}<span>{reading?stageUnavailable()?'看分镜':'看演出':'阅读'}</span></button>}
        <button className="replay-icon replay-close" onClick={closeReplay} aria-label="退出回放"><X size={22}/></button>
      </div>
    </header>
    <Screen excerpt={linked&&linked.scene===scene&&!fresh&&!option?request.excerpt:undefined} fromChoices={!!fork&&prompt?.id===scene.id&&prompt.take===take} fromText={passage?.id===scene.id&&passage.take===take} inbound={!!linked&&!fresh||offsetMs!==undefined} offsetMs={offsetMs} initialSide={linked&&!fresh?request.side:undefined} {...{playLine,take,run,fork,option,tryTake,continuous,setContinuous,scene,data,available,reading,focus,focusStage,lens,setLens,still,reduce,open}}
      {...{fullScene,returnTo,follow,fullCast,directory,path,switchTrail,pages,fromStart,turnPage}} filtered={queue.length>0} nextTitle={relatedScenes[current+1]?.title}
      episode={isEpisode?request.episode:undefined}
      start={run?0:entrance} blocked={!!shelf||preview} studying={!!shelf?.study}
      previous={!isEpisode&&!option&&current>0?()=>page(-1):undefined} next={!isEpisode&&!option&&current<count-1?()=>page(1):undefined}
      count={isEpisode?0:count} which={current+1} />
    </>:<div className="library-cover" aria-hidden="true"><span>大观园</span><small>循景入书 · 因人见园</small></div>}
    {shelf&&<Library key={shelf.view+(shelf.personId??'')} data={data} current={scene} shelf={shelf} compact={compact}
      dismiss={dismiss} open={open} choose={choose} follow={follow}/>}
  </>;
}

interface ScreenProps extends VariationProps {
  excerpt?:ReplayRequest['excerpt'];
  fromChoices:boolean;fromText:boolean;inbound:boolean;offsetMs?:number;initialSide?:Onlooker;playLine:PlayLine;
  pages:RepertoryScene[];fromStart:boolean;turnPage:(target:RepertoryScene)=>void;
  take:number;run?:MotifRun;fullScene:(index:number,ms:number)=>void;
  returnTo?:MotifRun;follow:(run:MotifRun,offset?:number)=>void;fullCast:boolean;directory:Shelf;
  path?:ReplayRequest['path'];switchTrail:(index?:number)=>void;nextTitle?:string;filtered:boolean;
  continuous:boolean;setContinuous:(on:boolean)=>void;
  scene:StageScene; data:ReaderProps['data']; available:Set<string>; reading:boolean; focus:boolean; focusStage:(v:boolean)=>void;
  lens:Lens; setLens:(v:Lens)=>void; still:boolean; reduce:(v:boolean)=>void; open:(s:Shelf)=>void;
  episode?:ReplayRequest['episode']; start:number; blocked:boolean; studying:boolean; previous?:()=>void; next?:()=>void; count:number; which:number;
}
function Screen({excerpt,fromChoices,fromText,inbound,offsetMs,initialSide,playLine,take,run,fork,option,tryTake,fullScene,returnTo,follow,fullCast,directory,path,switchTrail,pages,fromStart,turnPage,nextTitle,filtered,continuous,setContinuous,scene,data,available,reading,focus,focusStage,lens,setLens,still,reduce,open,episode,start,blocked,studying,previous,next,count,which}:ScreenProps){
  const compact=useNarrow();
  const node=run?.motif.nodes[run.position];
  // One motif step may be one of several beats in the very same scene.
  // Restrict only the clock. Staging, lighting and text still use the whole scene.
  const clip=useMemo(()=>option?{...scene,beats:option.beats}:node?{...scene,beats:scene.beats.filter(b=>b.id===node.beatId)}:scene,[scene,node,option]);
  const [angle,pickAngle]=useState<{scene:string;side:Onlooker;take:number}|undefined>(()=>initialSide?{scene:scene.id,take,side:initialSide}:undefined);
  const side=angle?.scene===scene.id&&angle.take===take&&clip.beats.every(b=>b.sides)?angle.side:undefined;
  const [castChoice,chooseCast]=useState<{id:string;take:number;all:boolean}>();
  const withAll=castChoice?.id===scene.id&&castChoice.take===take?castChoice.all:fullCast;
  const smallGroup=compact&&!withAll;
  const castPrefix=smallGroup?'small:':'';
  const prefix=castPrefix+(side?side+':':'');
  // Start on the final frame before the choice. Seeking in a layout effect
  // would seek again whenever crossing a cut changes the clock's callbacks.
  const initialOffset=entranceOffset(clip.beats,start,fromChoices,offsetMs);
  const clock=useTimeline(clip,start,blocked,!fromChoices&&!inbound&&!still&&!reading,take,prefix,initialOffset);
  const lines=useLines(data.scenes,scene);
  const [subtitles,showSubtitles]=useState(true);
  const {at,ready,track,jump,toggle,seek,setPlay}=clock;
  const reportStage=useCallback((id:string)=>ready(id?castPrefix+id:''),[ready,castPrefix]);
  const interrupt=useCallback(()=>setPlay(false),[setPlay]);
  const {index,beat}=at;
  const sourceIndex=option?index:scene.beats.indexOf(beat);
  const pausedOffset=path&&!clock.play&&!at.done&&!still?Math.round(at.local):undefined;
  const relatedObjects=data.motifs?.filter(m=>m.nodes.some(n=>n.sceneId===scene.id&&n.beatId===beat.id));
  const id=prefix+scene.id+'/'+beat.id;
  const cut=side?beat.sides?.[side]:undefined;
  const plan=useMemo(()=>fromSide(stagePlan(scene,beat,available,smallGroup),side,available),[scene,beat,available,smallGroup,side]);
  const sides=viewpoints(plan);
  const chooseAngle=(next:string)=>{
    if(next==='inner'||next==='outer'){
      pickAngle({scene:scene.id,take,side:next});setLens('director');
    }else{
      pickAngle(undefined);setLens(next as Lens);
    }
  };
  const [brokenChunk,disableStage]=useState(false);
  // A closer look borrows this WebGL slot. Keep the story clock mounted.
  const stage=!!plan&&!reading&&!brokenChunk&&!studying&&supportsStage();
  const allowPortrait=plan&&!['gate','pavilion','bamboo'].includes(plan.set);
  const actualLens=lens==='portrait'&&!allowPortrait?'director':lens;
  // A text-only visitor has no dependency on choreography or footsteps.
  // Once unlocked, keep the user's sound choice across reading and study.
  const [wasOnStage,rememberStage]=useState(stage);
  useEffect(()=>{if(stage)rememberStage(true)},[stage]);
  const [chapter,setChapter]=useState<{title:string;paragraphs:Record<string,string>}|null>(episode??null);
  // Copy only the approved opening of the public elegy onto the silk.
  // The same chapter bytes are checked and loaded for the reading pane.
  const inscription=useMemo(()=>{
    if(episode||isSaved(scene)||!chapter||!['original80.078.requiem','original80.078.revisit'].includes(scene.id))return;
    const source=data.scenes.find(s=>s.id==='original80.078.requiem');
    const mark=source?.beats.find(b=>b.id==='offerings')?.highlight;
    if(!mark||source?.chapterSha256!==scene.chapterSha256)return;
    return chapter.paragraphs[mark.paragraphId]?.slice(mark.start,mark.end);
  },[episode,chapter,scene,data]);
  const [loadFailed,fail]=useState(false);
  const sha=isSaved(scene)?undefined:scene.chapterSha256;
  const chapterNumber=scene.chapter;
  const textKey=sha?chapterNumber+'-'+sha:scene.id;
  const [textScene,setTextScene]=useState(textKey);
  if(textScene!==textKey){setTextScene(textKey);setChapter(episode??null);fail(false)}
  const [attempt,reload]=useState(0);
  const [panel,change]=useState<'action'|'text'|'cast'|'choices'>(reading?'text':'action');
  const scroll=useRef<HTMLDivElement>(null);
  const [allText,showAll]=useState(fromStart);
  const coverage=useMemo(()=>chapterSelection(data.scenes,scene.chapter),[data,scene.chapter]);
  const pageIndex=pages.findIndex(s=>s.chapter===chapterNumber);
  const fullPage=reading&&allText&&panel==='text'&&!episode&&!option&&pageIndex>=0;
  const prior=pages[pageIndex-1],following=pages[pageIndex+1];
  const person=useCallback((id:string)=>data.characters.find(c=>c.id===id),[data]);
  const unseen=episode||option||cut?undefined:unseenVoice(scene.id,beat.id);
  const name=(id:string)=>unseen?.id===id?unseen.label:person(id)?.name??'未具名';
  const names=(ids:string[])=>ids.map(name).join('、');
  const see=(id:string)=>open({view:'people',personId:id,look:costume(scene,beat.id,id),beatId:beat.id});
  const currentIds=new Set(beat.paragraphIds);
  useEffect(()=>{
    if(episode||!sha)return;
    const ctrl=new AbortController();
    loadChapter(chapterNumber,sha,ctrl.signal)
      .then(result=>{if(!ctrl.signal.aborted)setChapter(result)})
      .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[chapterNumber,sha,attempt,episode]);
  useLayoutEffect(()=>{
    if(stage)return;
    ready(id);
    return ()=>ready('');
  },[stage,ready,id]);
  const goNext=useRef(next);
  goNext.current=next;
  useEffect(()=>{
    if(!continuous||blocked||reading||!next||!clock.finished)return;
    let timer=0;
    const schedule=()=>{
      clearTimeout(timer);
      if(!document.hidden)timer=window.setTimeout(()=>goNext.current?.(),1300);
    };
    schedule();document.addEventListener('visibilitychange',schedule);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',schedule)};
  },[blocked,reading,continuous,!!next,clock.finished,scene.id]);
  useEffect(()=>{
    if(episode||blocked||option||panel==='choices'||fromChoices)return;
    savePage(scene.id,sourceIndex,beat.id,path,pausedOffset);
  },[episode,scene,sourceIndex,beat.id,path,pausedOffset,blocked,option,panel,fromChoices]);
  useEffect(()=>{
    change(reading||fromText?'text':fromChoices?'choices':'action');
    if(reading)clock.setPlay(false);
  },[reading,fromText,fromChoices,clock.setPlay,scene.id,take]);
  const finale=!!option&&at.done&&panel==='action';
  useEffect(()=>{
    const readingRoot=scroll.current;
    if(readingRoot)readingRoot.scrollTop=0;
    if(panel==='action'&&readingRoot&&!finale){
      const selected=readingRoot.querySelector<HTMLElement>('[aria-current="step"]');
      if(selected && !node && selected.getBoundingClientRect().bottom>readingRoot.getBoundingClientRect().bottom-32)
        readingRoot.scrollTop=Math.max(0,selected.getBoundingClientRect().top-readingRoot.getBoundingClientRect().top-26);
    }
    if(panel==='text'&&chapter&&!(fromStart&&fullPage)){
      const current=readingRoot?.querySelector<HTMLElement>('mark[data-excerpt]')??readingRoot?.querySelector<HTMLElement>('mark')??(allText?readingRoot?.querySelector<HTMLElement>('[data-current="true"]'):null);
      if(current&&readingRoot)readingRoot.scrollTop=Math.max(0,current.getBoundingClientRect().top-readingRoot.getBoundingClientRect().top-65);
    }
  },[sourceIndex,panel,chapter,allText,take,node,fromStart,fullPage,finale]);
  const prevBeat=()=>index?jump(index-1):previous?.();
  const nextBeat=()=>index<clip.beats.length-1?jump(index+1):next?.();
  useEffect(()=>{
    const key=(e:globalThis.KeyboardEvent)=>{
      if(blocked||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.target instanceof Element&&(e.target.closest('dialog:not(.replay)')||e.target.closest('input,select,textarea,[contenteditable]')))return;
      if(e.key==='ArrowLeft'){e.preventDefault();if(fullPage){if(prior)turnPage(prior)}else prevBeat()}
      else if(e.key==='ArrowRight'){e.preventDefault();if(fullPage){if(following)turnPage(following)}else nextBeat()}
      else if(e.code==='Space'&&!(e.target as HTMLElement)?.closest('button,a,summary')){e.preventDefault();toggle()}
    };
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  const title=option?.title??scene.title;
  const location=placeForBeat(scene,beat).location;
  const caption=cut?.text??beat.text;
  const leaf={title,heading:(episode?'推演回放':option?'如果 · 虚构试演':chapterLabel(scene.chapter))+' · '+location,
    line:subtitles?caption:undefined,still};
  const speakers=(cut?.actors??beat.actors).filter(a=>a.cue==='talk').map(a=>a.id);
  const line=beat.highlight&&chapter?.paragraphs[beat.highlight.paragraphId]?.slice(beat.highlight.start,beat.highlight.end);
  const wording=panel==='text'&&line&&line.length<=64?line:caption;
  const phrases=useMemo(()=>subtitlePhrases(wording,compact?18:25),[wording,compact]);
  const cards=(option?[...new Set(option.beats.flatMap(b=>b.actors.map(a=>a.id)))]:cut?cut.actors.map(a=>a.id):scene.characterIds).filter(id=>id!==unseen?.id).map(person).filter(p=>!!p);
  const prevLabel=run?'上一处':index?'上一镜':'上一场';
  const nextLabel=run?'下一处':index===clip.beats.length-1?'下一场':'下一镜';
  const tab=(label:string,mode:typeof panel)=><button aria-pressed={panel===mode} onClick={()=>{change(mode);if(mode!=='action')clock.setPlay(false)}}>{label}</button>;
  return <div inert={blocked} className={'replay-main'+(focus&&stage?' replay-focus':'')+(reading?' replay-reading':'')} data-scene={scene.id} data-variation={option?.id} data-current-beat={beat.id} data-side={side}>
    <section className="replay-film" aria-label="回放画面">
      <div className="replay-projection">
        {stage&&plan?<RenderGuard onFailure={()=>{disableStage(true);focusStage(false)}} fallback={<div className="stage-notice" role="alert">三维组件未能载入。请切到阅读继续。</div>}><Suspense fallback={<StageLeaf {...leaf}/>}>
          <Playhouse opening={<StageLeaf {...leaf} building/>} score={plan} inscription={inscription} phase={clock.phase} playing={clock.playing} still={still} lens={actualLens} onReady={reportStage} onInterruption={interrupt}/>
        </Suspense></RenderGuard>:<div className="folio">
          <div className="folio-leaf">
            <span>{episode?'推演正文':option?'如果 · 虚构试演':'第 '+scene.chapter+' 回'}</span><h2>{title}</h2>
            <p>{caption}</p><small>{reading?'专注阅读':brokenChunk?'三维组件未能载入 · 继续阅读':stageUnavailable()?'图文分镜 · 当前设备无法显示三维演出':'图文转场 · 未设三维镜头'}</small>
          </div>
        </div>}
        <div aria-hidden="true" className="frame-edge"/>
        <div className="stage-topline">
          {option&&fork?<TrialLocation fork={fork} option={option} index={index} offset={()=>(still&&plan?stillPhase(plan):clock.phase.current)*beat.durationMs}/>:<GardenLink path={path} scene={scene} index={sourceIndex} offset={()=>(still&&plan?stillPhase(plan):clock.phase.current)*beat.durationMs} side={side} label={sides&&side?sides[side==='inner'?1:0]+' · '+location:location}/>}
          {(stage||wasOnStage)&&<div className="stage-options" style={stage?undefined:{display:'none'}}>
            <button aria-label="演出字幕" title={subtitles?'关闭字幕':'显示字幕'} aria-pressed={subtitles} className="replay-icon" onClick={()=>showSubtitles(on=>!on)}><Captions size={18}/></button>
            <StageSoundButton args={{plan:stage?plan:null,clock,still}}/>
            <button className="replay-icon" aria-label={focus?'退出大画面':'大画面'} onClick={()=>focusStage(!focus)}>{focus?<Minimize2 size={17}/>:<Expand size={17}/>}</button></div>}
        </div>
        {stage&&subtitles&&<div className="stage-caption" aria-live="polite" aria-atomic="true">
          <span>{subtitleAt(phrases,at.fraction)}</span>
        </div>}
      </div>
      <div className="replay-controls">
        <div className="track-line">
          <small>{formatTime(at.time)}</small>
          <div className="track-bar">
            <input type="range" min={0} max={track.duration} step={1} value={Math.round(at.time)} aria-label="回放进度" aria-valuetext={formatTime(at.time)}
              onKeyDown={e=>{
                if(e.ctrlKey||e.altKey||e.metaKey)return;
                const sign=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0;
                if(!sign)return;
                e.preventDefault();
                seek(at.time+(e.shiftKey?5000:500)*sign);
              }} onChange={e=>seek(Number(e.target.value))}
              style={{backgroundSize:(100*at.time/track.duration)+'% 4px,100% 4px'}}/>
            {track.starts.slice(1).map(t=><i aria-hidden="true" key={t} style={{left:(100*t/track.duration)+'%'}}/>)}
          </div>
          <small>{formatTime(track.duration)}</small>
        </div>
        <div className="track-actions">
          <div>
            <button className="replay-icon" disabled={!index&&!previous} aria-label={prevLabel} title={prevLabel} onClick={prevBeat}><ChevronLeft size={20}/></button>
            <button className="replay-icon go-play" onClick={toggle} aria-label={at.done?'重播':clock.play?'暂停':'播放'}>
              {at.done?<RotateCcw size={19}/>:clock.play?<Pause size={19} fill="currentColor"/>:<Play size={19} fill="currentColor"/>}
            </button>
            <button className="replay-icon" disabled={index===clip.beats.length-1&&!next} aria-label={nextLabel} title={nextLabel} onClick={nextBeat}><ChevronRight size={20}/></button>
          </div>
          <div className="track-settings">
            <select aria-label="回放速度" value={clock.rate} onChange={e=>clock.setRate(Number(e.target.value))}>
              {[.5,1,1.5,2].map(r=><option value={r} key={r}>{r}×</option>)}
            </select>
            {stage&&<><select aria-label="拍摄视角" value={side??actualLens} onChange={e=>chooseAngle(e.target.value)}>
              <option value="director">分镜</option><option value="wide">全景</option>
              {allowPortrait&&<option value="portrait">{scene.id==='original80.051.revisit'?'手部':'人物'}</option>}
              {sides&&<><option value="outer">{sides[0]}</option><option value="inner">{sides[1]}</option></>}
            </select>
            <button className="replay-icon still" title="减弱动态" aria-label="减弱动态" aria-pressed={still} onClick={()=>reduce(!still)}><Feather size={17}/></button></>}
          </div>
        </div>
      </div>
    </section>
    <aside className="playbill" data-panel={panel} aria-label="场次信息">
      <div className="bill-title">
        <div><small>{episode?'已存故事 · 回放':option?'如果 · '+scene.title:edition(scene)+'　／　第 '+scene.chapter+' 回'}</small>
          <h2>{title}</h2></div>
        <span className="shot-count">{sourceIndex+1} <span>/</span> {option?option.beats.length:scene.beats.length} 镜</span>
      </div>
      <div className="replay-tabs bill-tabs">
        {tab('分镜','action')}{tab(episode?'正文':option?'台本':'原文','text')}{tab('人物','cast')}
        {fork&&tab('如果','choices')}
      </div>
      {sides&&stage&&panel!=='choices'&&(!compact||panel==='action')&&<div className="viewpoint-options" role="group" aria-label="留在哪一侧">
        <Eye size={15}/><button onClick={()=>chooseAngle('director')} aria-pressed={!side}>随分镜</button>
        {(['outer','inner'] as const).map((option,i)=><button key={option} onClick={()=>chooseAngle(option)} aria-pressed={side===option}>留在{sides[i]}</button>)}
      </div>}
      {panel==='action'&&<>
      {!side&&run&&node&&<div className="thread-info">
        <button onClick={()=>open({view:'motifs',motifId:run.motif.id})}>{run.motif.title} · {run.motif.kind==='object'?'物件去向':'意象对读'}</button>
        <button onClick={()=>fullScene(sourceIndex,at.done?0:Math.round(clock.phase.current*beat.durationMs))}>看整场</button>
      </div>}
      {!cut&&!run&&!episode&&!option&&(returnTo?
        <button className="thread-restore" onClick={()=>follow(returnTo,
          returnTo.motif.nodes[returnTo.position].beatId===beat.id&&!at.done?Math.round(clock.phase.current*beat.durationMs):0)}>
          回到追看 · {returnTo.motif.title}<ArrowRight size={14}/>
        </button>:
        <StoryLinks sceneId={scene.id} trails={data.trails} active={directory.trail} filtered={filtered} select={switchTrail} next={nextTitle} go={next}/>)}
      </>}
      <div className="bill-scroll" ref={scroll}>
        {panel==='choices'&&<Choices {...{fork,option,tryTake}}/>}
        {panel==='action'&&<>
          {option&&fork&&at.done&&<section className="witness trial-finale" aria-label="试演落幕">
            <h3>这一种回应 · {option.title}</h3><p>{option.result}</p>
            {!blocked&&<TrialEcho fork={fork} option={option}/>}
          </section>}
          {!side&&node&&<p className="motif-note">{node.note}</p>}
          <ol className="beat-list">
            {clip.beats.map((b,i)=><li key={b.id}>
              <button aria-current={i===index?'step':undefined} onClick={()=>{jump(i);clock.setPlay(false)}}>
                <small>{String(run?sourceIndex+1:i+1).padStart(2,'0')}</small><span>{side?b.sides?.[side].text:previewLine(b,unseen)}</span>
              </button>
            </li>)}
          </ol>
          {cut&&<section className="witness">
            <h3><Eye size={15}/>从这一侧看</h3><p>{cut.knowledge}</p>
          </section>}
          {stage&&plan&&!!plan.visible.length&&<div className="shot-people" aria-label="本镜人物">
            {plan.visible.map(a=><button key={a.id} disabled={!!episode} onClick={()=>see(a.id)}>
              {speakers.includes(a.id)&&<span>说话</span>}{name(a.id)}
            </button>)}
          </div>}
          {!side&&!option&&!episode&&!run&&<StoryDoors sceneId={scene.id} chapter={scene.chapter} pause={()=>clock.setPlay(false)}/>}
          {!cut&&!run&&!!relatedObjects?.length&&<div className="next-object">
            {relatedObjects.map(m=><button key={m.id} onClick={()=>open({view:'motifs',motifId:m.id})}>
              循物追看 · {m.title}<ChevronRight size={14}/></button>)}</div>}
          {!cut&&!!beat.observations.length&&<section className="witness">
            <h3><Eye size={15}/>此刻谁知道</h3>
            {beat.observations.map((o,i)=><p key={i}><strong>{name(o.by)} · {observationNames[o.kind]}</strong>{o.text}</p>)}
          </section>}
          {!cut&&!!beat.voices.length&&<p className="stage-note">画外声 · {names(beat.voices)}（字幕）</p>}
          {!!plan?.away.length&&<p className="stage-note">本镜未入画 · {names(plan.away)}</p>}
          {stage&&compact&&!cut&&beat.actors.length>3&&<button className="cast-size" type="button" onClick={()=>{
            chooseCast({id:scene.id,take,all:smallGroup});setPlay(false);ready('');
          }}>{smallGroup?'显示本镜全部 '+beat.actors.length+' 人':'只看主要三人'}</button>}
          <details className="director-note"><summary><Info size={14}/>取景说明</summary>
            <p>{location} · {episode?'按已存行动布置':option?'沿用原场地点，情节另拟':locationNames[scene.certainty]}</p>
            <p>{cut?'镜头留在同一侧。切换视角沿用此刻进度，原文保留完整叙述。':beat.direction}</p>
            <p>{episode?'虚构情节，重看不结算。':option?'本段对白和动作均为虚构，未写入原著或推演存档。':'分镜文字为意译。走位、布景、灯光和机位为艺术设计。'}</p>
          </details>
        </>}
        {panel==='text'&&<div className="replay-text">
          {option?<><h3>虚构台本 · {title}</h3>
            {option.beats.map(b=><p key={b.id} data-current={b.id===beat.id}>{b.id===beat.id?<mark>{b.text}</mark>:b.text}</p>)}
            <p className="stage-note">另拟对白与调度。回到原著可读对应的校本段落。</p>
          </>:loadFailed?<div role="alert"><p>没有取得对应版本的正文。</p><button onClick={()=>{fail(false);reload(x=>x+1)}}>重读原文</button></div>:
            !chapter?<p>正在核对正文…</p>:<>
              <h3>{chapter.title}</h3>
              {!episode&&allText&&<div className="chapter-coverage">
                全回 {Object.keys(chapter.paragraphs).length} 段 · 选演 {coverage.scenes} 场 {coverage.shots} 镜
                <span>取材 {coverage.cited} 段，其中 {coverage.marked} 段可点播。</span>
              </div>}
              {!episode&&<div className="text-mode">
                <span>点下划线看演出 · 保留底本字形</span>
                <button onClick={()=>showAll(v=>!v)}>{allText?'只看本镜':'展开全回'}</button>
              </div>}
              {(allText?Object.keys(chapter.paragraphs):beat.paragraphIds).map(pid=>
                <p key={pid} data-current={currentIds.has(pid)}>
                  <small>{episode?'本段':('第 '+sourceNumber(pid)+' 段')}</small>
                  {!episode?<Passage excerpt={reading&&index===start&&excerpt?.paragraphId===pid?excerpt:undefined} text={chapter.paragraphs[pid]??''} spans={lines.get(pid)} current={scene.id+'/'+beat.id} play={playLine}/>:
                  beat.highlight?.paragraphId===pid&&chapter.paragraphs[pid]?<>
                    {chapter.paragraphs[pid].slice(0,beat.highlight.start)}
                    <mark>{chapter.paragraphs[pid].slice(beat.highlight.start,beat.highlight.end)}</mark>
                    {chapter.paragraphs[pid].slice(beat.highlight.end)}
                  </>:chapter.paragraphs[pid]}
                </p>)}
            </>}
        </div>}
        {panel==='cast'&&<>
          <h3>本场人物</h3><div className="role-list">
            {cut&&!cards.length&&<p className="stage-note">这一侧无人入画。</p>}
            {unseen&&beat.voices.includes(unseen.id)&&<p className="stage-note">{unseen.label} · 只闻其声</p>}
            {cards.map(c=><button key={c.id} disabled={!!episode} onClick={()=>see(c.id)}>
              <Portrait person={c}/><span>{c.name}
                <small>{plan?.visible.some(a=>a.id===c.id)?'本镜入画':beat.voices.includes(c.id)?'本镜画外声':beat.actors.some(a=>a.id===c.id)?'本镜人物':'本场其他时刻'}</small>
              </span>{!episode&&<ChevronRight size={16}/>}
            </button>)}</div>
          {!option&&!!scene.mentionedIds.length&&<><h3>仅被提及</h3><p className="stage-note">{names(scene.mentionedIds)}</p></>}
        </>}
      </div>
      {fullPage?<div className="bill-footer">
        <button disabled={!prior} onClick={()=>turnPage(prior)}><ArrowLeft size={15}/>上一回</button>
        <button aria-label="打开回放目录" onClick={()=>open({view:'scenes'})}>{pageIndex+1} / {pages.length} 回</button>
        <button disabled={!following} onClick={()=>turnPage(following)}>下一回<ArrowRight size={15}/></button>
      </div>:option?<div className="bill-footer choice-footer">
        <button onClick={()=>tryTake()}><ArrowLeft size={15}/>回到原著</button>
        {at.done&&fork&&panel==='action'?fork.options.filter(o=>o!==option).map(o=>
          <button key={o.id} onClick={()=>tryTake(o)}>换看「{o.title}」<ChevronRight size={15}/></button>):
          <button onClick={()=>{change('choices');clock.setPlay(false)}}>换个如果<ChevronRight size={15}/></button>}
      </div>:count>0&&<div className="bill-footer">
        <button disabled={!previous} onClick={previous}><ArrowLeft size={15}/>{run?'上一处':'上一场'}</button>
        <button aria-label="打开回放目录" onClick={()=>open(run?{view:'motifs',motifId:run.motif.id}:directory)}>{which} / {count}</button>
        <button aria-pressed={continuous} aria-label="连续播放" title={run?'接着看物件的下一处':'本场演完，接着看下一场'} onClick={()=>setContinuous(!continuous)}>连播</button>
        <button disabled={!next} onClick={next}>{run?'下一处':'下一场'}<ArrowRight size={15}/></button>
      </div>}
    </aside>
  </div>;
}
