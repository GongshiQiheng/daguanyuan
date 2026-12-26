import {ArrowRight,ChevronLeft,ChevronRight,LocateFixed,Pause,Play,RotateCcw,Volume2,VolumeX,X} from 'lucide-react';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useStore} from 'zustand';
import {allowedRepertory,fetchRepertory,formatTime} from '../repertory/reading';
import {courtProgram,type CourtProgram} from '../repertory/courtProgram';
import {placementFor} from '../scene/sitePlacements';
import type {Performance} from '../repertory/director';
import {continueCourt,nextAtSite,siteTitles,leaveCourt,liveShot,shotKey,useCourt,type SiteSession,type SiteShot} from '../repertory/court';
import {revisit,useReplay} from '../repertory/navigation';
import {useTimeline} from '../repertory/useTimeline';
import {useNextStage} from '../repertory/resources';
import {courtAssets} from '../scene/courtAssets';
import {useStageAudio,useStageSound,type StageSound} from '../repertory/sound';
import {stagePhase} from '../repertory/stagePhase';
import {useGarden} from '../state/store';
import {playAtSite,routePosition,useVisit} from '../journey/visit';
import ReplyEnding,{backToDoor} from '../repertory/ReplyEnding';
import {TrialEcho} from '../repertory/TrialEcho';
import {fictionCue} from '../repertory/fictionCue';
import {showChoice} from '../journey/StoryBridge';
import FieldNote from '../journey/FieldNote';
import './court.css';

export function useCourtPlayback(session:SiteSession,first:Performance,run?:CourtProgram,guessing=false){
  const blocked=useReplay(s=>!!s.request);
  const canvas=useCourt(s=>s.canvas);
  const graphics=canvas.status;
  const [still,freeze]=useState(()=>!useGarden.getState().motion&&!session.paused);
  const [revision,revise]=useState(0),[failed,fail]=useState<'script'|'actor'|null>(null),[mounted,show]=useState('');
  const clip=useMemo(()=>({id:first.scene.id,beats:run?.scores.map(s=>s.beat)??[first.beat],
    cueIds:run?.scores.map(s=>s.id)}),[first,run]);
  const clock=useTimeline(clip,run?.start??0,blocked||guessing||!!failed||graphics!=='ready',!session.paused&&!still,0,'',session.offset,'controls');
  const score=run?.scores[clock.at.index]??first;
  const shot=run?.shots[clock.at.index]??session.shot;
  const loaded=graphics==='ready'&&mounted===score.id&&!failed;
  const {at,ready,phase,playing,setPlay}=clock;
  const assets=useMemo(()=>courtAssets(score,shot),[score,shot]);
  const next=useMemo(()=>{
    const upcoming=run?.shots[at.index+1];
    if(!run||!upcoming||upcoming.sceneId!==shot.sceneId||upcoming.fiction?.optionId!==shot.fiction?.optionId)return;
    return courtAssets(run.scores[at.index+1],upcoming);
  },[run,shot,at.index]);
  useNextStage(assets,next,loaded&&playing&&!clock.reviewing);
  const stage=useMemo(()=>stagePhase(score,phase,still),[phase,score,still]);
  const report=useCallback((ok:boolean)=>{
    // An abandoned R3F root may unmount after the new cast is ready.
    if(canvas.status!=='ready'||useCourt.getState().canvas!==canvas)return;
    if(ok&&useCourt.getState().cast?.score.id!==score.id)return;
    const next=ok?score.id:'';
    show(active=>ok||active===score.id?next:active);
    ready(active=>ok||active===score.id?next:active);
  },[score.id,ready,canvas]);
  const error=useCallback((cause?:'script')=>{
    if(canvas.status!=='ready'||useCourt.getState().canvas!==canvas)return;
    fail(cause??'actor');setPlay(false);report(false);
  },[canvas,report,setPlay]);
  const seconds=playing?0:at.time;
  const {seek}=clock;
  const seekFrame=useCallback((ms:number,next:SiteShot)=>{
    const index=run?run.shots.findIndex(s=>shotKey(s)===shotKey(next)):0;
    if(index<0)return;
    freeze(false);fail(null);seek(clock.track.starts[index]+ms);
  },[seek,run,clock.track]);
  useLayoutEffect(()=>{
    if(useCourt.getState().session!==session)return;
    const {night,season}=placementFor(shot);
    useGarden.setState({timeOfDay:night?'night':'day',season});
  },[shot,session]);
  // A stable score and mutable phase bridge the DOM and the existing R3F root.
  // Scrubbing invalidates a single frame. No second render context is mounted.
  useLayoutEffect(()=>{
    if(useCourt.getState().session===session)useCourt.setState({cast:{
      shot,score,phase:stage,still,playing,onStage:loaded,paint:seconds,revision,report,fail:error,seek:seekFrame
    }});
  },[shot,score,session,stage,still,playing,loaded,seconds,revision,report,error,seekFrame]);
  const retry=()=>{fail(null);revise(r=>r+1)};
  return {clock,shot,score,graphics,stage,revision,loaded,failed,retry,still,freeze};
}

