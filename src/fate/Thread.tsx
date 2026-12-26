import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useStore} from 'zustand';
import {ArrowRight,BookOpen,ChevronLeft,CircleHelp,Eye,Feather,FastForward,LocateFixed,Pause,Play,RotateCcw,ScrollText,Volume2,VolumeX} from 'lucide-react';
import {slowArrival} from '../loading/arrival';
import {useGarden} from '../state/store';
import {useCourtPlayback} from '../panels/CourtPerformance';
import {allowedRepertory,fetchRepertory,formatTime} from '../repertory/reading';
import {chapterLabel} from '../repertory/chapter';
import type {Repertory} from '../repertory/data';
import {useStageSound,useStageAudio,type StageSound} from '../repertory/sound';
import {enterCourt,leaveCourt,useCourt,type SiteSession} from '../repertory/court';
import {RenderGuard} from '../repertory/RenderGuard';
import type {useTimeline} from '../repertory/useTimeline';
import {closeThread} from './entry';
import {useHistoryPage,noteProgress} from './history';
import {advance,lastAllowedTurn,pauseLater,belongs,chapters,mayRead,nextStep,options,type Progress} from './save';
import {answerAt,decisionAt,info,original,threadProgram,type Scripted} from './program';
import {LaterResponse,LaterNotes,LaterEnding,LaterEntry} from './Later';
import {guidedAction,paperTurn} from './guided';
import {turn,times,gone} from './sequel';
import {detail,laterProgram} from './laterProgram';
import {WitnessPins} from './Witness';
import Handle from './Handle';
import {Leaf,Notebook,Reading,Voices,type Sheet} from './Notebook';
import Ending,{Painting} from './Ending';
import Afterwalk from './Afterwalk';
import './thread.css';

type PageProps={page:Progress;open:(sheet:Sheet)=>void};
type PlayProps=PageProps&{script:Scripted;sound:StageSound;paper:()=>void;blocked:boolean};
type Clock=ReturnType<typeof useTimeline>;
const active=(page:Progress)=>page.later?.active?page.later:undefined;
const progressKey=(page:Progress)=>page.step+'/'+page.picks.join('/')+(active(page)?'/'+page.later!.step+'/'+page.later!.acts.join('/')+'/'+(page.later!.word??'')+'/'+(page.later!.looked?.join('/')??''):'');
const partOf=(page:Progress)=>page.later?.active?detail(page.later):info(page.step);
const choice=(page:Progress)=>page.later?.active?turn(page.later.step):belongs(page.step);
const actionLabel=(page:Progress)=>choice(page)||active(page)?.step==='witness'?'到选择处':'看下文';
const chapter=(page:Progress)=>page.later?.active?times[page.later.step]:chapters[page.step];
const isSeen=(page:Progress)=>active(page)?.seen??page.seen;
function saveView(page:Progress){
  if(!isSeen(page))noteProgress(page,page.later?.active?{...page,later:{...page.later,seen:true}}:{...page,seen:true});
}
const focus=()=>document.querySelector<HTMLElement>('.thread-screen')?.focus({preventScroll:true});
function ReadingLimit({chapter}:{chapter:number}){
  return <div className="thread-limit">
    <p>再往前是{chapterLabel(chapter)}，已超出你的阅读范围。进度留在这里。</p>
    <button onClick={closeThread}>返回园林</button>
  </div>;
}

function BeyondLimit({page,limit}:{page:Progress;limit:number}){
  const [asking,ask]=useState(false);
  const previous=lastAllowedTurn(page,limit);
  const late=!!active(page)&&mayRead(limit,page.step);
  return <div className="thread-wait">
    <p>上次进度已超出阅读范围。现在可以读到{chapterLabel(limit)}。</p>
    {previous&&(!late||active(previous))&&<button onClick={()=>ask(true)}>回到{chapterLabel(chapter(previous))}的选择</button>}
    {late&&<button onClick={()=>noteProgress(page,pauseLater(page))}>保留进度，回到海棠社</button>}
    <button onClick={closeThread}>保留进度，返回园林</button>
    {asking&&previous&&<Leaf title="回到先前的选择" close={()=>ask(false)}>
      <p>回到「{partOf(previous).title}」，后面的选择会重做。已收录的结局和推演存档会保留。</p>
      <div className="thread-row"><button onClick={()=>ask(false)}>先不改</button>
        <button className="thread-ink" onClick={()=>noteProgress(page,previous)}>回到当时</button></div>
    </Leaf>}
  </div>;
}

