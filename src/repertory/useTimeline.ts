import {useCallback, useEffect, useMemo, useState, type SetStateAction} from 'react';
import {createStore} from 'zustand/vanilla';
import type {StageScene} from './saved';
import {buildTimeline, momentAt} from './reading';

type Clip=Pick<StageScene,'id'|'beats'>&{cueIds?:readonly string[]};

/** Keep the set's WebGL context across scene changes, but give every scene
 * a fresh clock. The only shared state on the clock is the playback speed. */
export function useTimeline(scene:Clip, start:number, blocked:boolean, auto:boolean, take=0, prefix='',offsetMs=0, refresh:'scene'|'controls'='scene',pauseAt?:number) {
  const {beats}=scene;
  const track=useMemo(()=>buildTimeline(beats),[beats]);
  const initial=(track.starts[start]??0)+Math.max(0,Math.min(offsetMs,(beats[start]?.durationMs??1)-1));
  const [elapsed,show]=useState(initial);
  const [play,changePlay]=useState(auto);
  const [rate,setRate]=useState(1);
  const [finished,finish]=useState(false);
  const [readyFor,ready]=useState('');
  const [active,setActive]=useState({id:scene.id,take});
  // React retries this component before committing any mismatched descendants.
  if(active.id!==scene.id||active.take!==take){
    setActive({id:scene.id,take});show(initial);changePlay(auto);finish(false);
    if(active.id!==scene.id)ready('');
  }
  const at=momentAt(beats,elapsed,track);
  // A loading cast can leave the preceding shot mounted for a frame.
  // Give each cut its own clock so that pose cannot jump to the next
  // shot's first frame or consume its seek offset while it is retiring.
  const phase=useMemo(()=>({current:at.fraction}),[track,take,initial,at.index]);
  const position=useMemo(()=>({current:initial,review:-1}),[track,take,initial]);
  // Only a scrubber and its captions need intermediate clock samples.
  // The 3D cast reads the exact phase every frame. Pause, seek and cuts
  // synchronise both displays immediately, even between two UI samples.
  const progress=useMemo(()=>createStore(()=>initial),[track,take,initial]);
  const currentTime=useCallback(()=>position.current,[position]);
  const publish=useCallback((ms:number)=>{
    show(ms);
    progress.setState(ms);
  },[progress]);
  const setPlay=useCallback((next:SetStateAction<boolean>)=>{
    if(next!==true)publish(position.current);
    changePlay(next);
  },[position,publish]);
  // A garden performance may cross scene boundaries. The cast reports
  // its own full cue, which may not belong to the opening scene.
  const cue=scene.cueIds?.[at.index]??scene.id+'/'+at.beat.id;
  const canRun=!blocked && play && !at.done && readyFor===prefix+cue;
  const move=useCallback((ms:number)=>{
    const point=momentAt(beats,ms,track);
    position.current=point.time;
    position.review=-1;
    if(point.index===at.index)phase.current=point.fraction;
    finish(false);publish(point.time);
  },[beats,position,phase,at.index,track,publish]);
  const seek=useCallback((ms:number)=>{changePlay(false);move(ms)},[move]);
  const jump=useCallback((i:number)=>{const ms=track.starts[i];if(ms!==undefined)move(ms)},[move,track]);
  // Review just the cited cut, then return to the open field note. Ordinary
  // seeking or selecting another shot leaves review mode immediately.
  const review=useCallback((i:number)=>{
    const ms=track.starts[i];
    if(ms===undefined)return;
    move(ms);
    position.review=i;
    changePlay(true);
  },[move,track,position]);
  const toggle=useCallback(()=>{
    if(position.current>=track.duration){move(0);setPlay(true)}
    else setPlay(value=>!value);
  },[move,track,position,setPlay]);
  useEffect(()=>{
    if(!canRun)return;
    let handle=0, prev=0, painted=0;
    const end=track.starts[at.index+1]??track.duration;
    const advance=(now:number)=>{
      if(document.hidden){prev=0;return}
      if(prev!==0){
        const reach=Math.min(end,position.current+Math.min(100,now-prev)*rate);
        // Only stop when crossing the mark. An explicit seek past it or a
        // resumption at the mark cannot bounce back into the same pause.
        const hold=pauseAt!==undefined&&position.current<pauseAt&&reach>=pauseAt&&pauseAt<end;
        const time=hold?pauseAt:reach;
        phase.current=(time-track.starts[at.index])/at.beat.durationMs;
        position.current=time;
        if(hold){publish(time);changePlay(false);return}
        if(time>=end&&position.review===at.index){
          position.review=-1;
          position.current=track.duration;
          publish(track.duration);changePlay(false);
          return;
        }
        if(time>=end){
          publish(time);
          if(end===track.duration){changePlay(false);finish(true)}
          return;
        }
        if(now-painted>=80){
          if(refresh==='scene')show(time);
          progress.setState(time);
          painted=now;
        }
      }
      prev=now;
      handle=requestAnimationFrame(advance);
    };
    const reset=()=>{
      cancelAnimationFrame(handle);
      prev=0;
      if(!document.hidden)handle=requestAnimationFrame(advance);
    };
    document.addEventListener('visibilitychange',reset);
    if(!document.hidden)handle=requestAnimationFrame(advance);
    return()=>{cancelAnimationFrame(handle);document.removeEventListener('visibilitychange',reset)};
  },[at.beat,at.index,track,rate,canRun,phase,position,progress,refresh,publish,pauseAt]);
  return {at,phase,track,play,playing:canRun,finished,ready,setPlay,seek,jump,review,toggle,rate,setRate,progress,currentTime,reviewing:position.review>=0};
}