function CourtProgress({clock,frozen,loaded,label,scrub}:{
  clock:ReturnType<typeof useTimeline>;frozen?:number;loaded:boolean;label?:string;scrub:(ms:number)=>void;
}){
  const value=useStore(clock.progress,ms=>frozen??Math.round(ms));
  const placeholder=frozen!==undefined?'静帧':formatTime(value)+' / '+formatTime(clock.track.duration);
  return <>
    <input type="range" min="0" max={clock.track.duration} step="1" value={value}
      disabled={!loaded} aria-label="园中演出进度" aria-valuetext={label?label+'，'+placeholder:placeholder}
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();scrub((frozen??Math.round(clock.currentTime()))+(e.key==='ArrowRight'?500:-500));
      }}} onChange={e=>scrub(+e.target.value)}/>
    <small>{placeholder}</small>
  </>;
}

type Options={sound:StageSound;caption:boolean;toggleCaption:()=>void};
function Scene({session,run,sound,caption,toggleCaption}:Options&{session:SiteSession;run:CourtProgram}){
  const [guessing,cover]=useState(()=>{
    const {guessFirst,ledger}=useVisit.getState();
    const first=session.shot;
    const entry=routePosition(first.sceneId);
    return !!guessFirst&&!run.fiction&&!!session.volume&&session.volume===entry?.volume.id&&
      !ledger.solved.includes(first.sceneId)&&!session.offset;
  });
  const {clock,shot,score,graphics,stage,revision,loaded,failed,retry,still,freeze}=useCourtPlayback(session,run.scores[run.start],run,guessing);
  const {at,playing,setPlay,toggle,seek}=clock;
  useStageAudio(sound,score,clock,still);
  const limit=useGarden(s=>s.spoilerLimit);
  const trial=run.fiction,reply=run.reply;
  const other=trial?.fork.options.find(o=>o!==trial.option);
  const parallel=trial&&other&&fictionCue(trial.fork,other);
  const part=!trial&&!reply&&session.volume&&routePosition(shot.sceneId);
  const journey=part&&session.volume===part.volume.id?part:undefined;
  const solved=useVisit(s=>s.ledger.solved.includes(shot.sceneId));
  const covered=journey&&!solved&&journey.step.curtain;
  const next=!trial&&!reply&&!journey&&loaded&&at.done?nextAtSite(shot,limit):undefined;
  const play=()=>{freeze(false);toggle()};
  const scrub=(n:number)=>{freeze(false);seek(n)};
  const button=at.done?'重播':clock.play?'暂停':'播放';
  const frozen=still?Math.round(clock.track.starts[at.index]+stage.current*score.beat.durationMs):undefined;
  const many=run.shots.length>1;
  const advance=(i:number)=>{
    if(!run.shots[i])return;
    if(failed)retry();
    freeze(false);clock.jump(i);
  };
  useEffect(()=>{
    if(!loaded)return;
    const keyboard=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||useReplay.getState().request||
         (event.target instanceof Element&&event.target.closest('input,dialog,textarea,select,[contenteditable=true]')))return;
      const key=event.key.toLowerCase();
      if(key===' '&&!(event.target instanceof Element&&event.target.closest('button,a,summary'))){
        event.preventDefault();
        if(!event.repeat)play();
      }else if(key==='arrowleft'||key==='arrowright'){
        event.preventDefault();scrub((frozen??Math.round(clock.currentTime()))+(key==='arrowleft'?-1500:1500));
      }
    };
    window.addEventListener('keydown',keyboard);
    return ()=>window.removeEventListener('keydown',keyboard);
  });
  return <>
    {journey&&<FieldNote key={journey.step.sceneId} sequence={journey} run={run} ready={loaded&&!failed&&graphics==='ready'} done={at.done}
      guessing={guessing} revealScene={()=>cover(false)} playing={clock.play} pause={()=>setPlay(false)} resume={()=>setPlay(true)}
      recall={i=>{freeze(false);clock.review(i);}}/>}
    <div className="court-tools">
      {many&&<div className="court-cuts">
        <button aria-label="园中上一镜" title={covered?'上一镜':run.shots[at.index-1]?.label} disabled={!at.index} onClick={()=>advance(at.index-1)}><ChevronLeft size={15}/></button>
        <small>{at.index+1} / {run.shots.length}</small>
        <button aria-label="园中下一镜" title={covered?'下一镜':run.shots[at.index+1]?.label} disabled={at.index===run.shots.length-1} onClick={()=>advance(at.index+1)}><ChevronRight size={15}/></button>
      </div>}
      <button aria-label="镜头复位" title="镜头复位" onClick={()=>useCourt.setState(s=>({center:s.center+1}))}><LocateFixed size={18}/></button>
      <button aria-label="园中字幕" aria-pressed={caption} onClick={toggleCaption}>字</button>
      {sound.supported&&<button aria-label="园中音效" aria-pressed={sound.enabled} onClick={sound.toggle}>
        {sound.enabled?<Volume2 size={18}/>:<VolumeX size={18}/>}
      </button>}
    </div>
    <div className="court-transport" data-ready={loaded} data-playing={playing}>
      {graphics!=='ready'?<div className="court-note" role="status">{graphics==='lost'?'演出已暂停，等待恢复园景。':'此设备无法显示园中演出，可点「'+(reply?'重选':trial?'换个如果':'看全场')+'」阅读分镜。'}</div>:
        failed?<div className="court-note" role="alert">
          {failed==='script'?(revision?'演出组件加载失败，请联网后刷新页面。':'演出组件未能载入，请检查网络。'):'造型未能载入。'}
          <button onClick={retry}>重试此镜</button>
        </div>:
        !loaded?<div className="court-note" role="status">正在布置园景和人物…</div>:
        caption&&!guessing&&!(journey&&at.done)&&!((trial||reply)&&at.done)&&<p>{score.beat.text}</p>}
      {reply&&at.done&&loaded&&!failed&&graphics==='ready'&&<ReplyEnding reply={reply}/>}
      {trial&&at.done&&loaded&&<section className="trial-ending" aria-label="试演落幕">
        <strong>这一种回应 · {trial.option.title}</strong>
        <p>{trial.option.result}</p>
        {!failed&&graphics==='ready'&&<TrialEcho fork={trial.fork} option={trial.option}/>}
        <footer>
          {parallel&&<button onClick={()=>playAtSite(parallel)}>换看「{parallel.label}」</button>}
          <button onClick={()=>playAtSite(trial.resume)}>接看原著<ArrowRight size={15}/></button>
        </footer>
      </section>}
      {next&&<button className="court-next" onClick={()=>continueCourt(session)}>
        <small>下一场</small>
        <span>{next.chapter>80?'程高续回 · ':''}第 {next.chapter} 回 · {siteTitles[next.sceneId]??next.label}</span>
        <ArrowRight size={16}/>
      </button>}
      <div>
        <button disabled={!loaded} aria-label={button} onClick={play}>
          {at.done?<RotateCcw size={18}/>:clock.play?<Pause size={18}/>:<Play size={18}/>}
        </button>
        <CourtProgress clock={clock} frozen={frozen} loaded={loaded} label={many?covered||shot.label:undefined} scrub={scrub}/>
        {reply?<button className="court-full" onClick={()=>{setPlay(false);backToDoor(reply);}}>重选<ArrowRight size={15}/></button>:
        trial?<button className="court-full" onClick={()=>{setPlay(false);showChoice(trial.fork);}}>换个如果<ArrowRight size={15}/></button>:
        <button className="court-full" onClick={()=>{
          setPlay(false);
          const page=useCourt.getState().stop;
          const path=page?.sceneId===shot.sceneId?page.path:undefined;
          revisit({shot:{sceneId:shot.sceneId,beatId:shot.beatId},
             path:path?.kind==='motif'?{...path,whole:true}:path,
             offsetMs:at.done||failed?0:Math.round(stage.current*score.beat.durationMs)});
        }}>看全场<ArrowRight size={15}/></button>}
      </div>
    </div>
  </>;
}