function Response({page,open,paper=false}:PageProps&{paper?:boolean}){
  const limit=useGarden(s=>s.spoilerLimit);
  if(page.later?.active)return <LaterResponse page={page}/>;
  const step=page.step,part=info(step);
  if(belongs(step)){
    const inspected=page.observed.includes(step);
    return <div className="thread-question">
      <div className="thread-ask"><h2>{part.task}</h2>
        <button onClick={()=>open('voices')}><Eye size={15}/>{inspected?'重读心声':'细看'+('object' in part?part.object:'')}</button>
      </div>
      {inspected&&'insight' in part&&<p className="thread-reflection">{part.insight}</p>}
      <div className="thread-answers">{options[step].map(key=>{
        const item=answerAt(step,key);
        return <button key={key} onClick={()=>noteProgress(page,advance(page,key))}>
          <span><b>{item.label}</b><small>{original(step,key)?'循原著':'另演'}</small></span>
          <span>{item.line}</span>
        </button>;
      })}</div>
    </div>;
  }
  const next=nextStep(page);
  const consequence=['threshold','ripples','answer','verse'].includes(step)?answerAt(decisionAt(page),page.picks.at(-1)!):undefined;
  return <div className="thread-reaction">
    {consequence&&<p>{consequence.effect}</p>}
    {step==='ink'&&<><p>题罢两方旧帕，夜已深了。回园能看帕上的诗，也可以赴诗社，看旧事如何重提。</p>
      <Afterwalk page={page} paper={paper}/></>}
    {next&&(!mayRead(limit,next)?<ReadingLimit chapter={chapters[next]}/>:
      <button className="thread-next" onClick={()=>noteProgress(page,advance(page))}>{part.task}<ArrowRight size={18}/></button>)}
  </div>;
}

function Meter({clock,seek}:{clock:Clock;seek:(n:number)=>void}){
  const ms=useStore(clock.progress,n=>Math.round(n)),duration=clock.track.duration;
  const time=formatTime(ms)+' / '+formatTime(duration);
  return <>
    <input aria-label="本段进度" type="range" min={0} max={duration} value={ms} step={1} aria-valuetext={time}
      onChange={e=>seek(+e.target.value)} onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(ms+(e.key==='ArrowLeft'?-1000:1000))}
      }}/>
    <small>{time}</small>
  </>;
}
function Waiting({page,open,paper,retry,failed,cut}:PageProps&{paper:()=>void;retry?:()=>void;failed?:boolean;cut?:boolean}){
  const [delayed,show]=useState(!!cut);
  useEffect(()=>{
    if(!cut)return;
    const id=setTimeout(()=>show(false),270);
    return ()=>clearTimeout(id);
  },[cut]);
  // A nominal 4G link may still be slow. Offer the lightweight path early
  // without starting the paper scene or marking it as visited.
  const [slow,warn]=useState(()=>page.step==='gate'&&!cut&&slowArrival());
  useEffect(()=>{
    if(slow)return;
    const id=setTimeout(()=>warn(true),2200);
    return ()=>clearTimeout(id);
  },[slow]);
  const part=partOf(page);
  if(delayed&&!failed)return null;
  return <div className="thread-wait" role={failed?'alert':'status'}>
    <small>{part.place} · {part.moment}</small><h2>{part.title}</h2>
    <p>{failed?'三维演出暂时中断，故事进度已保留。':part.tip}</p>
    {failed||slow?<div className="thread-wait-options">
      <div className="thread-row">
        {retry&&failed&&<button onClick={retry}>重试三维演出</button>}
        {!failed&&belongs(page.step)&&<button data-heart="" onClick={()=>open('voices')}>
          <Eye size={16}/>{page.observed.includes(page.step)?'重读心声':page.step==='gate'?'先听门里门外的心声':'先听两面心声'}
        </button>}
        <button onClick={paper}>改读图文，继续选择</button>
      </div>
      {!failed&&<small>三维演出准备中 · 两种玩法进度相通</small>}
    </div>:<i/>}
  </div>;
}

