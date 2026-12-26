import {useCallback, useEffect, useMemo, useState} from 'react';
import type {StageScene} from './saved';
import {buildTimeline, momentAt} from './reading';

type Clip=Pick<StageScene,'id'|'beats'>&{cueIds?:readonly string[]};

/** Keep the set's WebGL context across scene changes, but give every scene
 * a fresh clock. The only shared state on the clock is the playback speed. */
export function useTimeline(scene:Clip, start:number, blocked:boolean, auto:boolean, take=0, prefix='',offsetMs=0) {
  const {beats}=scene;
  const track=useMemo(()=>buildTimeline(beats),[beats]);
  const initial=(track.starts[start]??0)+Math.max(0,Math.min(offsetMs,(beats[start]?.durationMs??1)-1));
  const [elapsed,show]=useState(initial);
  const [play,setPlay]=useState(auto);
  const [rate,setRate]=useState(1);
  const [finished,finish]=useState(false);
  const [readyFor,ready]=useState('');
  const [active,setActive]=useState({id:scene.id,take});
  // React retries this component before committing any mismatched descendants.
  if(active.id!==scene.id||active.take!==take){
    setActive({id:scene.id,take});show(initial);setPlay(auto);finish(false);
    if(active.id!==scene.id)ready('');
  }
  const at=momentAt(beats,elapsed);
  // A loading cast can leave the preceding shot mounted for a frame.
  // Give each cut its own clock so that pose cannot jump to the next
  // shot's first frame or consume its seek offset while it is retiring.
  const phase=useMemo(()=>({current:at.fraction}),[track,take,initial,at.index]);
  const position=useMemo(()=>({current:initial,review:-1}),[track,take,initial]);
  // A garden performance may cross scene boundaries. The cast reports
  // its own full cue, which may not belong to the opening scene.
  const cue=scene.cueIds?.[at.index]??scene.id+'/'+at.beat.id;
  const canRun=!blocked && play && !at.done && readyFor===prefix+cue;
  const move=useCallback((ms:number)=>{
    const point=momentAt(beats,ms);
    position.current=point.time;
    position.review=-1;
    if(point.index===at.index)phase.current=point.fraction;
    finish(false);show(point.time);
  },[beats,position,phase,at.index]);
  const seek=useCallback((ms:number)=>{setPlay(false);move(ms)},[move]);
  const jump=useCallback((i:number)=>{const ms=track.starts[i];if(ms!==undefined)move(ms)},[move,track]);
  // Review just the cited cut, then return to the open field note. Ordinary
  // seeking or selecting another shot leaves review mode immediately.
  const review=useCallback((i:number)=>{
    const ms=track.starts[i];
    if(ms===undefined)return;
    move(ms);
    position.review=i;
    setPlay(true);
  },[move,track,position]);
  const toggle=useCallback(()=>{
    if(position.current>=track.duration){move(0);setPlay(true)}
    else setPlay(value=>!value);
  },[move,track,position]);
  useEffect(()=>{
    if(!canRun)return;
    let handle=0, prev=0, painted=0;
    const end=track.starts[at.index+1]??track.duration;
    const advance=(now:number)=>{
      if(document.hidden){prev=0}
      else if(prev!==0){
        const time=Math.min(end,position.current+Math.min(100,now-prev)*rate);
        phase.current=(time-track.starts[at.index])/at.beat.durationMs;
        position.current=time;
        if(time>=end&&position.review===at.index){
          position.review=-1;
          position.current=track.duration;
          show(track.duration);setPlay(false);
          return;
        }
        if(time>=end || now-painted>=80){
          show(time);painted=now;
        }
        if(time>=end){
          if(end===track.duration){setPlay(false);finish(true)}
          return;
        }
      }
      if(!document.hidden)prev=now;
      handle=requestAnimationFrame(advance);
    };
    const reset=()=>{prev=0};
    document.addEventListener('visibilitychange',reset);
    handle=requestAnimationFrame(advance);
    return()=>{cancelAnimationFrame(handle);document.removeEventListener('visibilitychange',reset)};
  },[at.beat,at.index,track,rate,canRun,phase,position]);
  return {at,phase,track,play,playing:canRun,finished,ready,setPlay,seek,jump,review,toggle,rate,setRate};
}
