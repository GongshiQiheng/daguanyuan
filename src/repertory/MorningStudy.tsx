import {lazy,Suspense,useCallback,useEffect,useMemo,useState} from 'react';
import {Pause,Play,RotateCcw,Volume2,VolumeX,X} from 'lucide-react';
import {useGarden} from '../state/store';
import {closeReplay} from './navigation';
import {morning,morningPlan,morningScript} from './morning';
import {useTimeline} from './useTimeline';
import {useStageAudio,useStageSound} from './sound';
import {formatTime} from './reading';
import type {Lens} from './staging';
import {RenderGuard} from './RenderGuard';
import './morning.css';

const Playhouse=lazy(()=>import('./Playhouse'));

/** No catalogue, journal, bookmark, or edition is opened by a garden visit. */
export function MorningStudy(){
  const [still,reduce]=useState(()=>!useGarden.getState().motion);
  const [detail,refine]=useState(false);
  const [lens,setLens]=useState<Lens>('director');
  const [failed,fail]=useState(false);
  const sound=useStageSound();
  const prefix=detail?'full:':'';
  const clock=useTimeline(morning,0,failed,!still,0,prefix);
  const {at,track,toggle,seek,setPlay,ready}=clock;
  const plan=useMemo(()=>morningPlan(at.beat,detail),[at.beat,detail]);
  const report=useCallback((id:string)=>ready(id?prefix+id:''),[ready,prefix]);
  const pause=useCallback(()=>setPlay(false),[setPlay]);
  useStageAudio(sound,plan,clock,still);
  const play=useCallback(()=>{if(still)reduce(false);toggle()},[still,toggle]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
      if(e.key===' '&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();play()}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();seek(at.time+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?5000:500));
      }
    };
    document.addEventListener('keydown',key);
    return ()=>document.removeEventListener('keydown',key);
  },[play,seek,at.time]);
  const label=at.done?'重播':clock.play?'暂停':'播放';
  return <section className="morning-study" aria-label={morningScript.title} data-current-beat={at.beat.id}>
    <header>
      <h2>{morningScript.title}</h2><small title={morningScript.notice}>园中小景 · 原创</small>
      <span className="morning-spacer"/>
      {sound.supported&&<button className="replay-icon" aria-label="演出音效" aria-pressed={sound.enabled}
        title={sound.enabled?'关闭演出音效':'开启演出音效'} onClick={sound.toggle}>
        {sound.enabled?<Volume2 size={18}/>:<VolumeX size={18}/>}
      </button>}
      <button className="replay-icon" aria-label="返回园中" onClick={closeReplay}><X size={22}/></button>
    </header>
    <div className="morning-stage">
      <RenderGuard onFailure={()=>{pause();fail(true)}} fallback={<p className="stage-notice" role="alert">小景未能打开，请返回园中后重试。</p>}>
        <Suspense fallback={<p className="stage-notice" role="status">正往潇湘馆去…</p>}>
          <Playhouse score={plan} phase={clock.phase} playing={clock.playing} still={still}
            lens={lens} onReady={report} onInterruption={pause}/>
        </Suspense>
      </RenderGuard>
    </div>
    <footer>
      <p className="morning-caption" aria-live="polite">{at.beat.text}</p>
      <div className="track-line">
        <button className="replay-icon go-play" onClick={play} aria-label={label} disabled={failed}>
          {at.done?<RotateCcw size={18}/>:clock.play?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}
        </button>
        <small>{formatTime(at.time)}</small>
        <div className="track-bar">
          <input type="range" min="0" max={track.duration} step="1" value={at.time}
            onChange={e=>seek(e.target.valueAsNumber)} aria-label="小景进度"
            aria-valuetext={formatTime(at.time)+' / '+formatTime(track.duration)}
            style={{backgroundSize:(100*at.time/track.duration)+'% 4px,100% 4px'}}/>
          {track.starts.slice(1).map(t=><i aria-hidden="true" key={t} style={{left:(100*t/track.duration)+'%'}}/>)}
        </div>
        <small>{formatTime(track.duration)}</small>
      </div>
      <div className="morning-choices">
        <nav aria-label="小景分镜">
          {morningScript.shots.map((s,i)=><button key={s.id} title={s.direction} aria-current={i===at.index?'step':undefined}
            onClick={()=>clock.jump(i)}>{s.name}</button>)}
        </nav>
        <div>
          <select aria-label="拍摄视角" value={lens} onChange={e=>setLens(e.target.value as Lens)}>
            <option value="director">分镜</option><option value="wide">全景</option><option value="portrait">近景</option>
          </select>
          <button aria-pressed={detail} title="按需载入黛玉的精细模型" onClick={()=>refine(!detail)}>精细</button>
          <button aria-pressed={still} title="按镜头静看，播放时恢复动作" onClick={()=>{pause();reduce(!still)}}>静看</button>
        </div>
      </div>
    </footer>
  </section>;
}
