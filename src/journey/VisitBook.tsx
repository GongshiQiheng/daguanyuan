import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookMarked,Check,ChevronRight,Copy,Feather,Map as MapIcon,MapPin,Play,ScanLine,ScrollText,X} from 'lucide-react';
import {startThread,threadAvailable,useThread,useThreadBusy} from '../fate/entry';
import {useGarden} from '../state/store';
import {useArt,visibleArt} from '../panels/ReferenceExperience';
import {closeBook,headFor,showBook,startStep,useVisit} from './visit';
import {useCourt} from '../repertory/court';
import {allSolved,bookmark,chapterSpan,firstAt,numerals,titleAt,visible,visibleSteps,visibleTitle,volumeNumber,volumes,wholeVolume,type Station,type Volume} from './volumes';
import {VolumeChoices} from './StoryBridge';
import {useRamble} from './ramble';
import {findOnFoot,readableSights,useSights} from './sights';
import GardenAtlas from './GardenAtlas';
import './book.css';

function SharePage({volume}:{volume:Volume}){
  const [state,note]=useState<'copied'|'manual'>();
  const url=new URL(location.pathname,location.origin);
  url.hash='journey='+volume.id;
  const copy=async()=>{
    try{await navigator.clipboard.writeText(url.href);note('copied');}
    catch{note('manual');}
  };
  return <div className="copy-visit">
    <button onClick={copy} title="仅含卷名，不含行笺或存档"><Copy size={14}/>{state==='copied'?'卷册链接已复制':'分享这一卷'}</button>
    {state==='manual'&&<input aria-label="卷册链接" value={url.href} readOnly onFocus={e=>e.target.select()}/>}
  </div>;
}

function Plate({stops}:{stops:Station[]}){
  const {images}=useArt(),limit=useGarden(s=>s.spoilerLimit);
  const pages=images.filter(im=>visibleArt(im,limit));
  const art=stops.map(s=>pages.find(im=>im.placeId===firstAt(s).placeId)).find(Boolean)??pages.find(im=>im.placeId===null);
  const [missing,hide]=useState(false);
  return !art||missing?null:<figure className="visit-art">
    <img alt={art.title} src={import.meta.env.BASE_URL+art.thumbnail} onError={()=>hide(true)}/>
    <figcaption>孙温绘 · 园景参照</figcaption>
  </figure>;
}

