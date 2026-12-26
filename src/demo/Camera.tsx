import {Camera,ChevronsLeft,ChevronsRight,Download,EyeOff,Focus,Pause,Play,X} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import type {Angle} from './score';

export type Reader={cursor:number;frames:number};
export const reading=():Reader=>({cursor:0,frames:150});
export const nextAngle=(angle:Angle)=>angle==='normal'?'wide':angle==='wide'?'close':'normal';
export const labelAngle=(angle:Angle)=>angle==='normal'?'运镜':angle==='wide'?'远观':'近看';

export function CameraDesk({at,total,go,angle,cut,clean,hide,exit,save,writing,caption}:{
  at:number;total:number;go:(frame:number)=>void;angle:Angle;cut:()=>void;clean:boolean;writing:boolean;caption:()=>void;save:()=>void;hide:()=>void;exit:()=>void;
}){
  const [run,play]=useState(false);
  const ref=useRef<HTMLButtonElement>(null);
  const guide=(frame:number)=>{play(false);go(Math.max(0,Math.min(total,frame)));};
  const toggle=()=>{if(!run&&at===total)go(0);play(!run);};
  useEffect(()=>{
    if(!run)return;
    let last=performance.now(),frame=at,job=0;
    function step(now:number){
      const skip=Math.floor((now-last)*.03);
      if(skip>0){
        last+=skip/.03;
        frame=Math.min(total,frame+skip);
        go(frame);
      }
      if(frame===total)play(false);
      else job=requestAnimationFrame(step);
    }
    job=requestAnimationFrame(step);
    return ()=>cancelAnimationFrame(job);
  },[run,total]);
  useEffect(()=>{
    if(clean)return;
    ref.current?.focus({preventScroll:true});
  },[clean]);
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();guide(at+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?15:1));}
      if(e.key===' '){e.preventDefault();if(!e.repeat)toggle();}
      if(e.key==='Home'||e.key==='End'){e.preventDefault();guide(e.key==='Home'?0:total);}
    };
    window.addEventListener('keydown',handle);return ()=>window.removeEventListener('keydown',handle);
  });
  return <div className="capture" style={{visibility:clean?'hidden':undefined}}>
    <div className="film-title"><Camera/> 取景 <small>拖动环顾 · 左右键逐帧 · 空格播放</small></div>
    <div className="transport">
      <button ref={ref} title="空格" onClick={toggle}>{run?<Pause/>:<Play/>}{run?'暂停':'播放'}</button>
      <button aria-label="上一帧" onClick={()=>guide(at-1)}><ChevronsLeft/></button>
      <input type="range" min={0} max={total} step={1} aria-label="镜头帧" value={at} onChange={e=>guide(Number(e.target.value))}/>
      <button aria-label="下一帧" onClick={()=>guide(at+1)}><ChevronsRight/></button>
      <small>{at} / {total}</small>
      <button title="C" onClick={cut}><Focus/>{labelAngle(angle)}</button>
      <button title="显示台词 I" aria-pressed={writing} onClick={caption}>台词 I</button>
      <button title="H" onClick={hide}><EyeOff/>隐藏 H</button>
      {window.gardenDesktop&&<button title="保存 PNG 画面 F8" onClick={()=>{play(false);save();}}><Download/>保存</button>}
      <button title="Esc" onClick={exit}><X/>返回</button>
    </div>
  </div>;
}
