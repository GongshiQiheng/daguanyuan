import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {BookOpenCheck,ChevronLeft,ChevronRight,Columns2,EyeOff,Pause,Play,RotateCcw,X} from 'lucide-react';
import {duetSound} from './sound';
import {caption,type Pair} from './counterpoint';
import type {Proof} from './journey';
import './parallel.css';

type Props={
  pair:Pair;all:Proof[];still:boolean;predict:(key:string,answer?:string,next?:boolean)=>void;depart:()=>void;show:(key:string)=>void;compare:()=>void;leave:()=>void;
};
export default function Parallel({pair,all,show,compare,leave,still,predict,depart}:Props){
  const [playing,play]=useState(!still),[hidden,hide]=useState(false);
  const box=useRef<HTMLDivElement>(null),dragging=useRef(false);
  const state=useSyncExternalStore(pair.subscribe,pair.snapshot);
  const {frame,divide,ready}=state;
  const q=pair.proof,s=pair.duet,mode=pair.projection;
  const change=(key:string)=>mode?predict(key,undefined,mode.nextDay):show(key);
  const swap=()=>{if(mode)predict(q.key,mode.other,mode.nextDay);};
  const morning=()=>{if(mode)predict(q.key,mode.paths[1],!mode.nextDay);};
  const line=caption(pair,frame);
  function toggle(){
    if(frame>=s.duration)pair.cue(0);
    play(!playing);
  }
  function scrub(n:number){play(false);pair.cue(n);}
  const split=(x:number)=>pair.pan(100*x/window.innerWidth);
  useEffect(()=>{
    if(!ready||!playing)return;
    const audio=duetSound(pair);
    let prior=performance.now(),cursor=pair.snapshot().frame,id=0;
    const next=(now:number)=>{
      const delta=Math.min(.12,(now-prior)/1000);
      prior=now;
      const last=pair.snapshot().frame;
      if(!document.hidden)cursor+=delta*30;
      pair.cue(cursor);
      audio.tick(last,pair.snapshot().frame);
      if(cursor>=s.duration)play(false);
      else id=requestAnimationFrame(next);
    };
    id=requestAnimationFrame(next);
    return ()=>{cancelAnimationFrame(id);audio.close();};
  },[playing,ready,pair,s.duration]);
  useEffect(()=>{box.current?.focus({preventScroll:true});},[pair,hidden]);
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      const k=e.key.toLowerCase(),node=e.target;
      if(e.repeat&&['v','x','h','escape','q',' '].includes(k)){e.preventDefault();return;}
      if(k==='escape'){if(hidden)hide(false);else leave();}
      else if(k===(mode?'x':'v'))leave();
      else if(k==='t'&&mode&&!e.repeat)swap();
      else if(k==='n'&&mode&&!e.repeat)morning();
      else if(k==='h')hide(!hidden);
      else if(k==='tab'){
        if(hidden){hide(false);e.preventDefault();return;}
        const controls=box.current?.querySelectorAll<HTMLElement>('button:enabled,input,[role=slider]');
        if(!controls?.length)return;
        const first=controls[0],last=controls[controls.length-1];
        if(e.shiftKey&&(node===first||node===box.current))last.focus();
        else if(!e.shiftKey&&node===last)first.focus();
        else return;
      }
      else if(k==='q'&&!mode)compare();
      else if(k===' '&&!(node instanceof HTMLButtonElement))toggle();
      else if(k==='r'){pair.pan(50);scrub(0);}
      else if(k==='a'||k==='d')pair.pan(divide+(k==='a'?-2:2));
      else if(node instanceof HTMLElement&&node.getAttribute('role')==='slider'&&k.startsWith('arrow'))pair.pan(divide+(['arrowleft','arrowdown'].includes(k)?-2:2));
      else if(k==='arrowleft'||k==='arrowright')scrub(frame+(k==='arrowleft'?-1:1)*(e.shiftKey?15:3));
      else if(k==='home'||k==='end')scrub(k==='home'?0:s.duration);
      else if(/^[123]$/.test(k)&&all[Number(k)-1])change(all[Number(k)-1].key);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  });
  return <div ref={box} role="dialog" aria-label={mode?'推演另一路':'一刻两面'} aria-modal="true" tabIndex={-1}
    data-rehearsal={mode?pair.id:undefined} className={'parallel'+(mode?' rehearsal':'')+(hidden?' bare':'')} data-pair={q.key} data-pair-frame={frame} data-ready={ready}
    style={{'--split':divide+'%'} as CSSProperties}>
    {!ready&&<div className="prelude"><strong>{s.title}</strong><span>回到同一刻…</span></div>}
    {hidden?<button className="unmask" aria-label="恢复双视角操作" onClick={()=>hide(false)}/>:<>
      <header>
        <b><Columns2/>{mode?'两路推演':'一刻两面'}</b>
        {all.map((v,i)=><button key={v.key} data-demo-place={v.key} aria-pressed={q.key===v.key} onClick={()=>change(v.key)}><small>{i+1}</small>{mode?v.place:v.duet.title}</button>)}
        <i/>{mode?<><button data-demo-view="now" title="当时 N" onClick={()=>{if(mode.nextDay)morning();}} aria-pressed={!mode.nextDay}>当时</button>
          <button data-demo-view="tomorrow" title="次日另拟 N" onClick={()=>{if(!mode.nextDay)morning();}} aria-pressed={mode.nextDay}>次日 · 另拟</button>
          <button data-demo-view="other" title="更换右侧选择 T" onClick={swap}><RotateCcw/>换一种</button></>:
          <button onClick={compare}><BookOpenCheck/>原著对证</button>}
        <button title="隐藏界面 H" aria-label="隐藏界面 H" onClick={()=>hide(true)}><EyeOff/></button>
        <button onClick={leave} data-demo-view="leave" aria-label="退出双视角"><X/>返回</button>
      </header>
      {ready&&<>
        <div role="slider" tabIndex={0} className="divide" aria-label="两侧画幅" aria-valuemin={34} aria-valuemax={66} aria-valuenow={divide}
          onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);dragging.current=true;split(e.clientX);}}
          onPointerMove={e=>{if(dragging.current)split(e.clientX);}} onLostPointerCapture={()=>dragging.current=false}
          onDoubleClick={()=>pair.pan(50)}>
          <span><ChevronLeft/><ChevronRight/></span>
        </div>
        <div className="paired-lines" aria-live="polite">{s.names.map((n,i)=><div key={n}><b>{n}</b><p>{line[i+1]}</p></div>)}</div>
        <div className="sync">
          <button title="空格" onClick={toggle}>{playing?<Pause/>:frame===s.duration?<RotateCcw/>:<Play/>}{playing?'暂停':frame===s.duration?'重演':'播放'}</button>
          <div>{s.lines.slice(1).map(([start])=><i key={start} style={{left:start*100/s.duration+'%'}}/>)}
            <input type="range" min={0} max={s.duration} aria-label="双镜进度" value={frame} onChange={e=>scrub(Number(e.target.value))}/></div>
          {mode?<><small>仅作推演 · 重走会留存旧局</small>
            <button className="take-path" onClick={depart}>沿右路重走 <ChevronRight/></button></>:
            <small>拖动中缝看两侧 · 左右键回看 · H 隐藏</small>}
        </div>
      </>}
    </>}
  </div>;
}
