import {SlowStart,useSurface,useReveal} from '../Surface';
import {Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useGLTF} from '@react-three/drei';
import {setURL} from '../resources';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {PerspectiveCamera,Vector3,PCFSoftShadowMap,ACESFilmicToneMapping} from 'three';
import {Check,ChevronLeft,ChevronRight,EyeOff,Footprints,Image,RotateCcw,X} from 'lucide-react';
import {Architecture,Lighting,StageError} from '../Stage';
import {FlowerHill} from '../hill/FlowerHill';
import {scoreFor} from '../score';
import {steps,story,type Place} from '../journey';
import type {Settings} from '../profile';
import {stride} from '../foley';
import {footfall,soundscape} from '../sound';
import {walkAt,walkLength,walkStops,paths} from './paths';
import {bare,bound,inReach,pan,places,rememberView,subjects,zoom,type Composition} from './album';
import './walk.css';

type Input=ReturnType<typeof inputs>;
const inputs=()=>({
  pose:bare(),keys:new Set<string>(),target:null as number|null,live:false,ready:false,
  guide:'',hit:'',drag:null as [number,number]|null,dirty:true,
});
type Output={title:string;fov:number;u:number;hit:string;near:string;moving:boolean};
function Rover({place,data,settings,update}:{place:Place;data:Input;settings:Settings;update:(v:Output)=>void}){
  const {camera,gl,size,scene}=useThree();
  const warm=useRef(false);
  useLayoutEffect(()=>{
    // Pre-link variants for the walls and doors beyond the first turn.
    // Synchronous rendering still works on drivers lacking parallel compile.
    let mounted=true;
    warm.current=false;
    const done=()=>{if(mounted){warm.current=true;data.dirty=true;}};
    if(place==='gate')void gl.compileAsync(scene,camera).then(done,done);
    else done();
    return ()=>{mounted=false;};
  },[camera,gl,scene,place,data]);
  useLayoutEffect(()=>{data.dirty=true;},[size.width,size.height,data]);
  const phase=useRef(.55),marker=useMemo(()=>new Vector3(),[]);
  const length=walkLength(place);
  const pace=useMemo(()=>stride(place),[place]);
  const points=useMemo(()=>walkStops(place),[place]);
  const targets=story.rambles[place].targets;
  const score=useMemo(()=>{
    const base=steps.find(n=>n.id===story.rambles[place].beat)!;
    const p=scoreFor(base);
    return {...p,visible:[],id:'walk/'+place,demoProps:()=>({gate:.921,window:.81})};
  },[place]);
  const prior=useRef(-1);
  useFrame((_,dt)=>{
    if(document.hidden||!(camera instanceof PerspectiveCamera))return;
    const d=Math.min(.069,dt),pose=data.pose,from=pose.u;
    const jump=settings.still&&data.target!==null;
    const key=(a:string,b:string)=>Number(data.keys.has(a)||data.keys.has(b));
    const advance=key('w','arrowup')-key('s','arrowdown');
    const yaw=key('d','arrowright')-key('a','arrowleft');
    if(advance){
      pose.u=bound(pose.u+advance*d*(data.keys.has('shift')?2.1:1.19)/length);
      data.target=null;
    }
    if(yaw||key('v','b'))pan(pose,-yaw*d*.88,(Number(data.keys.has('v'))-Number(data.keys.has('b')))*d*.67);
    if(data.target!==null){
      const diff=data.target-pose.u,step=d*1.34/length;
      if(settings.still||Math.abs(diff)<=step){pose.u=data.target;data.target=null;}
      else pose.u+=Math.sign(diff)*step;
    }
    if(from!==pose.u&&!jump&&data.ready){
      const contact=pace((pose.u-from)*length);
      if(contact)footfall(contact);
    }
    if(!data.dirty&&!yaw&&!data.keys.size&&Math.abs(prior.current-pose.u)<.0001)return;
    data.dirty=false;prior.current=pose.u;
    const {eye,aim}=walkAt(place,pose.u);
    camera.position.fromArray(eye);
    camera.lookAt(...aim);
    camera.rotateY(pose.yaw);camera.rotateX(pose.pitch);
    if(camera.fov!==pose.fov){camera.fov=pose.fov;camera.updateProjectionMatrix();}
    const near=targets.find(t=>inReach(pose.u,t[2]));
    const host=gl.domElement.closest<HTMLElement>('.ramble');
    data.hit='';
    if(near&&host){
      camera.updateMatrixWorld();
      marker.fromArray(near[3]).project(camera);
      if(marker.z>0&&marker.z<1&&Math.abs(marker.x)<.52&&Math.abs(marker.y)<.53){
        data.hit=near[0];
        host.style.setProperty('--pin-x',(50+marker.x*50)+'%');
        host.style.setProperty('--pin-y',(50-marker.y*50)+'%');
      }
    }
    let i=0;
    for(let j=1;j<points.length;j++)if(Math.abs(points[j]-pose.u)<Math.abs(points[i]-pose.u))i=j;
    if(!warm.current)return;
    data.ready=true;
    update({title:paths[place][i].name,hit:data.hit,near:near?.[0]??'',moving:data.target!==null,u:Math.round(pose.u*1000),fov:Math.round(pose.fov)});
  },-5);
  return <>
    <Lighting score={score} settings={settings}/>
    {place==='peach'?<FlowerHill side="back" beat="grave" phase={phase} full={settings.quality==='full'} still={settings.still}/>:
      <Architecture score={score} settings={settings} phase={phase} frame={null}/>}
  </>;
}

