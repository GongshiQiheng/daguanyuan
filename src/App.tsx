import {afterFirstPanel,closeBook,firstPanel,openRouteFragment,replyVisible,showBook,useVisit} from './journey/visit';
import Entrance from './journey/Entrance';
import Postcard from './journey/Postcard';
import {photoMode} from './journey/photo';
import {SoundSettings} from './journey/GardenSound';
import {beginWalk,finishWalk,seekGarden,stopSeeking,useRamble} from './journey/ramble';
import {Camera,Footprints,Map as MapIcon} from 'lucide-react';
import {leaveCourt,useCourt,type SiteSession} from './repertory/court';
import {fetchRepertory} from './repertory/catalogue';
import {arrival} from './arrival/transfer';
import {selectOverview} from './loading/arrival';
import {retryChunk} from './loading/retryChunk';
import {CourtLinks} from './panels/CourtLinks';
import {chapterLabel} from './repertory/chapter';
import {RenderGuard,supportsStage} from './repertory/RenderGuard';
import {parseShot} from './repertory/address';
import {useReplay,revisit,closeReplay} from './repertory/navigation';
import {lifeAvailable,useLifeVisit,endLife} from './journey/life/visit';
import {beginThread,closeThread,useThread,threadLink} from './fate/entry';
import {dailyStop} from './scene/dailySchedule';
import WorkspaceHeader from './panels/WorkspaceHeader';
import Disclosure from './panels/Disclosure';
import SceneBoundary from './panels/SceneBoundary';
import gardenMark from './assets/garden-mark.svg?no-inline';
import StoryHost from './panels/StoryHost';
import SimulationEntry from './panels/SimulationEntry';

import {useSimulation,useWorldHidden} from './simulation/entry';
import {waterMapPath} from './data/waterMapPath';
import {AtmosphereControl,DailyControl,PlaceReference,ReferenceGallery,ViewControls} from './panels/ReferenceExperience';
import {useLayoutEffect,useEffect,useRef,useState,lazy,Suspense} from 'react';
import {BookOpen,Compass,MapPin,ArrowUpRight,ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Search,X,Home,Play,Pause,Route as RouteIcon,PanelLeftClose,PanelLeftOpen,Eye,VolumeX,RotateCcw,Maximize,SlidersHorizontal} from 'lucide-react';
import {useGarden,relatedPlaces} from './state/store';
import {LocalCanonProvider} from './providers/LocalCanonProvider';
import type {CanonData,CanonEvent,Source} from './data/types';
const WalkPanel=retryChunk(()=>import('./journey/WalkPanel'));
function WalkStatus({failed=false}:{failed?:boolean}){
 return <button className="walk-status" onClick={()=>finishWalk()}>
  <ArrowLeft size={16}/>{failed?'步游暂未加载，返回园中':'正在载入步游 · 返回'}
 </button>;
}
const CourtPerformance=retryChunk(()=>{
 // Only after choosing a performance. The scene owns retry and error UI.
 void import('./scene/CourtCast').catch(()=>{});
 return import('./panels/CourtPerformance');
});
function useWarmCatalogue(active:boolean,attempt=0){
 useEffect(()=>{
   if(!active)return;
   const task=new AbortController();
   void fetchRepertory(task.signal).catch(()=>{});
   return ()=>task.abort();
 },[active,attempt]);
}
const LifeVisit=lazy(()=>import('./journey/life/LifeVisit'));
const LifeDock=lazy(()=>import('./journey/life/LifeDock'));
const Thread=retryChunk(()=>import('./fate/Thread'));
function ThreadEntry(){
 const [attempt,retry]=useState(0);
 useWarmCatalogue(true,attempt);
 const [paper,choosePaper]=useState(false);
 return <Thread key={attempt} args={{startOnPaper:paper}}
   loading={<section className="thread-invitation" aria-label="翻开故事">
     <svg aria-hidden="true" viewBox="0 0 1440 860" preserveAspectRatio="xMidYMid slice"><use href="#dream-gate"/></svg>
     <h2>一声叩门</h2>
     <p role="status">{paper?'正在翻开图文，随时可切回三维':'正在翻开故事，图文与三维进度相通'}</p>
     <div>
       <button data-paper="" onClick={()=>choosePaper(v=>!v)}>{paper?'等三维演出':'先玩图文'}</button>
       <button onClick={closeThread}>回园</button>
     </div>
   </section>}
   fallback={<div role="alert" className="scene-loading replay-loading">
     <p>故事未能打开，请检查网络。</p>
     <button onClick={()=>retry(n=>n+1)}>重试</button>
     <button onClick={closeThread}>返回园林</button>
   </div>}/>;
}
function CourtEntry({session}:{session:SiteSession}){
 const [attempt,retry]=useState(0);
 useWarmCatalogue(true,attempt);
 return <CourtPerformance key={attempt} args={{session}} onFailure={()=>useCourt.setState({cast:undefined})}
   loading={<button className="scene-loading replay-loading" onClick={leaveCourt}>正在入园 · 返回院落</button>}
   fallback={<div className="scene-loading replay-loading" role="alert">
     <p>园中演出未能打开。{attempt?'请联网后刷新页面。':'请检查网络后重试。'}</p>
     <button onClick={()=>retry(n=>n+1)}>重试</button>
     <button onClick={leaveCourt}>返回院落</button>
   </div>}/>;
}
const loadBook=()=>import('./journey/VisitBook');
const loadDialog=()=>import('./repertory/RepertoryDialog');
const VisitBook=retryChunk(loadBook);
function ReadingBook(){
 const active=useVisit(s=>!!s.opened);
 return active?<VisitBook args={{}} loading={<button className="scene-loading replay-loading" onClick={closeBook}>正在铺开卷册 · 返回</button>} fallback={<div className="scene-loading replay-loading" role="alert">卷册未能打开，请检查网络。<button onClick={closeBook}>返回</button></div>}/>:null;
}
const SimulationStage=lazy(()=>import('./panels/SimulationStage'));
const BookIndex=lazy(()=>import('./panels/BookIndex'));

