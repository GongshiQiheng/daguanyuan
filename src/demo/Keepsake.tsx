import {Camera,EyeOff,Image as Picture,ScrollText,X} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {type Run} from './journey';
import {savedStory} from './reading';
import './keepsake.css';

// Everything on this page is already in the reader's run. No time stamp,
// profile name, unseen consequence or new narrative is written into a picture.
export function Keepsake({run,save,leave}:{run:Run;save:()=>void;leave:()=>void}){
  const [privateEnding,conceal]=useState(false),[night,change]=useState(false),[hidden,hide]=useState(false);
  const first=useRef<HTMLButtonElement>(null);
  const page=useRef<HTMLDivElement>(null);
  const {title,route}=savedStory(run);
  const alt=run.answers.return==='visit'?'次日回访 · 另拟':run.forkAt===null?'随书合卷':'另拟合卷';
  const verseKey=run.answers.hillside==='flowers'?'bundle':run.answers.hillside==='speak'?'spring':'verse-first';
  const verse=run.visits.find(v=>v.node.id===verseKey)?.node.line;
  useEffect(()=>{
    (hidden?page:first).current?.focus({preventScroll:true});
  },[hidden]);
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.isComposing)return;
      const k=e.key.toLowerCase();
      if(k==='i')conceal(v=>!v);
      else if(k==='t')change(v=>!v);
      else if(k==='h')hide(v=>!v);
      else if(k==='tab'&&hidden)hide(false);
      else if(k==='escape'&&hidden){hide(false);e.stopPropagation();}
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',handle,true);
    return ()=>window.removeEventListener('keydown',handle,true);
  },[hidden]);
  return <div className={'dialog keepsake'+(night?' night':'')} data-keepsake={privateEnding?'verse':'route'} tabIndex={-1}
    ref={page} role="dialog" aria-modal="true" aria-label="结章留笺">
    <div className="painting"/>
    <div className="margin-line"/>
    <div className="colophon">
      <div className="imprint">大观园<span>入梦</span></div>
      <div className="leaf-title"><i/>{privateEnding?'红楼梦 · 第二十七回':'门里没听清 · '+alt}<i/></div>
      <strong>{privateEnding?'门里没听清':title}</strong>
      {privateEnding?<div className="poem">{verse}</div>:
        <div className="inscribed">{route.map((word,i)=><span key={i}><b>{['门','窗','坡'][i]}</b>{word}</span>)}</div>}
      <div className="leaf-foot">{privateEnding?'黛玉葬花':'红楼梦　第二十六至二十八回'}<i/>试玩留笺</div>
    </div>
    {hidden?<button className="wake" aria-label="恢复操作" onClick={()=>hide(false)}/>:
      <nav className="keepsake-actions">
        <button ref={first} onClick={()=>change(!night)}><Picture/>换题画 <small>T</small></button>
        <button onClick={()=>conceal(!privateEnding)}><ScrollText/>{privateEnding?'写入结局':'隐去结局'} <small>I</small></button>
        <button onClick={()=>hide(true)}><EyeOff/>净览 <small>H</small></button>
        {window.gardenDesktop&&<button className="print" onClick={save}><Camera/>保存为图片 <small>F8</small></button>}
        <button onClick={leave}><X/>返回</button>
      </nav>}
  </div>;
}