type Props={place:Place;switchTo:(p:Place)=>void;settings:Settings;album:Composition[];save:(a:Composition[])=>void;leave:()=>void};
export default function Walk({place,switchTo,settings,album,save,leave}:Props){
  const [revision,fresh]=useState(0);
  const [lost,lose]=useState(false),[hidden,hide]=useState(false);
  const data=useMemo(inputs,[place,revision]);
  const [read,set]=useState<Output|null>(null);
  const surface=useSurface(lose);
  const tap=useReveal(hidden?()=>hide(false):undefined);
  const [info,explain]=useState(false);
  const [note,show]=useState('');
  const content=story.rambles[place];
  const full=settings.quality==='full';
  const seen=(key:string)=>album.find(a=>a.key===key);
  const next=content.targets.find(t=>!seen(t[0]));
  const selected=content.targets.find(t=>t[0]===note);
  const nearest=content.targets.find(t=>t[0]===read?.near);
  const timer=useRef(0);
  function stop(){
    data.target=null;data.keys.clear();data.drag=null;data.dirty=true;
  }
  function move(u:number,offset?:Composition){
    stop();show('');explain(false);
    data.pose=offset?{...offset}:{...bare(),u:bound(u)};
  }
  function choose(place2:Place){stop();hide(false);show('');explain(false);if(place2!==place){set(null);switchTo(place2);}}
  function center(){
    data.pose={...bare(),u:data.pose.u};data.dirty=true;show('');
  }
  function picture(){
    const k=data.hit;
    if(!k||!data.ready)return;
    stop();
    save(rememberView(album,{...data.pose,key:k}));show(k);
    clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>show(''),5400);
  }
  function seek(u:number){
    stop();center();explain(false);data.target=u;
  }
  useLayoutEffect(()=>{set(null);},[data]);
  useEffect(()=>{
    void soundscape(steps.find(n=>n.id===content.beat)!).catch(()=>{});
    return ()=>{clearTimeout(timer.current);void soundscape(null);};
  },[content]);
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
      const k=e.key.toLowerCase();
      if(e.target instanceof HTMLInputElement&&k.startsWith('arrow'))return;
      if(e.repeat&&['h','f','escape',' ','1','2','3','r'].includes(k)){e.preventDefault();return;}
      if(hidden&&k==='tab'){e.preventDefault();hide(false);return;}
      if(k==='escape'){
        if(hidden)hide(false);
        else if(info)explain(false);
        else leave();
      }else if(k==='h')hide(!hidden);
      else if(k==='f')picture();
      else if(k===' '&&!(e.target instanceof HTMLButtonElement)){if(data.target!==null)stop();else seek(data.pose.u>.99?0:1);}
      else if(k==='r')center();
      else if(k==='-'||k==='='){zoom(data.pose,k==='-'?3:-3);data.dirty=true;}
      else if(['1','2','3'].includes(k))choose(places[Number(k)-1]);
      else if(k==='shift'||k.startsWith('arrow')||['w','a','s','d','v','b'].includes(k)){
        data.keys.add(k);show('');explain(false);
      }else return;
      e.preventDefault();
    }
    const release=(e:KeyboardEvent)=>{data.keys.delete(e.key.toLowerCase());data.dirty=true;};
    const blur=()=>stop();
    window.addEventListener('keydown',handle);
    window.addEventListener('keyup',release);
    window.addEventListener('blur',blur);
    return ()=>{window.removeEventListener('keydown',handle);window.removeEventListener('keyup',release);window.removeEventListener('blur',blur);};
  });
  const retry=()=>{if(place!=='peach')useGLTF.clear(setURL(place));lose(false);fresh(n=>n+1);};
  const entry=()=>{if(read?.moving)stop();else seek(data.pose.u>.99?0:1);};
  return <div className={'ramble'+(hidden?' clean':'')} data-walk={lost?'lost':read?'ready':'loading'} data-garden={place}>
    <div className="stage" ref={surface} {...tap}
      onPointerDown={e=>{if(e.button!==0||(e.target as Element).closest('button'))return;stop();explain(false);show('');data.drag=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{if(!data.drag)return;pan(data.pose,(e.clientX-data.drag[0])*.0036,(e.clientY-data.drag[1])*.0034);
        data.drag=[e.clientX,e.clientY];data.dirty=true;}}
      onLostPointerCapture={()=>data.drag=null}
      onDoubleClick={center} onWheel={e=>{zoom(data.pose,Math.sign(e.deltaY)*2);data.dirty=true;}}>
      {!lost&&!read&&<SlowStart key={place+revision} retry={retry}/>}
      <StageError key={revision} retry={retry}>
        {lost?<div className="lost-stage"><button onClick={retry}>恢复画面</button></div>:
        <Canvas dpr={full?[1,1.45]:.84} shadows={full?{type:PCFSoftShadowMap}:false}
          gl={{antialias:true,alpha:false,toneMapping:ACESFilmicToneMapping,toneMappingExposure:1.03}}
          camera={{near:.032,far:85,fov:52,position:[0,1,4]}}>
          <Suspense fallback={null}><Rover key={place} place={place} settings={settings} data={data} update={set}/></Suspense>
        </Canvas>}
      </StageError>
    </div>
    {!read&&!lost&&<div className="busy">步入{content.name}…</div>}
    {!hidden&&<>
      <div className="shade"/>
      <header className="walk-head">
        <b>园中拾景</b>
        {places.map((v,i)=><button key={v} aria-pressed={place===v} onClick={()=>choose(v)}><small>{i+1}</small>{story.rambles[v].name}</button>)}
        <span/>
        <button onClick={()=>{stop();explain(!info);}}>书中与眼前</button>
        <button aria-label="隐藏界面 H" onClick={()=>hide(true)}><EyeOff/> H</button>
        <button onClick={leave} aria-label="退出漫游"><X/>返回</button>
      </header>
      {info&&<aside className="walk-facts"><h2>{content.name}</h2>
        <blockquote lang="zh-Hant">{content.source[2]}</blockquote>
        <small>《红楼梦》第 {content.source[0]} 回 · 第 {content.source[1]} 段</small>
        <p>{content.basis}</p>
        <p>顺游线步行，拖动转头，滚轮变焦，双击回正。按 F 留景，沿途九景可随时回看。画册在本机存下你的取景位置与角度。</p>
        <button onClick={()=>explain(false)}>合上</button>
      </aside>}
      {!info&&read&&<>
        {read.hit&&<div className="reticle" aria-hidden="true"><i/></div>}
        <div className="walk-notes" aria-live="polite">
          <div>{album.length===subjects.length?'九景齐收':'我的画册'} <small>{album.length} / {subjects.length}</small></div>
          <nav>{content.targets.map(([key,name,u])=>
            <button key={key} className={read.near===key?'here':''} onClick={()=>{
              const saved=seen(key);if(saved){move(saved.u,saved);show(key);}else seek(u);}}>
              {seen(key)?<Check/>:<Image/>} {name}
            </button>)}</nav>
          <p>{selected?.[5]??(nearest?(read.hit?'已入画。按 F 记下这个角度。':'转动视线找一找'+nearest[1]+'，双击画面可回正。'):next?.[4]??'这一处的景都收齐了。点景名，再看一眼。')}</p>
        </div>
        <div className="route-panel">
          <div><b>{read.title}</b><small>视角 {read.fov}°</small></div>
          <button title="后退一步" onClick={()=>move(data.pose.u-.05)}><ChevronLeft/></button>
          <div className="walk-progress">
            {content.targets.map(([id,,u])=><i key={id} style={{left:u*100+'%'}} className={seen(id)?'found':''}/>)}
            <input aria-label="游线位置" min="0" max="1000" value={read.u} type="range" onChange={e=>move(Number(e.target.value)/1000)}/>
          </div>
          <button title="前进一步" onClick={()=>move(data.pose.u+.05)}><ChevronRight/></button>
          <button onClick={entry}><Footprints/>{read.moving?'停步':read.u>990?'折返':'漫步'}</button>
          <button onClick={center} title="回正 R" aria-label="回正"><RotateCcw/></button>
          <button className="add-photo" onClick={picture} disabled={!read.hit}><Image/>{seen(read.hit)?'重题':'留景'} F</button>
        </div>
        {settings.hints&&<div className="hint">W S 行走 · 拖动环顾 · 滚轮变焦 · 点景名寻路 · H 隐藏 · Esc 返回</div>}
      </>}
    </>}
  </div>;
}