// The title screen accepts a choice even before the first module arrives.
async function openGarden(){
 if(!supportsStage())return import('./journey/PaperGarden');
 const [module,path]=await Promise.all([import('./scene/GardenScene'),selectOverview()]);
 module.preloadGarden(path);
 return module;
}
const destination=()=>firstPanel(location.hash,useGarden.getState().spoilerLimit);
export function warmApproach(){
 const panel=destination();
 if(panel==='book')void loadBook().catch(()=>{});
 if(panel==='replay')void loadDialog().catch(()=>{});
 if(!panel||!supportsStage())void openGarden().catch(()=>{});
}
const GardenScene=lazy(openGarden);
const RepertoryDialog=lazy(loadDialog);
function OpeningNotice({failed=false}:{failed?:boolean}){
 return <div className="scene-loading replay-loading" role={failed?'alert':'status'}>
   <p>{failed?'剧场暂时无法开启，请联网后刷新。':'正在翻开回目…'}</p>
   <button onClick={closeReplay}>返回园林</button>
 </div>;
}
// Both 3D passes share the same visible area while the place panel is open.
function useSceneInsets(panelOpen:boolean,simulationOpen:boolean){
 const [insets,setInsets]=useState({right:0,bottom:0});
 useLayoutEffect(()=>{
  if(!panelOpen||simulationOpen){setInsets({right:0,bottom:0});return;}
  const main=document.getElementById('garden-main'),panel=document.querySelector('.detail-panel');if(!main||!panel)return;
  const update=()=>{const m=main.getBoundingClientRect(),p=panel.getBoundingClientRect(),mobile=window.innerWidth<=600;
   const next=mobile?{right:0,bottom:Math.min(Math.max(0,m.height-100),Math.max(0,m.bottom-p.top+6))}:{right:Math.min(Math.max(0,m.width-140),Math.max(0,m.right-p.left+6)),bottom:0};
   setInsets(old=>old.right===next.right&&old.bottom===next.bottom?old:next);
  };
  const observer=new ResizeObserver(update);observer.observe(main);observer.observe(panel);window.addEventListener('resize',update);update();
  return()=>{observer.disconnect();window.removeEventListener('resize',update);};
 },[panelOpen,simulationOpen]);
 return insets;
}

// A reader can stay in the book or theatre without loading the garden.
// PaperGarden still mounts immediately to offer its text-only controls.
function GardenEntry({manifest,insets}:{manifest:CanonData['manifest'];insets:ReturnType<typeof useSceneInsets>}){
 const [defer,hold]=useState(()=>!!destination()&&supportsStage());
 useEffect(()=>{
   if(defer)return afterFirstPanel(()=>hold(false));
 },[defer]);
 return defer?null:<GardenScene manifest={manifest} insets={insets}/>;
}

