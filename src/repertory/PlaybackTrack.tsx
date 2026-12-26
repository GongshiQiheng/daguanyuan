import {useStore} from 'zustand';
import {formatTime,subtitleAt} from './reading';
import type {useTimeline} from './useTimeline';

type Clock=ReturnType<typeof useTimeline>;

export function PlaybackTrack({clock,morning=false}:{clock:Clock;morning?:boolean}){
  const {progress,track,seek,currentTime}=clock;
  const time=useStore(progress);
  const elapsed=formatTime(time),total=formatTime(track.duration);
  return <>
    <small>{elapsed}</small>
    <div className="track-bar">
      <input type="range" min={0} max={track.duration} step={1} value={Math.round(time)} aria-label={morning?'小景进度':'回放进度'}
        aria-valuetext={morning?elapsed+' / '+total:elapsed}
        onKeyDown={morning?undefined:e=>{
          if(e.ctrlKey||e.altKey||e.metaKey)return;
          const sign=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0;
          if(!sign)return;
          e.preventDefault();
          seek(currentTime()+(e.shiftKey?5000:500)*sign);
        }} onChange={e=>seek(e.target.valueAsNumber)}
        style={{backgroundSize:(100*time/track.duration)+'% 4px,100% 4px'}}/>
      {track.starts.slice(1).map(t=><i aria-hidden="true" key={t} style={{left:(100*t/track.duration)+'%'}}/>)}
    </div>
    <small>{total}</small>
  </>;
}

export function StageSubtitle({clock,phrases}:{clock:Clock;phrases:string[]}){
  const {at,track,progress}=clock;
  const text=useStore(progress,time=>subtitleAt(phrases,(time-track.starts[at.index])/at.beat.durationMs));
  return <span>{text}</span>;
}
