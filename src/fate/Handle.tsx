import {useLayoutEffect,useRef} from 'react';
import {pinTo,points} from './lens';
import type {SiteShot} from '../repertory/court';
import type {Vec3} from '../data/types';
import type {LateStep} from './sequel';
import type {Step} from './save';
import type {useTimeline} from '../repertory/useTimeline';

type HandleProps={step:Step|LateStep;point?:Vec3;max?:number;hold?:{at:number;until:number};title:string;shot:SiteShot;clock:ReturnType<typeof useTimeline>;start:()=>void};
/** Let the player move the actual arm, ring, fan or brush through part of
 * the opening cue. The same timeline takes over at exactly that frame. */
export default function Handle({step,title,shot,clock,start,point:anchor,max=.68,hold}:HandleProps){
  const button=useRef<HTMLButtonElement>(null);
  const frame=useRef(0);
  useLayoutEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
  const pointer=useRef<{id:number;x:number;y:number}|null>(null);
  useLayoutEffect(()=>{
    const point=anchor??points[step],element=button.current;
    if(element&&point)return pinTo({element,point,shot});
  },[step,shot,anchor]);
  return <button type="button" ref={button} className="thread-handle" aria-label={title}
    title={anchor?title:title+' · 点按，或拖动后松开'}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};
      e.currentTarget.setPointerCapture(e.pointerId);
      if(hold&&hold.until>hold.at){
        let last=performance.now();
        const fill=(now:number)=>{
          if(!pointer.current||document.hidden)return;
          const time=Math.min(hold.until,clock.currentTime()+Math.min(68,Math.max(0,now-last)));
          last=now;
          clock.seek(time);
          if(time<hold.until)frame.current=requestAnimationFrame(fill);
        };
        frame.current=requestAnimationFrame(fill);
      }
    }}
    onPointerMove={e=>{
      if(anchor)return;
      const from=pointer.current;
      if(!from||from.id!==e.pointerId)return;
      const d=Math.hypot(e.clientX-from.x,e.clientY-from.y);
      if(d>3)clock.seek(Math.min(1,d/96)*clock.at.beat.durationMs*max);
    }}
    onPointerUp={e=>{
      if(pointer.current?.id!==e.pointerId)return;
      pointer.current=null;
      cancelAnimationFrame(frame.current);
      start();
    }}
    onLostPointerCapture={()=>{if(pointer.current){cancelAnimationFrame(frame.current);clock.seek(hold?.at??0);pointer.current=null}}}
    onClick={e=>{if(e.detail===0)start()}}>
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="22"/><circle cx="26" cy="26" r="15"/>
      <path d="M26 0v10M26 42v10M0 26h10M42 26h10M26 21l5 5-5 5-5-5Z"/>
    </svg>
  </button>;
}