function OpenRepertory(){
 const request=useReplay(s=>s.request);
 useWarmCatalogue(!!request&&!request.episode&&!request.sketch);
 useEffect(()=>{
   const follow=()=>{
     if(useThread.getState().open)return;
     if(location.hash===threadLink&&beginThread()){
       history.replaceState(history.state,'',location.pathname+location.search);
       return;
     }
     if(location.hash==='#if=reply'&&!useSimulation.getState().open&&!useCourt.getState().session&&!useReplay.getState().request){
       const limit=useGarden.getState().spoilerLimit;
       if(replyVisible(limit)){
         closeBook();
         revisit({shot:{sceneId:'original80.026.closed-door',beatId:'call-2'},choices:true,reply:true});
       }
       history.replaceState(history.state,'',location.pathname+location.search);
       return;
     }
     const sight=location.hash.match(/^#sight=([a-z_]+)$/)?.[1];
     if(sight&&!useCourt.getState().session&&!useReplay.getState().request&&
        !useSimulation.getState().open&&useGarden.getState().data?.manifest.places.some(v=>v.id===sight)){
       closeBook();
       seekGarden(sight);
       if(useRamble.getState().hunt)history.replaceState(history.state,'',location.pathname+location.search);
       return;
     }
     if(openRouteFragment(location.hash)){
       history.replaceState(history.state,'',location.pathname+location.search);
       return;
     }
     const shot=parseShot(location.hash);
     if(!shot||useReplay.getState().request?.episode)return;
     revisit({shot});
     // A pasted link is a single entry point. Leave the garden URL clean
     // when the reader moves on, closes the performance, or refreshes.
     history.replaceState(history.state,'',location.pathname+location.search);
   };
   follow();
   window.addEventListener('hashchange',follow);
   return ()=>window.removeEventListener('hashchange',follow);
 },[]);
 return request?<RenderGuard fallback={<OpeningNotice failed/>}><Suspense fallback={<OpeningNotice/>}><RepertoryDialog key={request.shot?request.shot.sceneId+'/'+request.shot.beatId:'manual'} request={request}/></Suspense></RenderGuard>:null;
}
function IconButton({label,onClick,children,active}:{label:string;onClick:()=>void;children:React.ReactNode;active?:boolean}){return <button className={'icon-button '+(active?'active':'')} onClick={onClick} aria-label={label} aria-pressed={active} title={label}>{children}</button>}
function Sources({refs}:{refs:string[]}){const state=useGarden();return <div className="source-list">{refs.map(id=>{const s=state.data?.sources.find(s=>s.id===id);if(!s||state.spoilerLimit!==null&&s.chapter>state.spoilerLimit)return null;return <details key={id}><summary><BookOpen size={14}/>{s.title}<ChevronRight size={14}/></summary><div className="source-body"><blockquote>{s.evidenceExcerpt}</blockquote><p>{s.paragraphLocator} · 已查阅来源</p><a href={s.url+(s.revisionId?`?oldid=${s.revisionId}`:'')} target="_blank" rel="noreferrer">查看原文与上下文 <ArrowUpRight size={13}/></a></div></details>})}</div>}
function EventRow({event}:{event:CanonEvent}){const s=useGarden();return <button className={'event-row '+(s.selectedEventId===event.id?'selected':'')} onClick={()=>s.chooseEvent(event)}><span>{chapterLabel(event.chapter)}</span><strong>{event.title}</strong><ArrowUpRight size={15}/></button>}
function Index(){const s=useGarden();const [query,setQuery]=useState('');const data=s.data!;const associations=relatedPlaces(data,s.selectedCharacterId,s.selectedChapter,s.spoilerLimit);const input=useRef<HTMLInputElement>(null),scroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{setQuery('')},[s.tab]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[query,s.spoilerLimit]);
 return <aside className={'index '+(s.indexOpen?'open':'closed')} aria-label="园林内容索引">
 <div className="index-heading"><h2>{s.tab==='places'?'园中景致':s.tab==='characters'?'园中人物':'回目拾遗'}</h2><IconButton label="收起索引" onClick={()=>useGarden.setState({indexOpen:false})}><PanelLeftClose size={17}/></IconButton></div>
 <div className="index-tabs" role="tablist" aria-label="索引分类">{[['places','地点'],['characters','人物'],['chapters','回目']].map(([tab,label])=><button role="tab" aria-selected={s.tab===tab} key={tab} onClick={()=>useGarden.setState({tab:tab as typeof s.tab})}>{label}</button>)}</div>
 <label className="search"><Search size={15}/><input ref={input} aria-label="搜索园中内容" placeholder={s.tab==='places'?'寻一处园景…':s.tab==='characters'?'寻一位故人…':'搜索回目或情节…'} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="清空搜索" onClick={()=>{setQuery('');input.current?.focus()}}><X size={13}/></button>}</label>
 <div className="index-scroll" key={s.tab} ref={scroll}>
 {s.tab!=='places'&&<RenderGuard fallback={<p className="empty">索引暂不可用，请联网后刷新。可从上方打开原著重游。</p>}>
   <Suspense fallback={<p role="status" className="empty">正在展开索引…</p>}><BookIndex query={query}/></Suspense>
 </RenderGuard>}
 {s.tab==='places'&&<div className="place-list">{data.places.filter(p=>[p.name,...p.aliases,p.theme].some(t=>t.includes(query))).map(p=>{const index=data.places.indexOf(p);return <button key={p.id} className={'place-row '+(s.selectedPlaceId===p.id?'selected':'')+((s.selectedCharacterId||s.selectedChapter)&&associations.includes(p.id)?' associated':'')} onClick={()=>s.choosePlace(p.id)}><span className="place-number">{String(index+1).padStart(2,'0')}</span><span><strong>{p.name}</strong><small>{p.theme}{data.manifest.places.find(x=>x.id===p.id)?.featured?' · 院落细览':''}</small></span><ChevronRight size={14}/></button>})}</div>}
 {s.tab==='places'&&<div className="place-list">{data.manifest.architecturalScenes?.filter(p=>[p.name,p.character].some(t=>t.includes(query))).map(p=><button key={p.id} className={'place-row architectural-scene '+(s.architecturalFocusId===p.id?'selected':'')} onClick={()=>s.focusArchitecture(p.id)}><span className="place-number">景</span><span><strong>{p.name}</strong><small>{p.character}</small></span><ChevronRight size={14}/></button>)}</div>}
 {s.tab==='places'&&!data.places.some(p=>[p.name,...p.aliases,p.theme].some(t=>t.includes(query)))&&!data.manifest.architecturalScenes?.some(p=>[p.name,p.character].some(t=>t.includes(query)))&&<p className="empty">未找到“{query}”。试试地点名或别名。</p>}
 </div><div className="index-footer"><span className="seal-small">梦</span><p>循景入书，因人见园。<small>文学空间再现 · 非唯一考据复原</small></p></div>
 </aside>;
}
function DetailPanel(){const s=useGarden(),data=s.data!;const event=data.events.find(e=>e.id===s.selectedEventId);const person=data.characters.find(c=>c.id===s.selectedCharacterId);const place=data.places.find(p=>p.id===s.selectedPlaceId);const events=LocalCanonProvider.visibleEvents(data.events,s.spoilerLimit).filter(e=>person?e.characterIds.includes(person.id):s.selectedChapter!==null&&!place?e.chapter===s.selectedChapter:place?e.displayPlaceId===place.id:false);const relationPlaces=relatedPlaces(data,person?.id??null,s.selectedChapter,s.spoilerLimit);const related=place?[...new Set([...data.characters.filter(c=>c.residencies.some(r=>r.placeId===place.id&&(s.spoilerLimit===null||r.fromChapter<=s.spoilerLimit))).map(c=>c.id),...events.flatMap(e=>e.characterIds)])]:event?.characterIds??[];const hotspot=data.manifest.places.find(p=>p.id===place?.id)?.hotspots.find(h=>h.id===s.hotspotId);
 if(!s.panelOpen)return null;
 const title=event?.title.split(' · ')[0]??person?.name??place?.name??(s.selectedChapter!==null?chapterLabel(s.selectedChapter):'园中拾遗');
 return <aside className="detail-panel" aria-label="选中内容详情" data-testid="detail-panel"><div className="drawer-handle"/><div className="detail-top"><IconButton label="关闭详情" onClick={()=>useGarden.setState({panelOpen:false})}><X size={19}/></IconButton></div><div className="detail-scroll"><h2>{title}</h2>
 <button className="go-replay" aria-haspopup="dialog" onClick={()=>revisit(event?{eventId:event.id,chapter:event.chapter}:person?{personId:person.id,library:true}:place?{placeId:place.id,library:true}:{chapter:s.selectedChapter??undefined})}><BookOpen size={16}/>{person?'循人物重游原著':event?'重游本回原著':place?'看此处的故事':'重游本回原著'}<ArrowUpRight size={16}/></button>
 {event?<><div className="detail-subtitle">{chapterLabel(event.chapter)}<span>已查阅来源</span></div><p className="detail-prose">{event.summary}</p><div className="place-context"><MapPin size={16}/><span>{event.locationCertainty==='display_only'?'展示位置':event.locationCertainty==='residency_inference'?'依居所推定':'原著地点'}：{place?.name??'未确定'}</span></div>{event.locationCertainty==='display_only'&&<p className="note">此场景用于阅读联动，原著发生地点见摘要。</p>}<h3>相关人物</h3><div className="people-chips">{event.characterIds.map(id=><button key={id} onClick={()=>s.chooseCharacter(id)}>{data.characters.find(c=>c.id===id)?.name}</button>)}</div><h3>原文依据</h3><Sources refs={event.sourceRefs}/><button className="text-button" onClick={()=>s.chooseChapter(event.chapter)}>查看本回其他情节 <ArrowRight size={15}/></button></>:
 person?<><div className="detail-subtitle">{s.spoilerLimit!==null?'《红楼梦》人物':person.aliases.join(' · ')||'《红楼梦》人物'}</div><p className="detail-prose">{s.spoilerLimit!==null&&person.introductionChapter>s.spoilerLimit?`人物资料在第${person.introductionChapter}回解锁。可调整阅读进度后查看。`:person.shortBio}</p><h3>与园景的联系</h3><p className="note">居所与事件关联，不表示人物此刻在场。</p><div className="related-places">{relationPlaces.map(id=><button key={id} onClick={()=>s.choosePlace(id)}><MapPin size={14}/>{data.places.find(p=>p.id===id)?.name}<ArrowUpRight size={14}/></button>)}{!relationPlaces.length&&<p className="empty">当前阅读进度内，暂无已核实的地点关联。</p>}</div>{data.relations.filter(r=>(r.fromId===person.id||r.toId===person.id)&&(s.spoilerLimit===null||r.validity.fromChapter<=s.spoilerLimit)).map(r=><div className="relation" key={r.label}><p>{r.label}：{data.characters.find(c=>c.id===(r.fromId===person.id?r.toId:r.fromId))?.name}</p><Sources refs={r.sourceRefs}/></div>)}<h3>相关情节 <span>{events.length}</span></h3>{events.map(e=><EventRow key={e.id} event={e}/>)}<h3>人物依据</h3><Sources refs={person.sourceRefs}/></>:
 place?<><CourtLinks key={place.id} placeId={place.id}/><ViewControls/>{lifeAvailable(place.id,s.spoilerLimit)&&<RenderGuard fallback={null}><Suspense fallback={null}><LifeVisit/></Suspense></RenderGuard>}<PlaceReference placeId={place.id}/><div className="detail-subtitle">{place.theme} · {place.id==='xiaoxiangguan'?'一帘竹影，几卷诗书':place.id==='yihongyuan'?'红香绿玉，院中日常':place.id==='hengwuyuan'?'蘅芷清芬，素室幽芳':place.id==='qiushuangzhai'?'疏朗书斋，海棠诗兴':'园林中的一处停留'}</div><p className="detail-prose">{LocalCanonProvider.placeDescription(place,data.sources,s.spoilerLimit)}</p>{hotspot&&<div className="hotspot-note"><strong>{hotspot.name}</strong><p>对应原著空间意象的设计陈设；尺寸、形制和摆位为本项目解释。</p><Sources refs={place.sourceRefs}/></div>}<div className="place-context"><Compass size={16}/><span>空间布局 · 设计解释</span></div><h3>相关人物</h3><div className="people-chips">{related.map(id=><button key={id} onClick={()=>s.chooseCharacter(id)}>{data.characters.find(c=>c.id===id)?.name}</button>)}{!related.length&&<p className="note">暂无已核实的人物关联。</p>}</div>{data.manifest.places.find(p=>p.id===place.id)?.featured&&<button className="interior-button" onClick={()=>useGarden.setState({hotspotId:s.hotspotId===place.id+'-study'?null:place.id+'-study'})}><Eye size={16}/>{s.hotspotId===place.id+'-study'?'回到完整院落':'查看屋内陈设'}</button>}<h3>此景中的故事 <span>{events.length}</span></h3>{events.length?events.map(e=><EventRow key={e.id} event={e}/>):<p className="empty">当前进度下暂无可展示的事件。</p>}{place.features?.some(f=>f.sourceRefs.some(id=>{const src=data.sources.find(x=>x.id===id);return src&&(s.spoilerLimit===null||src.chapter<=s.spoilerLimit)}))&&<><h3>原著中的形与景</h3><ul className="architecture-features">{place.features.filter(f=>f.sourceRefs.some(id=>{const src=data.sources.find(x=>x.id===id);return src&&(s.spoilerLimit===null||src.chapter<=s.spoilerLimit)})).map(f=><li key={f.text}>{f.text}</li>)}</ul><p className="note">构件关系据原文整理；尺寸、雕纹与具体摆位为设计解释。</p></>}<h3>地点来源</h3><Sources refs={place.sourceRefs}/></>:
 <><p className="detail-prose">沿着这一回的情节，在园中寻找人物与地点的交会。</p><div className="related-places">{relationPlaces.map(id=><button key={id} onClick={()=>s.choosePlace(id)}><MapPin size={14}/>{data.places.find(p=>p.id===id)?.name}<ArrowUpRight size={14}/></button>)}</div><h3>本回情节 <span>{events.length}</span></h3>{events.map(e=><EventRow key={e.id} event={e}/>)}</>}
 </div><div className="detail-footer"><BookOpen size={13}/>依据原著整理 · 摘要非逐字引文</div></aside>;
}
function MiniMap(){const s=useGarden(),m=s.data!.manifest;return <div className="minimap"><div><button onClick={()=>showBook(undefined,'map')} aria-label="打开全园图">园图</button><button onClick={()=>{s.home();useGarden.setState({planView:true})}}>俯瞰 <Maximize size={11}/></button></div><svg viewBox="-156 -156 312 306" aria-label="大观园小地图"><rect x="-147" y="-147" width="294" height="284" rx="6" fill="var(--panel-secondary)"/><path d={waterMapPath(m.lake)} fill="var(--panel-hover)" fillRule="evenodd"/>{m.pathEdges.map((e,index)=>{const a=m.pathNodes.find(n=>n.id===e.from)!.position,b=m.pathNodes.find(n=>n.id===e.to)!.position;return <line key={e.from+'-'+e.to+'-'+index} x1={a[0]} y1={a[2]} x2={b[0]} y2={b[2]} stroke="var(--border)" strokeWidth="2"/>})}{m.places.map(p=><g key={p.id} role="button" tabIndex={0} aria-label={'地图选择'+p.name} onClick={()=>s.choosePlace(p.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();s.choosePlace(p.id)}}}><circle cx={p.position[0]} cy={p.position[2]} r="9" fill="transparent"/><circle cx={p.position[0]} cy={p.position[2]} r={s.selectedPlaceId===p.id?5:3.5} fill={s.selectedPlaceId===p.id?'var(--accent)':'var(--text-muted)'} stroke="var(--text)" strokeWidth="1.5"/><title>{p.name}</title></g>)}</svg></div>}
function DailyDock(){
 const s=useGarden();
 const places=s.data!.places.filter(place=>dailyStop(place.id,s.timeOfDay));
 const index=places.findIndex(place=>place.id===s.selectedPlaceId);
 const next=places[(index+1)%places.length];
 return <div className="daily-dock" aria-label="园中日常导航">
  {!s.panelOpen&&<button onClick={()=>useGarden.setState({panelOpen:true})}>看详情</button>}
  {next&&<button onClick={()=>s.choosePlace(next.id)}>去{next.name}<ArrowRight size={14}/></button>}
  <button aria-label="结束园中日常" onClick={()=>useGarden.setState({daily:false})}><X size={16}/></button>
 </div>;
}
function TourBar(){const s=useGarden();const [chosen,setChosen]=useState('first-look');const route=s.data!.routes.find(r=>r.id===(s.tourState.routeId??chosen))!;const active=s.tourState.status!=='idle';return <footer className="tour-bar"><div className="tour-picker"><RouteIcon size={21}/><div><select aria-label="选择游园路线" id="route-select" value={route.id} disabled={active} onChange={e=>setChosen(e.target.value)}>{s.data!.routes.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></div></div><div className="tour-description">{active?<><strong>{s.data!.places.find(p=>p.id===route.orderedStops[s.tourState.index])?.name}</strong><span>{s.tourState.index+1} / {route.orderedStops.length} 站 · {s.tourState.status==='playing'?'沿路径游览中':'已暂停'}</span></>:<><strong>{route.description}</strong><span>{route.orderedStops.length} 处停留 · 策划路线，非原著完整行迹</span></>}</div><div className="tour-controls">{active?<><IconButton label="上一站" onClick={()=>s.tourStep(s.tourState.index-1)}><ChevronLeft size={18}/></IconButton><button className="tour-play" onClick={s.toggleTour}>{s.tourState.status==='playing'?<Pause size={15}/>:<Play size={15}/>}<span>{s.tourState.status==='playing'?'暂停':'继续'}</span></button><IconButton label="下一站" onClick={()=>s.tourStep(s.tourState.index+1)}><ChevronRight size={18}/></IconButton><IconButton label="退出导览" onClick={s.exitTour}><X size={18}/></IconButton></>:<button className="tour-play" onClick={()=>s.startTour(chosen)}><Play size={15}/>开始游园</button>}</div></footer>}
function Settings(){const s=useGarden();if(!s.settingsOpen)return null;return <section className="settings-panel" aria-label="游园设置"><div className="settings-title"><h2>游园设置</h2><IconButton label="关闭设置" onClick={()=>useGarden.setState({settingsOpen:false})}><X size={16}/></IconButton></div><label>画面精度<select aria-label="画面精度" value={s.qualityLevel} onChange={e=>useGarden.setState({qualityLevel:e.target.value as 'high'|'low'})}><option value="high">精细 · 局部院落与阴影</option><option value="low">轻量 · 更流畅</option></select></label><label className="check-row"><input type="checkbox" checked={s.labels} onChange={e=>useGarden.setState({labels:e.target.checked})}/>显示地点名签</label><label className="check-row"><input type="checkbox" checked={s.motion} onChange={e=>useGarden.setState({motion:e.target.checked})}/>水面与路径动态</label><div className="setting-divider"/><label className="check-row"><input type="checkbox" checked={s.spoilerLimit!==null} onChange={e=>s.setSpoiler(e.target.checked)}/>避免剧透</label><label>已读至第 {s.readingProgress} 回<input aria-label="阅读进度" type="range" min={1} max={120} value={s.readingProgress} onChange={e=>s.setSpoiler(s.spoilerLimit!==null,Number(e.target.value))}/></label><p className="note">开启后，仅显示阅读进度内的情节、人物资料与来源。</p>{s.readingTemporary&&<p className="note" role="alert">本机未能保存阅读范围，仅本页生效。下次打开前请留意防剧透设置。</p>}<SoundSettings/><div className="sound-status"><VolumeX size={15}/><span>演出音效默认关闭，可在原著重游的画面右上角开启</span></div></section>}
function SourcePage(){const s=useGarden();if(!s.sourcesOpen)return null;const sources=s.data!.sources.filter(x=>s.spoilerLimit===null||x.chapter<=s.spoilerLimit);const unique=Array.from(new Map(sources.map(x=>[x.chapter,x])).values());return <section className="sources-page" aria-label="来源与说明"><button className="text-button" onClick={()=>useGarden.setState({sourcesOpen:false})}><ArrowLeft size={16}/>返回园林</button><h1>景有所依，文有所出。</h1><p className="source-intro">这是一座依据《红楼梦》整理的文学空间。<br/>园林帮助阅读，原著为每一次联想提供落点。</p><div className="source-columns"><div><h2>关于这座园</h2><p>本项目的方位、尺寸、建筑形制与镜头路线均为设计解释，不是唯一考据复原，也不是实体大观园的测绘模型。</p><p>“原著地点”指已有明确原文依据的地点；“展示位置”用于承载发生在首版节点之外或尚待定位的情节。所有导览均为策划串联。</p><h2>本轮空间依据</h2><p>参考用户图文索引中的成对总平面与鸟瞰，将省亲建筑群置于中部，曲水绕行，院落以山石、院墙和曲径相接。沁芳桥亭、藕香榭三向接岸，以及凸碧与凹晶的上下关系，另据第17、18、38、76回核对。</p><p>总图采用<a href="https://www.sohu.com/a/206191725_410481" target="_blank" rel="noreferrer">《红楼梦建筑图解》所载方案</a>作为构图解释。原著并未给出完整测绘平面，绝对位置、距离和游览路径仍属设计推演。参考书图仅供研究，未复制到本网站。</p><h2>底本与核查</h2><p>采用维基文库《紅樓夢》分回数字文本，记录获取日期、页面修订号、原始与规范化文本哈希。网页存在简繁及用字混合，不宣称为权威校勘本。</p><p>本版依据数字文本逐条核对，尚未经红学专家审定。摘要、直接引文与另拟的演绎分开展示。</p><h2>素材与署名</h2><p>卷名题字选用 Ma Shan Zheng 马善政毛笔楷书，按标题用字裁剪。<a href="./credits/garden/mashanzheng-OFL.txt" target="_blank" rel="noreferrer">字体许可</a> · <a href="./credits/garden/source.json" target="_blank" rel="noreferrer">来源与校验记录</a>。水畔、林间和夜檐的环境声由 OpenAI Sound 生成，经剪辑后在本地播放。</p><p>园中的木石纹理、草丛、蕨类与环境光素材来自 <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a>，资产许可为 CC0 1.0。环境光与本地灯光共同呈现材质，水面在精细模式下实时反射三维场景。具体作者、哈希与衍生记录见项目资产清单。</p><h2>孙温绘本的色彩与园林</h2><p>建筑配色、彩绘檐带和花木疏密以清代孙温《红楼梦》绘本为美术依据。朱红、石绿、群青、粉白与淡金分层使用，留出庭院、石栏和水面的轮廓。图录展示有出处的绘本原图，可与三维园景对照；院落尺寸、种植位置和同景花期属于设计转译。</p><p>绘本数字图来自 <a href="https://github.com/changren-wcr/sunwen" target="_blank" rel="noreferrer">孙温《红楼梦》绘本资料库</a>，本地保存原图与校验记录。当前八类树形、庭院花卉和古建彩绘构件为本项目建模，草丛、蕨类和部分材质保留已审核的 CC0 来源。运行时全部使用本站资源。字体使用设备系统字体。</p><p>人物人体与皮肤采用 MakeHuman / MPFB 的 CC0 资源；林黛玉、薛宝钗、王熙凤的明式衣裙改编自 <a href="https://sketchfab.com/3d-models/ming-dynasty-group-embroidery-horse-skirt-set-48182a1d5ada4ddeafdb7e97b0930960" target="_blank" rel="noreferrer">Style3D CG 的明代团花祥云马面裙套装</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>），经减面、调色、身形适配、袖片重裁及骨骼绑定。人物服饰采用明式设计，属于文学人物艺术诠释。</p><p>原著为公版；数字整理依据维基文库页面的 CC BY-SA 4.0 / GFDL 声明署名。</p></div><div><h2>本版原文索引</h2><p className="note">{s.spoilerLimit!==null?'已按阅读进度隐藏后续来源。':'章节链接打开所记录修订版本。'}</p>{unique.map((source:Source)=><a className="source-chapter" key={source.chapter} href={source.url+(source.revisionId?`?oldid=${source.revisionId}`:'')} target="_blank" rel="noreferrer"><span><strong>{source.title}</strong><small>获取于 {source.retrievedAt.slice(0,10)} · 修订 {source.revisionId??'未取得'}</small></span><ArrowUpRight size={17}/></a>)}<p className="note">芦雪庵名称与形制已在第49回核对；雪日联诗地点依据第49—50回的连续场景确定。未核实的其他底本异名不进入默认数据。</p></div></div></section>}
export default function App(){const life=useLifeVisit(),thread=useThread(s=>s.open);const trip=useRamble(t=>t.trip);const s=useGarden();const clean=useVisit(s=>s.clean);const session=useCourt(c=>c.session);const noView=useCourt(c=>c.canvas.status==='unavailable');const simOpen=useSimulation(state=>state.open);const hidden=useWorldHidden();const simImmersive=useSimulation(state=>state.immersive)&&!hidden;const [error,setError]=useState('');const [retry,setRetry]=useState(0);useEffect(()=>{let live=true;const controller=new AbortController();warmApproach();new LocalCanonProvider().load(controller.signal).then(data=>{if(live){s.setData(data);setError('')}}).catch(e=>live&&setError(e.message));return()=>{live=false;controller.abort()}},[retry]);
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||!(e.target instanceof Element)||
        e.target.closest('dialog')||document.querySelector('dialog[open]')||useReplay.getState().request)return;
     const g=useGarden.getState(),sim=useSimulation.getState();
     if(useThread.getState().open){
       if(e.key==='Escape')closeThread();
       return;
     }
     if(e.key.toLowerCase()==='h'&&!e.repeat&&(!e.target.closest('input,textarea,select,[contenteditable=true]')||e.target.matches('.walk-path input[type=range]'))&&
       !sim.open&&!useCourt.getState().session&&!useVisit.getState().opened&&!g.settingsOpen&&!g.sourcesOpen&&!g.galleryOpen){
       photoMode(!useVisit.getState().clean);return;
     }
     if(e.key!=='Escape')return;
     const menu=document.querySelector<HTMLDetailsElement>('details.action-disclosure[open]');
     if(menu){menu.open=false;menu.querySelector('summary')?.focus();return;}
     if(useVisit.getState().opened){closeBook();return;}
     if(useVisit.getState().clean){photoMode(false);return;}
     if(useCourt.getState().session){leaveCourt();return;}
     if(useRamble.getState().hunt){stopSeeking();return;}
     if(useRamble.getState().trip){finishWalk();return;}
     if(g.galleryOpen){useGarden.setState({galleryOpen:false});return;}
     if(g.settingsOpen||g.sourcesOpen){useGarden.setState({settingsOpen:false,sourcesOpen:false});return;}
     if(sim.open){sim.toggle();return;}
     if(endLife())return;
     if(g.indexOpen){useGarden.setState({indexOpen:false});return;}
     if(g.panelOpen){useGarden.setState({panelOpen:false});return;}
     if(g.tourState.status!=='idle')g.exitTour();
     else if(g.selectedPlaceId||g.architecturalFocusId||g.planView||g.selectedCharacterId||g.selectedChapter)g.home();
   };
   window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[]);
 useEffect(()=>{if(hidden)useGarden.setState({selectedPlaceId:null,hotspotId:null})},[hidden]);
 const walking=!!trip&&!simOpen&&!session&&s.selectedPlaceId===trip.id&&s.tourState.status==='idle';
 useEffect(()=>{
   if(trip&&noView&&useRamble.getState().trip===trip){finishWalk();return;}
   if(trip&&(simOpen||s.selectedPlaceId!==trip.id||s.tourState.status!=='idle')&&useRamble.getState().trip===trip)finishWalk(false);
 },[trip,simOpen,s.selectedPlaceId,s.tourState.status,noView]);
 const visit=!walking&&!simOpen&&s.daily&&s.closeView&&!s.hotspotId&&s.tourState.status==='idle'&&dailyStop(s.selectedPlaceId,s.timeOfDay);
 const place=s.data?.places.find(p=>p.id===s.selectedPlaceId);const scenery=s.data?.manifest.architecturalScenes?.find(p=>p.id===s.architecturalFocusId);
 const insets=useSceneInsets(!!s.data&&s.panelOpen&&!clean,simOpen);
 // The guide exists outside the application until reviewed data is ready.
 // Move it without rebuilding the buffers or discarding the visitor's orbit.
 useLayoutEffect(()=>{
   const view=arrival();
   if(s.loaded||noView||error){
     view.done=true;
     view.detach?.();
     view.dispose?.();
     return;
   }
   if(!s.data||view.done)return;
   const host=document.getElementById('garden-arrival');
   view.choose=id=>useGarden.getState().choosePlace(id);
   view.home=()=>useGarden.getState().home();
   if(host)view.mount?.(host);
   if(view.selected&&!location.hash&&!useGarden.getState().selectedPlaceId)view.choose(view.selected);
   return ()=>{view.choose=view.home=undefined};
 },[s.data,s.loaded,noView,error]);
 useLayoutEffect(()=>{
   if(!s.data||s.loaded)return;
   const view=arrival(),g=useGarden.getState();
   if(!g.selectedPlaceId&&s.tourState.revision)view.reset?.();
   view.visitor={id:g.selectedPlaceId,labels:g.labels&&!g.planView&&!g.architecturalFocusId,close:g.closeView};
   view.sync?.(g.selectedPlaceId,view.visitor.labels,g.closeView);
 },[s.data,s.loaded,s.selectedPlaceId,s.labels,s.planView,s.closeView,s.tourState.revision,s.architecturalFocusId]);
 if(!s.data&&!error)return null;
 if(!s.data)return <main className="boot"><img className="brand-mark" src={gardenMark} width="64" height="64" alt=""/><h1>大观园 · 入梦</h1><p role="alert">{error}</p><button onClick={()=>setRetry(retry+1)}><RotateCcw size={16}/>重新加载资料</button><p><a href="./reading.html">网络较慢？先打开轻量阅读</a></p></main>;
 const exploring=!thread&&!simOpen&&!session&&!clean&&!walking;
 const idle=s.tourState.status==='idle';
 const front=exploring&&idle&&!place&&!scenery&&!s.selectedChapter&&!s.selectedCharacterId&&!s.planView&&!s.indexOpen&&!s.panelOpen;
 return <div className={"app-shell garden-site"+(noView?' paper-site':'')+(walking?' walking':'')+(clean?' picture-mode':'')+(front?' at-entrance':'')+(!idle?' on-tour':'')+(s.indexOpen?' browsing-index':'')+(session||thread?' on-site':'')+(thread?' in-thread':'')+(simOpen?' simulation-open':'')+(simOpen&&simImmersive?' simulation-immersive':'')+(s.panelOpen&&s.selectedPlaceId&&s.tourState.status==='idle'?' reading-place':'')}><a className="skip-link" href="#garden-main">跳转到园林内容</a><WorkspaceHeader/>
 <div className="workspace">{!simOpen&&<Index/>}<main id="garden-main" className={'garden-main '+(s.panelOpen?'has-detail':'')} tabIndex={-1}>
 {front&&!noView&&!s.loaded&&<svg aria-hidden="true" className="arrival-sky" viewBox="0 0 1440 860" preserveAspectRatio="xMidYMid slice"><use href="#dream-gate"/></svg>}
 {!noView&&!s.loaded&&<div id="garden-arrival" style={insets}/>}
 <SceneBoundary><Suspense fallback={<div className="scene-loading" role="status">园林正在后台展开<small>阅读与推演已可使用</small></div>}><GardenEntry manifest={s.data.manifest} insets={insets}/></Suspense></SceneBoundary>
 {simOpen&&!hidden&&<RenderGuard fallback={<div className="scene-loading replay-loading" role="alert">推演画面未能打开。<button onClick={()=>useSimulation.getState().toggle()}>返回园景</button></div>}><Suspense fallback={null}><SimulationStage/></Suspense></RenderGuard>}
 {thread?<ThreadEntry/>:session&&<CourtEntry session={session}/>}
 {front&&!noView&&<Entrance/>}
 {walking&&trip&&<WalkPanel key={trip.id} args={{trip}} loading={<WalkStatus/>} fallback={<WalkStatus failed/>}/>}
 {clean&&<Postcard/>}
 {exploring&&!s.indexOpen&&<div className="scene-heading">
   <button className="index-launch" aria-label="展开索引" onClick={()=>useGarden.setState({indexOpen:true,panelOpen:false})}>
     <PanelLeftOpen size={17}/><span>索引</span>
   </button>
   <button className="atlas-launch" aria-label="展开园图" onClick={()=>showBook(undefined,'map')}><MapIcon size={17}/><span>园图</span></button>
   {idle&&!noView&&(front||place||s.planView)&&<button className="walk-launch" aria-label={place?'步游'+place.name:'入园步游'} title="入园步游，循文寻景" onClick={()=>beginWalk(place?.id)}><Footprints size={17}/><span>步游寻景</span></button>}
   {!front&&!s.panelOpen&&idle&&(place||s.selectedChapter||s.selectedCharacterId)&&
    <button className="reopen-place" onClick={()=>useGarden.setState({panelOpen:true})}><span>{place?.name??(s.selectedCharacterId?'人物':'回目')}</span><ChevronRight size={15}/></button>}
 </div>}
 {exploring&&scenery&&!s.indexOpen&&<div className="scenery-title"><h1>{scenery.name}</h1><p>{scenery.character}</p></div>}
 <div className="garden-view-tools"><IconButton label="回到全园" onClick={()=>{arrival().reset?.();s.home();useGarden.setState({indexOpen:false});}}><Home size={18}/></IconButton>{idle&&<button className="open-camera" aria-label="取景留影" title="取景留影 (H)" disabled={!s.loaded} onClick={()=>photoMode(true)}><Camera size={18}/></button>}<Disclosure label={<><SlidersHorizontal size={17}/><span>视图</span></>}><AtmosphereControl/><div className="season-control" role="group" aria-label="游园时节">{(['spring','summer','autumn','winter'] as const).map((season,i)=><button key={season} aria-pressed={s.season===season} onClick={()=>useGarden.setState({season})}>{['春','夏','秋','冬'][i]}</button>)}</div><DailyControl/><button aria-label="切换地点名签" aria-pressed={s.labels} onClick={()=>useGarden.setState({labels:!s.labels})}><MapPin size={16}/>地点名签</button><button aria-label="俯瞰全园布局" aria-pressed={s.planView} onClick={()=>{s.home();useGarden.setState({planView:true})}}><Compass size={16}/>俯瞰全园</button></Disclosure></div>
 {!noView&&<div className="scene-bottom"><MiniMap/><div className="scene-caption"><span><span className="live-dot"/>{s.qualityLevel==='high'?'精细园景':'轻量园景'}{s.spoilerLimit!==null&&` · 已读至第${s.spoilerLimit}回`}</span><p><span className="desktop-gesture">拖动旋转 · 滚轮缩放 · 右键平移</span><span className="mobile-gesture">单指旋转 · 双指缩放与平移</span></p><small>依据原著整理的文学空间再现</small></div></div>}
 {!simOpen&&!walking&&!thread&&<DetailPanel/>}<Settings/><SourcePage/><ReferenceGallery/><StoryHost/>
 </main><SimulationEntry/></div>{!noView&&<div className={'bottom-area'+(life?' life-active':visit?' daily-active':'')}>{life?<RenderGuard fallback={null} onFailure={endLife}><Suspense fallback={null}><LifeDock/></Suspense></RenderGuard>:visit?<DailyDock/>:<TourBar/>}</div>}<ReadingBook/><OpenRepertory/></div>;
}
