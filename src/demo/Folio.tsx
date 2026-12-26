import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {BookOpen,ChevronLeft,ChevronRight,LocateFixed,Pause,Play,X} from 'lucide-react';
import book from 'virtual:demo-book';
import type {Beat} from './journey';
import './folio.css';

// Reading a neighbouring paragraph never changes the cast or the live turn.
// Only an exact, reviewed substring may be marked on the source page.
export const leaves=book.chapters.flatMap(chapter=>chapter.paragraphs.map((text,i)=>({chapter,n:i+1,text})));
export function locate([c,p,quote]:Beat['source']){
  const index=leaves.findIndex(x=>x.chapter.number===c&&x.n===p);
  const leaf=leaves[index];
  if(!leaf||quote&&!leaf.text.includes(quote))throw Error('原文索引失配');
  const before=quote?leaf.text.indexOf(quote):-1;
  return {index,quote,before};
}

type Props={beat:Beat;fiction:boolean;caption:string;label:string;at:number;total:number;go:(to:number)=>void;leave:()=>void};
export function Folio({beat,fiction,caption,label,at,total,go,leave}:Props){
  const anchor=locate(beat.source);
  const [index,turn]=useState(anchor.index);
  const [running,play]=useState(false);
  const {chapter,n,text}=leaves[index];
  const [number,...names]=chapter.title.split('　');
  const page=useRef<HTMLDivElement>(null);
  const close=useRef<HTMLButtonElement>(null);
  const here=index===anchor.index;
  const seek=(value:number)=>{play(false);go(Math.min(total,Math.max(0,value)));};
  const toggle=()=>{if(!running&&at===total)go(0);play(!running);};
  const jump=(i:number)=>turn(Math.max(0,Math.min(leaves.length-1,i)));
  const center=()=>{
    const el=page.current,mark=el?.querySelector('mark');
    if(el)el.scrollTop=mark?el.scrollTop+mark.getBoundingClientRect().top-el.getBoundingClientRect().top-el.clientHeight*.28:0;
  };
  useLayoutEffect(()=>{close.current?.focus({preventScroll:true});},[]);
  useLayoutEffect(()=>{
    center();
    const resize=new ResizeObserver(center);
    if(page.current)resize.observe(page.current);
    return ()=>resize.disconnect();
  },[index]);
  useEffect(()=>{
    if(!running)return;
    const start=performance.now(),from=at;
    let frame=0;
    function update(now:number){
      const next=Math.min(total,from+Math.max(0,Math.floor((now-start)*.03)));
      go(next);
      if(next===total)play(false);
      else frame=requestAnimationFrame(update);
    }
    frame=requestAnimationFrame(update);
    return ()=>cancelAnimationFrame(frame);
  },[running,total]);
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.defaultPrevented)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')seek(at+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?15:1));
      else if(e.key===' '&&!(e.target instanceof HTMLButtonElement)){if(!e.repeat)toggle();}
      else if(e.key==='['||e.key===']')jump(index+(e.key==='['?-1:1));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  });
  const {quote,before}=anchor;
  return <section className="dialog collation" role="dialog" aria-modal="true" aria-label="原著对读">
    <div className="binding">
      <div className="volume-heading"><BookOpen/>原著对读<span>{beat.fiction?'另拟情节':fiction?'另拟路线':'随书演绎'}</span></div>
      <button className="close-volume" ref={close} onClick={leave}><X/>返回 <small>R</small></button>
    </div>
    <div className="film-window" aria-hidden="true"/>
    <div className="film-comment">
      <div className="review-shot">
        <button onClick={toggle}>{running?<Pause/>:<Play/>}{running?'暂停':'回看此镜'}</button>
        <input type="range" aria-label="此镜帧数" min={0} max={total} step={1} value={at} onChange={e=>seek(Number(e.target.value))}/>
        <small>{at} / {total}</small>
      </div>
      <div className="film-line"><b>{label}</b><span>{caption}</span></div>
    </div>
    <article className="source-leaf">
      <nav aria-label="回目">
        {book.chapters.map(c=><button key={c.number} aria-label={'第'+c.number+'回'} aria-pressed={c.number===chapter.number} onClick={()=>jump(leaves.findIndex(x=>x.chapter===c))}>第{c.number}回</button>)}
        <button className="to-source" aria-label="本镜出处" title="回到这段演出的原文" onClick={()=>here?center():turn(anchor.index)}><LocateFixed/>本镜出处</button>
      </nav>
      <div className="novel-title" lang="zh-Hant">{names.join('　')}</div>
      <div className="reading-page" ref={page} lang="zh-Hant" tabIndex={0} aria-label={number+'第'+n+'段'} data-leaf={chapter.number+'-'+n}>
        {here&&quote?<>{text.slice(0,before)}<mark>{quote}</mark>{text.slice(before+quote.length)}</>:text}
      </div>
      <div className="page-actions">
        <button disabled={index===0} onClick={()=>jump(index-1)}><ChevronLeft/>上一段</button>
        <span aria-live="polite">第 {n} / {chapter.paragraphs.length} 段</span>
        <button disabled={index===leaves.length-1} onClick={()=>jump(index+1)}>下一段<ChevronRight/></button>
      </div>
    </article>
    <div className="collation-note">
      <span>中文维基文库校勘本 · 修订 {chapter.revision} · CC BY-SA 4.0</span>
      <span>{beat.fiction?'另拟情节为创作，原书仅供对照。':'对白有改写，空间和动作由本作设计。'}原文可能透露后情，人物所知不变。</span>
    </div>
  </section>;
}