function Stage({page,open,script,sound,session,blocked,paper}:PlayProps&{session:SiteSession}){
  const {run,adapted}=script;
  const p=active(page);
  const seen=isSeen(page);
  const guide=useMemo(()=>guidedAction(page,run),[page,run]);
  const [manual,help]=useState(()=>!seen);
  const action=manual?guide.prompt:undefined;
  const mark=action?.at;
  const {clock,shot,score,loaded,graphics,failed,retry,still}=useCourtPlayback(session,run.scores[0],run,blocked,mark);
  useStageAudio(sound,score,clock,still);
  const part=partOf(page);
  const [waiting,wait]=useState(!seen&&'gesture' in part&&guide.resume===undefined);
  const {at,seek,toggle,track,setPlay}=clock;
  const restored=useRef(false);
  useLayoutEffect(()=>{
    if(restored.current)return;
    restored.current=true;
    if(seen)seek(track.duration);
    else if(guide.resume!==undefined){
      seek(guide.resume);
      if(!guide.prompt&&useGarden.getState().motion)setPlay(true);
    }
  },[seen,seek,track,guide,setPlay]);
  useEffect(()=>{
    if(at.done&&loaded)saveView(page);
  },[at.done,loaded,page]);
  const prompt=action&&!clock.play&&at.time>=action.at-.5&&at.time<=action.until+.5?action:undefined;
  function start(){
    if(prompt){
      const next=prompt.advance();
      if(next===page)help(false);
      else noteProgress(page,next);
    }
    wait(false);setPlay(true);focus();
  }
  function play(){if(prompt)start();else {wait(false);toggle()}}
  function move(n:number){help(false);wait(false);seek(n)}
  useEffect(()=>{
    const keyboard=(e:KeyboardEvent)=>{
      if(!loaded||blocked||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||
        document.querySelector('dialog[open]')||!(e.target instanceof Element)||e.target.closest('input,textarea,select,button,a'))return;
      if(e.code==='Space'||e.key==='Enter'&&(waiting||prompt)){
        e.preventDefault();
        if(!e.repeat)play();
      }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();move(clock.currentTime()+(e.key==='ArrowLeft'?-1500:1500));
      }
    };
    window.addEventListener('keydown',keyboard);
    return ()=>window.removeEventListener('keydown',keyboard);
  });
  if(!loaded)return <Waiting page={page} open={open} paper={paper} cut={at.index>0} failed={!!failed||graphics==='lost'} retry={failed?retry:undefined}/>;
  const done=at.done&&seen;
  const role=p?.step==='winter'?'怡红院 · 依居所推定':page.step==='gate'?'随黛玉来到门前':p?.step==='spring'&&gone(p)?'宝玉 · 园中借景':'此刻你是'+part.role;
  const pin=p?.step==='spring'&&!gone(p)?'gate':p?.step??page.step;
  const gesture=prompt?.label??('gesture' in part&&typeof part.gesture==='string'?part.gesture:'');
  const playName=at.done?'重看':clock.play?'暂停':'播放';
  return <>
    {done&&p?.step==='witness'&&<WitnessPins page={page} shot={shot}/>}
    {(waiting||prompt)&&<Handle key={gesture} point={prompt?.point(at.fraction)} hold={prompt} max={mark?Math.min(.68,mark/at.beat.durationMs*.91):undefined} step={pin} title={gesture} shot={shot} clock={clock} start={start}/>}
    <div className={'thread-band'+(done?' has-choice':'')+(waiting?' awaiting':'')}>
      <div className="thread-subtitle">
        {!done&&<>
          <small>{waiting?role:part.place} · {waiting?part.moment:adapted?'另演':'据原著演绎'}</small>
          <p aria-live="polite">{prompt?.line??(waiting?part.tip:score.beat.text)}</p>
        </>}
        {(waiting||prompt)&&<div className="thread-ready">
          <button className="thread-next" onClick={start}><Play size={15} fill="currentColor"/>{gesture}</button>
          {prompt?.skip?<button onClick={()=>{help(false);setPlay(true)}}>{prompt.skip}</button>:<span>{prompt?'轻点光圈':'轻点或拖动光圈'}</span>}
        </div>}
        {done&&<Response page={page} open={open}/>}
      </div>
      <div className="thread-transport">
        <button onClick={play} aria-label={playName} title={playName+' · 空格'}>
          {at.done?<RotateCcw size={17}/>:clock.play?<Pause size={18}/>:<Play size={17} fill="currentColor"/>}
        </button>
        <Meter clock={clock} seek={move}/>
        <button onClick={()=>clock.setRate(clock.rate===1?1.5:clock.rate===1.5?2:1)} aria-label={'播放速度 '+clock.rate+' 倍'}>{clock.rate}×</button>
        <button title="回到原镜位" aria-label="回到原镜位" onClick={()=>useCourt.setState(s=>({center:s.center+1}))}><LocateFixed size={17}/></button>
        {!done&&<button onClick={()=>move(track.duration)}>{actionLabel(page)}<FastForward size={14}/></button>}
      </div>
    </div>
  </>;
}

