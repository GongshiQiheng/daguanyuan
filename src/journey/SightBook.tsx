import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Camera,Check,Download,Play,X} from 'lucide-react';
import {revisit} from '../repertory/navigation';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {beginWalk} from './ramble';
import {nextSight,useSights,type LiteraryView} from './sights';
import type {Finder} from './useFinder';
import {playAtSite} from './visit';

function Snap({raw,view,place}:{raw:Blob;view:LiteraryView;place:string}){
  const [url,present]=useState('');
  const [file,offer]=useState('');
  const name=place+' · '+view.title;
  useEffect(()=>{
    const plain=URL.createObjectURL(raw);
    let href='',live=true;
    present(plain);
    void import('./sightPrint').then(m=>m.printView(plain,view,place)).then(result=>{
      if(live){href=URL.createObjectURL(result);offer(href);}
    }).catch(()=>{if(live)offer(plain);});
    return ()=>{live=false;URL.revokeObjectURL(plain);if(href)URL.revokeObjectURL(href);};
  },[raw,view,place]);
  return <figure>
    {url&&<img src={url} alt={name+'的取景画面'}/>}
    {file?<a download={'大观园 · '+name+'.png'} href={file}>
      <Download size={16}/>{file===url?'保存原图':'保存景笺'}
    </a>:<span>正在题景…</span>}
  </figure>;
}

export function SightBook({finder,placeId}:{finder:Finder;placeId:string}){
  const {count,view,allowed,found,card,close,limit}=finder;
  const temporary=useSights(s=>s.temporary);
  const busy=useSimulation(s=>s.phase!=='ready');
  const places=useGarden(s=>s.data!.manifest.places);
  const name=(id:string)=>places.find(p=>p.id===id)?.name??'';
  const [selected,choose]=useState<LiteraryView|undefined>(card?view:undefined);
  const current=selected&&allowed.includes(selected)?selected:undefined;
  const next=nextSight(placeId,found,limit);
  const box=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog=box.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const go=(target:LiteraryView)=>{
    close();
    if(placeId!==target.placeId)beginWalk(target.placeId);
  };
  return <dialog ref={box} className="sight-book" aria-labelledby="sight-heading"
    onCancel={e=>{e.preventDefault();close();}} data-card={!!card}>
    <header><h2 id="sight-heading">{card?'已收入景册':'我的景册'}</h2>
      <span>{count} / {allowed.length}</span>
      <button aria-label="关闭景册" onClick={close}><X size={20}/></button>
    </header>
    <div className="sight-pages">
      {current?<div className="sight-leaf">
        {card&&<Snap raw={card} view={current} place={name(current.placeId)}/>}
        <article>
          <small>{name(current.placeId)} · 第{current.shot.chapter}回</small>
          <h3>{current.title}</h3>
          <blockquote lang="zh-Hant">{current.quote}</blockquote>
          <p>{current.caption}</p>
          <div className="sight-links">
            <button disabled={busy} onClick={()=>{if(playAtSite(current.shot))close();}}><Play size={15}/>{busy?'推演中':'看这一幕'}</button>
            <button onClick={()=>{
              const {sceneId,beatId,quote,paragraphId,start,end}=current;
              close();revisit({shot:{sceneId,beatId},excerpt:{quote,paragraphId,start,end}});
            }}>
              <BookOpen size={15}/>对读原文</button>
          </div>
          {busy&&<p role="status">推演结束后可看这一幕。</p>}
        </article>
      </div>:<div className="sight-index">
        {allowed.map(v=>{
          const seen=found.includes(v.placeId);
          return <button key={v.placeId} data-seen={seen} onClick={()=>seen?choose(v):go(v)}>
            <span>{name(v.placeId)}<small>{seen?v.title:'前往寻景'}</small></span>
            {seen?<Check size={17}/>:<ArrowRight size={17}/>}
          </button>;
        })}
      </div>}
      <p className="sight-foot">{temporary?'当前浏览器无法保存进度，关闭页面后本次进度会丢失。':
        card?'景册只记地点和题景。想留住这一刻，请保存景笺。':
        !allowed.length?'已读回目中还没有可寻之景。':
        limit===null?'按原著线索寻景，取景位置与题景短评为游园编排。':'只显示已读至第'+limit+'回的景物。'}</p>
    </div>
    <footer>
      {current&&!card&&<button onClick={()=>choose(undefined)}>回景册</button>}
      {current?<button onClick={()=>go(current)}><Camera size={16}/>{current.placeId===placeId?'继续取景':'再访此景'}</button>:
        <button onClick={close}>继续步游</button>}
      {next?<button className="sight-next" onClick={()=>go(next)}>下一景 · {name(next.placeId)}<ArrowRight size={17}/></button>:
        count>0&&<strong>{count===allowed.length?'已收齐可见景物':'只差这一景'}</strong>}
    </footer>
  </dialog>;
}