const tabs=[['volumes','选卷',ScrollText],['map','园图',MapIcon],['album','行笺',Feather]] as const;
export default function VisitBook(){
  const {opened,tab,mapPlace,ledger,finished,temporary,guessFirst}=useVisit();
  const limit=useGarden(s=>s.spoilerLimit),data=useGarden(s=>s.data)!;
  const selected=useGarden(s=>s.selectedPlaceId);
  const session=useCourt(s=>!!s.session);
  const paper=useCourt(s=>s.canvas.status==='unavailable');
  const walking=useRamble(s=>s.trip);
  const busy=useThreadBusy();
  const visited=walking?new Set([...walking.stops.keys(),walking.id]):undefined;
  const choices=volumes.filter(v=>visible(v.steps[0],limit));
  const volume=choices.find(v=>v.id===opened)??choices[0];
  const stops=volume?visibleSteps(volume,limit):[],start=volume&&bookmark(volume,ledger,limit);
  const here=useRef<HTMLDialogElement>(null),spot=useRef<HTMLElement>(null);
  const site=mapPlace??selected??(start?firstAt(start).placeId:data.places[0].id);
  const point=(id:string)=>useVisit.setState({mapPlace:id});
  const [page,choose]=useState<string>();
  const place=data.places.find(p=>p.id===site)??data.places[0];
  const found=useSights(s=>s.found.includes(place.id));
  const idle=useGarden(s=>s.tourState.status==='idle');
  const view=!paper&&idle&&readableSights(limit).find(s=>s.placeId===place.id);
  const topic=choices.flatMap(v=>visibleSteps(v,limit));
  const scenes=topic.filter(s=>firstAt(s).placeId===place.id);
  const seals=topic.filter(s=>ledger.solved.includes(s.sceneId));
  const marked=seals.find(s=>s.sceneId===page)??seals.find(s=>s.sceneId===ledger.last)??seals.at(-1);
  const trace=new Set(stops.map(step=>firstAt(step).placeId));
  const active=volume&&wholeVolume(volume,limit)&&allSolved(volume,ledger);
  const title=(s:Station)=>data.places.find(p=>p.id===firstAt(s).placeId)?.name;
  const shift=(v:Volume)=>{showBook(v);spot.current?.scrollTo(0,0);};
  const turn=(next:typeof tab)=>{
    const last=next==='map'&&tab==='album'&&marked?firstAt(marked).placeId:undefined;
    showBook(volume,next,false,last);
  };
  const pending=choices.find(v=>v!==volume&&visibleSteps(v,limit).some(s=>!ledger.solved.includes(s.sceneId)));
  useEffect(()=>{
    const node=here.current!,returnTo=document.activeElement;
    node.showModal();
    node.querySelector<HTMLButtonElement>('.volume-list [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    return ()=>{
      node.close();
      if(!useThread.getState().open&&returnTo instanceof HTMLElement&&returnTo.isConnected)returnTo.focus({preventScroll:true});
    };
  },[]);
  const row=(step:Station,i:number)=>{
    const first=firstAt(step),done=ledger.solved.includes(step.sceneId);
    return <li key={step.sceneId}><button onClick={()=>startStep(step)} aria-label={(paper?'读原著 · ':'入戏 · ')+titleAt(step,done||paper)}>
      <span className="seal-track" data-solved={done}>{done?<Check size={15}/>:String(i+1).padStart(2,'0')}</span>
      <span><small>{first.chapter>80?'程高续回 · ':''}第{first.chapter}回{tab!=='map'&&' · '+title(step)}</small>
        <b>{titleAt(step,done||paper)}</b></span>
      {done?<em>{step.seal}</em>:start===step&&tab==='volumes'?<Play size={15}/>:<ChevronRight size={17}/>}
    </button></li>;
  };
  const routeList=volume&&<aside className="volume-list" aria-label="循迹分卷">
    {choices.map(v=><button key={v.id} aria-pressed={volume===v} onClick={()=>shift(v)}>
      <span>{numerals[volumes.indexOf(v)]}</span>{visibleTitle(v,limit)}
      {wholeVolume(v,limit)&&allSolved(v,ledger)&&<Check size={15} aria-label="本卷已收齐"/>}
    </button>)}
  </aside>;
  return <dialog ref={here} className="visit-book" aria-label="循迹入戏" onCancel={event=>{event.preventDefault();closeBook();}}
    onClick={e=>{if(e.target===here.current)closeBook();}}>
    <div className="visit-pages">
      <header>
        <strong><BookMarked size={18}/>循迹入戏</strong>
        <nav aria-label="入戏手册">{tabs.map(([id,label,Icon])=><button key={id} aria-pressed={tab===id}
          disabled={id!=='map'&&!choices.length} onClick={()=>turn(id)}><Icon size={16}/>{label}
          {id==='album'&&<small>{seals.length}</small>}
        </button>)}</nav>
        <button aria-label="合上卷册" onClick={closeBook}><X size={21}/></button>
      </header>
      {tab==='volumes'&&volume&&start?<div className="visit-body">
        {routeList}
        <article className="volume-spread" ref={spot} key={volume.id}>
          <div className="visit-blurb">
            <Plate stops={stops}/>
            <div><small>{volumeNumber(volume)}&emsp;{chapterSpan(volume,limit)}&emsp;{stops.length} 场</small>
              <h2>{visibleTitle(volume,limit)}</h2>
              <p>{active?volume.after:wholeVolume(volume,limit)?volume.lead:start.question}</p></div>
          </div>
          {active&&<div className="visit-after" role="status"><span>{finished===volume.id?'合卷':'已读'}</span>
            {stops.map(s=><button key={s.sceneId} onClick={()=>{choose(s.sceneId);turn('album');}}>{s.seal}</button>)}
            {pending?<button onClick={()=>shift(pending)}>再读《{visibleTitle(pending,limit)}》<ArrowRight size={14}/></button>
              :<button onClick={()=>turn('album')}>回看行笺<Feather size={14}/></button>}</div>}
          <div className="visit-begin">
            <button className="visit-primary" onClick={()=>startStep(start)}><Play size={14} fill="currentColor"/>
              {paper?'读这一场':active?'再看一遍':stops.some(s=>s.sceneId===ledger.last||ledger.solved.includes(s.sceneId))?'接着看':'从这里入戏'}</button>
            <SharePage key={volume.id} volume={volume}/>
          </div>
          {paper?<p className="visit-instructions">逐场翻到原文。下划线可打开相应的图文分镜。</p>:
            <div className="visit-order">
              <label><input type="checkbox" checked={!!guessFirst} onChange={e=>useVisit.setState({guessFirst:e.target.checked})}/>先猜再看</label>
              <span>{guessFirst?'只猜未收行笺的场次，散场后对照原著。':'看完再答，猜中收一枚行笺。'}</span>
            </div>}
          {volume.id==='threshold'&&threadAvailable(limit)&&!walking&&!session&&<button type="button" className="volume-door thread-door" disabled={busy} onClick={startThread}>
            <Feather size={16}/><span><small aria-live="polite">{busy?'请先暂停自动续演或等待本次推演完成':'亲历故事 · 从门外的一声叩问开始'}</small>一声叩门</span><ChevronRight size={16}/>
          </button>}
          <ol className="visit-scenes">{stops.map(row)}</ol>
          <VolumeChoices steps={stops}/>
        </article>
      </div>:tab==='map'?<div className="visit-body visit-map">
        <div className="atlas-page">
          <GardenAtlas manifest={data.manifest} here={place.id} trace={trace} point={point} visited={visited}/>
          <small>园景位置为游园编排{visited?' · 足迹 '+visited.size+' / '+data.manifest.places.length+'，朱点为此行已访':volume&&' · 青色标出《'+visibleTitle(volume,limit)+'》沿途'}</small>
        </div>
        <article className="atlas-place" key={place.id}>
          <div><small>{place.theme}</small><h2>{place.name}</h2>
            <button className="visit-primary" onClick={()=>headFor(place.id)}><MapPin size={16}/>{walking?walking.id===place.id?'回到此处':visited?.has(place.id)?'继续步游':'前往步游':'前往此景'}</button></div>
          {view&&<button className="volume-door atlas-sight" onClick={()=>findOnFoot(view)}>
            <ScanLine size={17}/><span><small>{found?'已留景 · 再拍一张':'循文寻景'} · 第{view.shot.chapter}回</small>{view.title}</span><ChevronRight size={17}/>
          </button>}
          {!!scenes.length&&<ol className="visit-scenes">{scenes.map(row)}</ol>}
          {!scenes.length&&<p className="visit-instructions">{limit!==null?'当前阅读进度内暂无场次。':'这里可自在漫游。'}</p>}
        </article>
      </div>:<div className="visit-body visit-album">
        <article>
          <small>循迹手记&emsp;{seals.length} / {topic.length}</small>
          <h2>行笺</h2>
          {seals.length?<div className="visit-stamps">{seals.map(s=>
            <button key={s.sceneId} onClick={()=>choose(s.sceneId)} aria-pressed={marked===s} title={titleAt(s)}>{s.seal}</button>)}</div>:
            <p>看完一场，循着原文找到线索，就能把第一枚行笺留在这里。</p>}
        </article>
        {marked?<article key={marked.sceneId} className="visit-station">
          <Plate stops={[marked]}/>
          <small>{firstAt(marked).chapter>80?'程高续回 · ':''}第{firstAt(marked).chapter}回&emsp;{title(marked)}</small>
          <h3>{titleAt(marked)}</h3>
          <p>{marked.question}</p><b>{marked.answer}</b><p>{marked.insight}</p>
          <button className="visit-primary" onClick={()=>startStep(marked)}>再看这一场<ArrowRight size={15}/></button>
        </article>:start?<article><Plate stops={stops}/><button className="visit-primary" onClick={()=>startStep(start)}>开始《{visibleTitle(volume,limit)}》<ArrowRight size={16}/></button></article>:null}
      </div>}
      <footer><span>{temporary?'无法保存，行笺仅在本页保留':'行笺保存在这个浏览器里'}</span>
        <span>{limit===null?'策划选编 · 不改变推演存档':'仅显示已读部分 · 第 '+limit+' 回'}</span></footer>
    </div>
  </dialog>;
}