function PaperRing({label,knock}:{label:string;knock:()=>void}){
  return <button className="thread-knocker" onClick={knock}>
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="ring-copper" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#8e5522"/><stop offset=".3" stopColor="#ffdf89"/>
          <stop offset=".65" stopColor="#b67932"/><stop offset=".96" stopColor="#ffd992"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="#723123" stroke="#dbb884"/>
      <path d="M23 11v74M38 4v88M59 4v88M76 13v70" stroke="#3f1712" strokeOpacity=".6"/>
      <g stroke="url(#ring-copper)" fill="#59261a">
        <path d="M48 9l7 7h10v10l7 7-7 7v10H55l-7 7-7-7H31V40l-7-7 7-7V16h10Z" strokeWidth="2"/>
        <circle cx="48" cy="33" r="14" strokeWidth="3"/>
        <circle cx="48" cy="33" r="8" fill="url(#ring-copper)"/>
        <path d="M44 70h8v10h-8z" strokeWidth="2"/>
      </g>
      <g className="thread-brass">
        <circle cx="48" cy="59" r="20" stroke="#41170c" strokeWidth="9"/>
        <circle cx="48" cy="57" r="20" stroke="url(#ring-copper)" strokeWidth="5"/>
      </g>
      <path d="M48 32v9" stroke="#f2ca75" strokeWidth="6" strokeLinecap="round"/>
    </svg>
    {label}
  </button>;
}

function Paper({page,script,open,back}:PageProps&{script:Scripted;back?:()=>void}){
  const {shots}=script.run,part=partOf(page);
  const {scores,cue,line}=paperTurn(page,script.run);
  const act=()=>{
    const next=cue!.advance();
    if(next===page)saveView(page);
    else noteProgress(page,next);
  };
  useEffect(()=>{if(!cue)saveView(page)},[page,cue]);
  return <section className="thread-paper">
    <Painting place={shots[0].placeId} chapter={chapter(page)}/>
    <article>
      <small>图文游玩 / {script.adapted?'另演':'据原著演绎'}{script.passage.scene.certainty==='residency_inference'?' · 依居所推定':script.passage.scene.certainty==='unmodeled'?' · 园中借景':''}</small>
      <h2>{part.title}</h2><p>{part.tip}</p>
      {scores.map(s=><p key={s.id}>{s.beat.text}</p>)}
      {cue&&page.step==='gate'?<div className="thread-paper-knock">
        <p>{line}</p><PaperRing label={cue.label} knock={act}/>
      </div>:cue?<div className="thread-paper-action">
        <p role="status">{line}</p>
        <div className="thread-row">
          <button className="thread-ink" onClick={act}>{cue.label}<ArrowRight size={15}/></button>
          {cue.skip&&<button onClick={()=>saveView(page)}>{cue.skip}</button>}
        </div>
      </div>:isSeen(page)&&<Response page={page} open={open} paper/>}
      {back&&<button className="thread-back" onClick={back}>切回园中演出</button>}
    </article>
  </section>;
}

function Assemble(props:PlayProps&{onPaper:boolean;toggle:()=>void}){
  const {script,page,onPaper,open,toggle,paper}=props;
  const unavailable=useCourt(s=>s.canvas.status==='unavailable');
  const session=useCourt(s=>s.session);
  const first=script.run.shots[0];
  const [paused]=useState(()=>isSeen(page)||'gesture' in partOf(page)||!useGarden.getState().motion);
  useLayoutEffect(()=>{
    focus();
    if(unavailable||onPaper)return;
    const g=useGarden.getState();
    if(g.selectedPlaceId!==first.placeId)g.choosePlace(first.placeId);
    enterCourt(first,paused?0:undefined);
    const mine=useCourt.getState().session;
    return ()=>{if(mine?.shot===first&&mine===useCourt.getState().session)leaveCourt()};
  },[first,paused,unavailable,onPaper]);
  if(unavailable||onPaper)return <Paper page={page} script={script} open={open} back={!unavailable?toggle:undefined}/>;
  if(!session||session.shot!==first)return <Waiting page={page} open={open} paper={paper}/>;
  return <RenderGuard fallback={<Waiting page={page} open={open} failed paper={paper}/>}>
    <Stage {...props} session={session}/>
  </RenderGuard>;
}