export default function CourtPerformance({session}:{session:SiteSession}){
  const sound=useStageSound();
  const [caption,labels]=useState(true);
  return <Programme key={session.serial} session={session}
    sound={sound} caption={caption} toggleCaption={()=>labels(!caption)}/>;
}

function Programme({session,...options}:Options&{session:SiteSession}){
  const entry=session.shot,limit=useGarden(s=>s.spoilerLimit);
  const shot=useCourt(liveShot)??entry;
  const place=useGarden(s=>s.data?.places.find(p=>p.id===entry.placeId));
  const [loaded,show]=useState<CourtProgram|null>(null),[failed,fail]=useState(false);
  const solved=useVisit(s=>s.ledger.solved.includes(shot.sceneId));
  const title=!solved&&session.volume&&!shot.fiction&&routePosition(shot.sceneId)?.step.curtain;
  const theatre=useRef<HTMLElement>(null);
  useLayoutEffect(()=>theatre.current?.focus({preventScroll:true}),[]);
  useEffect(()=>{
    if(limit!==null&&entry.chapter>limit){leaveCourt();return}
    if(failed)return;
    const task=new AbortController();
    fetchRepertory(task.signal).then(catalogue=>{
      if(task.signal.aborted)return;
      const data=allowedRepertory(catalogue,limit);
      show(courtProgram(data,entry));
    }).catch(()=>{if(!task.signal.aborted)fail(true)});
    return()=>task.abort();
  },[entry,limit,failed]);
  return <section ref={theatre} tabIndex={-1} className={'court-performance'+(entry.fiction?' in-trial':session.volume?' in-volume':'')} data-shot={shotKey(shot)} aria-label="园中看戏">
    <div className="court-heading">
      <button aria-label="返回院落" onClick={leaveCourt}><X size={20}/></button>
      <div><h2>{title||shot.label}</h2><small>{place?.name} · 第 {shot.chapter} 回<span>{shot.fiction?.reply?'虚构串演 · 全段另拟':shot.fiction?'虚构试演':shot.chapter>80?'程高续回':'园中编排'}</span></small></div>
    </div>
    {loaded?<Scene {...options} session={session} run={loaded}/>:<div className="court-transport">
      {failed?<div className="court-note" role="alert">剧目暂未打开。<button onClick={()=>fail(false)}>重试</button></div>:
      <div className="court-note" role="status">正在翻开第 {shot.chapter} 回…</div>}
    </div>}
  </section>;
}
