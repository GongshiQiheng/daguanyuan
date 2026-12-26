import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,Check,ChevronLeft,RotateCcw,X} from 'lucide-react';
import {loadChapter} from '../repertory/reading';
import {chapterLabel} from '../repertory/chapter';
import {coda} from './script';
import {useGarden} from '../state/store';
import {answerAt,info,original,outcome,story,type Passage} from './program';
import {chapters,decisions,mayRead,returnTo,revisitEnding,wayKey,type Decision,type Progress,type Way} from './save';
import {noteProgress} from './history';

export type Sheet='source'|'book'|'voices'|'continue';
export function Leaf({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const element=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=element.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={element} className="thread-leaf" aria-label={title}
    onCancel={e=>{e.preventDefault();e.stopPropagation();close()}}
    onClick={e=>{if(e.target===element.current)close()}}>
    <div className="thread-inner">
      <div className="thread-leaf-title"><h2>{title}</h2><button aria-label="合上" onClick={close}><X size={20}/></button></div>
      {children}
    </div>
  </dialog>;
}

export function Reading({passage,adapted}:{passage:Passage;adapted:boolean}){
  const {scene,beatId}=passage,highlight=scene.beats.find(b=>b.id===beatId)!.highlight!;
  const [text,set]=useState<{title:string;line:string;start:number;end:number}|null>(null);
  const [fault,warn]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const job=new AbortController();
    loadChapter(scene.chapter,scene.chapterSha256,job.signal).then(book=>{
      const {paragraphId,start,end}=highlight,line=book.paragraphs[paragraphId];
      if(!line||start<0||end<=start||end>line.length)throw Error();
      if(!job.signal.aborted)set({title:book.title,line,start,end});
    }).catch(()=>{if(!job.signal.aborted)warn(true)});
    return ()=>job.abort();
  },[scene,highlight,attempt]);
  return <>
    <small>{chapterLabel(scene.chapter)} · {scene.title}</small>
    {text?<>
      <h3>{text.title}</h3>
      <blockquote>{text.start>60?'…':''}{text.line.slice(Math.max(0,text.start-60),text.start)}
        <mark>{text.line.slice(text.start,text.end)}</mark>{text.line.slice(text.end,text.end+60)}{text.end+60<text.line.length?'…':''}
      </blockquote>
      <small>据站内校读正文 · 本回第 {Number(highlight.paragraphId.split('p')[1])} 段</small>
    </>:fault?<p role="alert">原文未能核对。<button onClick={()=>{warn(false);retry(a=>a+1)}}>重试</button></p>:<p role="status">正在核对这一段原文…</p>}
    <p className="thread-aside">{adapted?'你已经走上另一条路。上方保留原书写法，便于对照。':'这一幕循原著情节演出。'}人物心声、备选对白、动作和园中摆位均为演绎。</p>
    {scene.certainty==='residency_inference'&&<p>补裘处依人物居所推定。原文未在这段点明院名。</p>}
    {scene.certainty==='unmodeled'&&<p>{scene.chapter===77?'探病地点据原书为晴雯亲戚家。屋内陈设和落位为临时搭景。':'花前为临时借景，不将这片园地认作书中原址。'}</p>}
  </>;
}
export function Voices({page,close}:{page:Progress;close:()=>void}){
  const step=page.step as Decision,part=story.scenes[step];
  const [a,m,b,n]=story.letters[step];
  const found=page.observed.includes(step);
  const [other,turn]=useState(found);
  const flip=()=>{
    turn(true);
    if(!found)noteProgress(page,{...page,observed:[...page.observed,step]});
  };
  return <>
    <small>{part.place} · {part.object} / 心声另拟</small>
    <p>{part.observe}</p>
    <div className="thread-voices"><small>{a}</small><q>{m}</q></div>
    {other?<><div className="thread-voices"><small>{b}</small><q>{n}</q></div>
      <p>{part.insight}</p>
      <button className="thread-ink" onClick={close}><Check size={16}/>记入前尘，回到戏里</button>
    </>:<button className="thread-ink" onClick={flip}>再听听{b}的心声<ArrowRight size={16}/></button>}
  </>;
}
export function Trail({way,compare}:{way:readonly string[];compare?:readonly string[]}){
  return <ol className="thread-trail">{way.map((key,i)=>{
    const step=decisions[i],was=compare?.[i],different=was&&was!==key;
    return <li key={step}>
      <small>{info(step).role}</small>
      <span>{different&&<del>{answerAt(step,was).trace}</del>}{answerAt(step,key).trace}</span>
    </li>;
  })}</ol>;
}
export function Notebook({page,close}:{page:Progress;close:()=>void}){
  const limit=useGarden(s=>s.spoilerLimit);
  const [rewind,choose]=useState<Decision>();
  const [read,open]=useState<Way>();
  const [a,b,c]=read??[];
  const restart=(value:Progress)=>{noteProgress(page,value);close()};
  if(rewind)return <>
    <small>{info(rewind).place} · {info(rewind).role}</small>
    <h3>回到「{info(rewind).title}」再答一次？</h3>
    <p>这一处和后面的选择会重做，园里的痕迹也会跟着变化。已经收录的结局和推演存档都会保留。</p>
    <div className="thread-row"><button onClick={()=>choose(undefined)}><ChevronLeft size={16}/>暂不改</button>
      <button className="thread-ink" onClick={()=>restart(returnTo(page,rewind))}>回到当时</button></div>
  </>;
  if(read&&a&&b&&c){
    const [title,after]=outcome(read);
    return <>
      <button onClick={()=>open(undefined)}><ChevronLeft size={16}/>看其他经历</button>
      <h3>{title}</h3><p>{after}</p>
      <Trail way={read} compare={page.picks}/>
      <p>{coda(read)}</p>
      {wayKey(read)!==wayKey(page.picks)&&<>
        <small>改走这一程会替换当前进度。已收录的结局会保留。</small>
        <button className="thread-ink" onClick={()=>restart(revisitEnding(page,read))}>切换到这段经历</button>
      </>}
    </>;
  }
  return <>
    <small>一声叩门 / {chapterLabel(chapters[page.step])} · {info(page.step).place}</small>
    {!page.picks.length&&!page.observed.length&&<p>叩门，听声，替眼前人答一句话。每次应答后，都可以回这里重新选择。</p>}
    {decisions.map((step,i)=>{
      if(!page.picks[i]&&!page.observed.includes(step))return null;
      const pick=page.picks[i],part=story.scenes[step];
      return <div key={step} className="thread-history">
        <small>{part.place} · {part.role}{pick&&!original(step,pick)?' · 另演':''}</small>
        {pick&&<><h3>{answerAt(step,pick).label}</h3>
          {page.seen||i<page.picks.length-1?<p>{answerAt(step,pick).effect}</p>:<p>{answerAt(step,pick).line}</p>}</>}
        {page.observed.includes(step)&&<p className="thread-insight">{part.object} {part.insight}</p>}
        {pick&&<button onClick={()=>choose(step)}><RotateCcw size={14}/>回到这一刻</button>}
      </div>;
    })}
    {mayRead(limit,'ending')&&page.endings.length>0&&<>
      <h3>收录过的结局 · {page.endings.length} 段经历</h3>
      {page.endings.slice().reverse().map(w=><button className="thread-route" key={wayKey(w)} onClick={()=>open(w)}>
        <b>{outcome(w)[0]}</b>
        <small>{w.map((k,i)=>answerAt(decisions[i],k).trace).join(' · ')}</small>
      </button>)}
    </>}
    <p className="thread-aside">进度存放在当前浏览器。换设备前，可从园林的「更多」导出备份。</p>
  </>;
}