function Scene({page,book,sound,onPaper,toggle}:{
  page:Progress;book:Repertory;sound:StageSound;onPaper:boolean;toggle:()=>void;
}){
  const limit=useGarden(s=>s.spoilerLimit);
  const [sheet,open]=useState<Sheet>();
  const close=()=>open(undefined);
  const p=active(page);
  const [script]=useState(()=>p?p.step==='end'?null:laterProgram(book,p,limit):page.step==='ending'?null:threadProgram(book,page,limit));
  const unavailable=useCourt(s=>s.canvas.status==='unavailable');
  const part=partOf(page);
  const inspect=belongs(page.step);
  useLayoutEffect(focus,[]);
  return <>
    <header className="thread-title">
      <button onClick={closeThread} title="返回园林" aria-label="返回园林"><ChevronLeft size={20}/><span>回园</span></button>
      <div><small>{p?'留一扇门':'一声叩门'} · {part.act}</small><b>{part.place} {part.title}</b></div>
      <nav aria-label="戏中操作">
        {script&&!unavailable&&!onPaper&&sound.supported&&<button aria-label={sound.enabled?'关环境声':'开环境声'} aria-pressed={sound.enabled} onClick={sound.toggle}>
          {sound.enabled?<Volume2 size={17}/>:<VolumeX size={17}/>}</button>}
        {inspect&&<button onClick={()=>open('voices')} aria-label="两面心声" title="两面心声"><Eye size={17}/><span>心声</span></button>}
        {script&&<button aria-label="对读原文" onClick={()=>open('source')}><BookOpen size={17}/><span>原文</span></button>}
        <button aria-label="前尘与重选" onClick={()=>open('book')}><ScrollText size={17}/><span>前尘</span></button>
        {script&&!unavailable&&<button aria-label="游玩方式" onClick={()=>open('continue')}><CircleHelp size={17}/></button>}
      </nav>
    </header>
    {script?<Assemble {...{page,script,sound,open,onPaper,toggle,blocked:!!sheet,paper:toggle}}/>:
      p?<LaterEnding page={page} paper={onPaper} open={()=>open('book')}/>:<Ending page={page} paper={onPaper} book={()=>open('book')} after={<LaterEntry page={page}/>}/>}
    {sheet&&<Leaf title={sheet==='book'?'前尘 · 重选':sheet==='source'?'对读原文':sheet==='voices'?'两面心声':'如何入戏'} close={close}>
      {sheet==='book'?p?<LaterNotes page={page} close={close}/>:<Notebook page={page} close={close}/>:sheet==='source'&&script?<Reading {...script}/>:
        sheet==='voices'?<Voices page={page} close={close}/>:<>
          <p>点一下光圈或拖动后松开，亲手起这一段戏。拖动画面可从不同方向看，准星能回到原镜位。</p>
          <p>按空格播放或暂停，方向键快进、回看。选「心声」听两个人怎样想，选「前尘」可以改答早先的问题。</p>
          <p>沿用原著的选择也含有拟写对白。随时可以对读正文。进度自动保存在当前浏览器。</p>
          <button className="thread-ink" onClick={()=>{close();toggle()}}>{onPaper?'回到三维演出':'切到图文游玩'}</button>
        </>}
    </Leaf>}
  </>;
}
export default function Thread({startOnPaper=false}:{startOnPaper?:boolean}){
  const page=useHistoryPage(s=>s.page),warning=useHistoryPage(s=>s.warning);
  const [paper,setPaper]=useState(startOnPaper);
  const [book,setBook]=useState<Repertory>();
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  const limit=useGarden(s=>s.spoilerLimit);
  const allowed=useMemo(()=>book&&allowedRepertory(book,limit),[book,limit]);
  const sound=useStageSound();
  useEffect(()=>{
    const job=new AbortController();
    fetchRepertory(job.signal).then(data=>{if(!job.signal.aborted)setBook(data)}).catch(()=>{if(!job.signal.aborted)fail(true)});
    return ()=>job.abort();
  },[attempt]);
  return <section className="thread-screen" aria-label="亲历一声叩门" tabIndex={-1} data-step={active(page)?.step??page.step}>
    {limit!==null&&chapter(page)>limit?<BeyondLimit page={page} limit={limit}/>:
      allowed?<Scene key={progressKey(page)+'/'+limit} page={page} book={allowed} sound={sound} onPaper={paper} toggle={()=>setPaper(v=>!v)}/>:
      <div className="thread-wait"><Feather size={22}/><h2>一声叩门</h2>
        {failed?<p role="alert">未能载入剧目。<button onClick={()=>{fail(false);retry(n=>n+1)}}>重试</button></p>:<p role="status">{paper?'正在翻开图文…':'正在翻开故事…'}</p>}
        {!failed&&<button data-paper="" onClick={()=>setPaper(v=>!v)}>{paper?'等三维演出':'先玩图文'}</button>}
        <button onClick={closeThread}>返回园林</button>
      </div>}
    {warning&&<div role="alert" className="thread-warning">{warning}</div>}
  </section>;
}
