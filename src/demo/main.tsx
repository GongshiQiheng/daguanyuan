import {projectionFor,takeAlternative} from './outcomes';
import {useReadingClock,readingTime,journalKey,startingProof,type Leaf} from './reading';
import Parallel from './Parallel';
import {pairFor,type Pair} from './counterpoint';
import {GameError} from './Surface';
import {Camera as Capture} from 'lucide-react';
import {CameraDesk,reading,nextAngle,labelAngle} from './Camera';
import {Coda,Journal} from './Journal';
import {Keepsake} from './Keepsake';
import {Saves} from './Saves';
import {Handle} from './Handle';
import {gestures,resetControl} from './gesture';
import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {BookOpen,Columns2,ChevronRight,CircleHelp,Feather,Focus,Menu,RotateCcw,Settings2,Volume2,VolumeX,X} from 'lucide-react';
import {first,move,canGo,story,names,locationOf,unlocked,type Run,type Place} from './journey';
import {readProfile,secureRecovery,persist,snapshot,resume,remember,type Profile,type Settings,type Disk} from './profile';
import {levels,unlock,cue,soundscape} from './sound';
import type {Angle} from './score';
import {Folio} from './Folio';
import './style.css';
const DualScene=lazy(()=>import('./DualScene').then(m=>({default:m.DualScene})));
const CompletedScene=lazy(()=>import('./DualScene').then(m=>({default:m.CompletedScene})));
const Stage=lazy(()=>import('./Stage'));
const Walk=lazy(()=>import('./walk/Walk'));
type Panel='card'|'pause'|'settings'|'notes'|'source'|'save'|'credits'|'help';
const disk:Disk={getItem:key=>localStorage.getItem(key),setItem:(key,payload)=>localStorage.setItem(key,payload)};
const init=readProfile(disk);
const writing=!init.blocked&&(!init.damaged||init.profile.sequence>0||secureRecovery(disk));
function App(){
  const [profile,put]=useState(init.profile);
  const data=useRef(profile),pending=useRef(false);
  const [warning,warn]=useState(init.blocked?'无法读取存档，这次进度仅保留在本次运行中。':init.damaged?profile.sequence?'已用上一次有效存档恢复。':writing?'旧档无法辨认，已在本机单独保留。':'无法保留旧档，暂不写入本机。':'');
  const [place,travel]=useState<Place|null>(null);
  const [game,show]=useState<Run|null>(null);
  const [pair,setPair]=useState<Pair>();
  const [proofKey,selectProof]=useState<string>();
  const resumeFocus=useRef<HTMLElement|null>(null);
  const [panel,turn]=useState<Panel|null>(null);
  const [leaf,bookmark]=useState<Leaf>('notes');
  const trail=useRef<Panel[]>([]);
  const keys=useRef(false);
  const lastFocus=useRef<HTMLElement|null>(null);
  const [pageFrame,seekPage]=useState(0);
  function open(next:Panel|null){
    if(next==='source'){
      if(!node||busy)return;
      seekPage(reader.cursor);
      tell('');
    }
    if(next===null)trail.current=[];
    else if(panel)trail.current.push(panel);
    else lastFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(next==='notes'){bookmark('notes');selectProof(game?startingProof(game,profile.studied??[]):undefined);}
    turn(next);
  }
  function read(section:Leaf){if(panel!=='notes')open('notes');bookmark(section);}
  const [angle,look]=useState<Angle>('normal');
  const [framing,setFrame]=useState<number|null>(null);
  const [clean,hide]=useState(false);
  const [writingLine,inscribe]=useState(false);
  const photographing=useRef(false);
  const [focus,zoom]=useState<string>();
  const [take,repeat]=useState(0);
  const [continuous,setContinuous]=useState(false);
  const [ready,mark]=useState(''),[ended,finish]=useState('');
  const [full,setFull]=useState(false);
  const [flash,tell]=useState('');
  const [confirm,ask]=useState<number|null>(null);
  const [reload,refresh]=useState(0);
  const settings=profile.settings;
  const node=game?.current;
  const newlyKnown=node?story.proofs.find(q=>q.available===node.id):undefined;
  function together(key?:string){
    if(!game||busy||framing!==null||pair&&key===pair.proof.key)return;
    const next=pairFor(game,key);
    if(!next){toast('到下一处园景，便可回看门里门外。');return;}
    if(!pair)resumeFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setPair(next);
  }
  function predict(key='voice',answer?:string,tomorrow=false){
    if(!game||game.current||panel||place)return;
    const next=projectionFor(game,key,answer,tomorrow);
    if(!next||pair?.id===next.id)return;
    if(!pair)resumeFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(pair?.projection)next.pan(pair.snapshot().divide);
    setPair(next);
  }
  function depart(){
    if(!game||!pair?.projection)return;
    const next=takeAlternative(game,pair.projection);
    if(next===game)return;
    setPair(undefined);start(next);
    toast('前一梦已留存，从这里接着走');
  }
  function returnFromPair(compare=false){
    setPair(undefined);
    if(compare){
      read('prove');
      selectProof(pair?.proof.key);
    }
    const focus=resumeFocus.current;
    requestAnimationFrame(()=>{(focus?.isConnected?focus:document.querySelector<HTMLElement>('.veil button')??document.getElementById('main'))?.focus({preventScroll:true});});
  }
  const ticket=node?.id+'/'+take;
  // A recorded hill inspection proves the walk is already over, even on reload.
  const control=useMemo(()=>resetControl(!!node?.act&&!!game?.opened.length),[ticket]);
  const reader=useMemo(reading,[ticket]);
  function photograph(){
    if(!node||busy)return;
    if(framing===null){tell('');inscribe(false);hide(false);setFrame(reader.cursor);}
    else{setFrame(null);hide(false);document.getElementById('main')?.focus({preventScroll:true});}
  }
  function conceal(){
    if(!node||busy)return;
    if(framing===null){inscribe(false);setFrame(reader.cursor);}
    if(!clean)tell('');
    hide(x=>!x);
  }
  const action=node?.act&&!game?.opened.length&&ended!==ticket?node.act:null;
  const point=node?.inspect?.find(p=>p.key===focus);
  const guess=node?.deduce?.find(a=>a.key===game?.reply);
  const shownLine=action?gestures[action].thought:point?.detail??guess?.detail??node?.line;
  const section=node&&story.sections[node.section];
  function ramble(){unlock(settings);travel('gate');}
  const complete=profile.completed??!!(profile.active&&!resume(profile.active).current);
  const busy=!!node&&ready!==ticket;
  const back=useRef<HTMLButtonElement>(null);
  const msg=useRef(0);
  function toast(text:string){tell(text);clearTimeout(msg.current);msg.current=window.setTimeout(()=>tell(''),2400);}
  const save=useCallback((change:Partial<Profile>)=>{
    const candidate={...data.current,...change};
    const saved=writing?persist(disk,candidate):null;
    pending.current=!saved;
    warn(saved?'':'本机存档写入失败，进度目前仅保留在本次运行中。');
    data.current=saved??candidate;put(data.current);
  },[]);
  function change(options:Partial<Settings>){
    const s={...settings,...options};unlock(s);save({settings:s});
  }
  function start(r:Run,keep=true){
    unlock(settings);
    if(keep||!r.current)setContinuous(false);
    const old=data.current,copy=keep?remember(old,old.active):old;
    const active=snapshot(r);
    save({...(!r.current?remember(copy,active):copy),active,completed:complete||!r.current});
    if(!keep&&r.current?.id===node?.id){
      if(r.focus!==game?.focus)zoom(r.focus??undefined);
    }else{
      zoom(r.focus??undefined);look('normal');repeat(x=>x+1);
    }
    show(r);open(null);ask(null);
  }
  function choose(key:string){
    if(!game||busy||!node||framing!==null)return;
    if(action)return;
    if(node.inspect?.some(x=>x.key===key)){
      if(node.ordered&&node.inspect.findIndex(x=>x.key===key)>game.opened.length)return;
      zoom(key);
      const sound=node.inspect.find(x=>x.key===key)?.sound;
      if(sound)void cue(sound).catch(()=>toast("环境声无法播放，可继续看字幕"));
    }
    const r=move(game,key);
    if(r!==game){
      if(node.choice?.some(a=>a.key===key&&!a.canon)){
        save(remember(data.current,data.current.active));toast('岔路已留存，可在手记中返回此刻');
      }
      start(r,false);
    }
  }
  function advance(){
    if(!game||!node||busy)return;
    if(action){control.auto=true;return;}
    if(point){zoom(undefined);return;}
    if(canGo(game)){choose('next');return;}
    if(node.inspect){
      const todo=node.inspect.find(p=>!game.opened.includes(p.key));
      if(todo)choose(todo.key);
    }
  }
  const interval=readingTime(node);
  useReadingClock(ticket,continuous&&!busy&&!pair&&!panel&&framing===null?interval:null,ended===ticket,advance);
  function home(){
    if(pending.current)save({});
    setContinuous(false);open(null);show(null);zoom(undefined);ask(null);
  }
  async function saveImage(){
    if(!window.gardenDesktop||photographing.current)return;
    const host=document.getElementById('main');
    photographing.current=true;
    host?.classList.add('shoot');
    try{
      await new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())));
      const result=await window.gardenDesktop.savePicture();
      if(result==='saved')toast('画面已保存');
      if(result==='extension')toast('请用 .png 作为图片后缀');
      if(result==='failed')toast('画面未能保存，请换个位置重试');
    }catch{toast('画面未能保存');}
    finally{host?.classList.remove('shoot');photographing.current=false;}
  }
  async function fullscreen(){
    try{
      if(window.gardenDesktop)setFull(await window.gardenDesktop.setFullscreen(!full));
      else if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{toast('请用系统全屏键切换窗口');}
  }
  function backOne(){
    if(panel){if(confirm!==null)ask(null);else turn(trail.current.pop()??null);return;}
    if(framing!==null){if(clean)hide(false);else photograph();return;}
    if(point){zoom(undefined);return;}
    if(game)open('pause');
  }
  useEffect(()=>{
    const flush=()=>{if(pending.current)save({});};
    const sync=(e:Event)=>setFull(e.type==='fullscreenchange'?!!document.fullscreenElement:!!(e as CustomEvent).detail);
    void window.gardenDesktop?.isFullscreen().then(setFull);
    window.addEventListener('garden-fullscreen-change',sync);
    document.addEventListener('fullscreenchange',sync);
    window.addEventListener('pagehide',flush);
    window.addEventListener('garden-before-quit',flush);
    return ()=>{window.removeEventListener('garden-fullscreen-change',sync);document.removeEventListener('fullscreenchange',sync);window.removeEventListener('garden-before-quit',flush);window.removeEventListener('pagehide',flush);};
  },[save]);
  useEffect(()=>{levels(settings,!!panel);},[settings,panel]);
  useEffect(()=>{
    // Decode a single opening cast before the player leaves the title.
    if(game||place)return;
    const warm=()=>void import('./Stage').then(m=>m.prepare(resume(data.current.active).current??first().current!)).catch(()=>{});
    if(!window.requestIdleCallback){const t=window.setTimeout(warm,370);return ()=>clearTimeout(t);}
    const id=window.requestIdleCallback(warm,{timeout:1300});
    return ()=>window.cancelIdleCallback(id);
  },[game,place]);
  useEffect(()=>{
    if(place)return;
    void soundscape(pair?.parts[0]??node??null,!!game&&!node&&!pair).catch(()=>toast('声音未能载入，仍可看字幕游玩'));
    return ()=>{void cue();};
  },[node,!!game,place,pair]);
  useEffect(()=>{if(panel)back.current?.focus({preventScroll:true});else{
    (lastFocus.current?.isConnected?lastFocus.current:document.getElementById('main'))?.focus({preventScroll:true});
    lastFocus.current=null;
  }},[panel,node]);
  useLayoutEffect(()=>{ask(null);},[panel]);
  useEffect(()=>{
    const pointer=()=>{keys.current=false;};
    const handle=(event:KeyboardEvent)=>{
      if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
      if(event.key==='F8'&&window.gardenDesktop){event.preventDefault();if(!event.repeat)void saveImage();return;}
      if(pair){if(!event.repeat&&event.key.toLowerCase()==='m')change({mute:!settings.mute});return;}
      if(place){
        if(!event.repeat&&event.key.toLowerCase()==='m')change({mute:!settings.mute});
        return;
      }
      if(event.key==='Tab')keys.current=true;
      const key=event.key.toLowerCase();
      if(event.repeat&&key!=='tab'&&!(event.target instanceof HTMLInputElement)){
        if([' ','escape','enter'].includes(key))event.preventDefault();
        return;
      }
      if(key==='f11'&&!window.gardenDesktop){event.preventDefault();void fullscreen();return;}
      if(key==='escape'){event.preventDefault();backOne();return;}
      if(key==='tab'&&framing!==null&&clean){event.preventDefault();hide(false);return;}
      if(key==='tab'&&panel){
        const list=[...document.querySelectorAll<HTMLElement>('.dialog button:not(:disabled),.dialog input,.dialog [tabindex="0"]')];
        const last=list.at(-1);
        if(event.shiftKey&&document.activeElement===list[0]){event.preventDefault();last?.focus();}
        if(!event.shiftKey&&document.activeElement===last){event.preventDefault();list[0]?.focus();}
      }
      if(key==='m'){change({mute:!settings.mute});return;}
      if(panel==='notes'){
        const tab=journalKey(key,leaf);
        if(tab===null)backOne();
        else if(tab)bookmark(tab);
        else if(key==='v')together(leaf==='prove'?proofKey:undefined);
        return;
      }
      if(panel){if(key==='r'&&panel==='source'||key==='k'&&panel==='card')backOne();return;}
      if(key==='i'&&framing!==null){event.preventDefault();inscribe(v=>!v);return;}
      if(key==='p'&&node){event.preventDefault();photograph();return;}
      if(key==='h'&&node){event.preventDefault();conceal();return;}
      if(key==='c'&&node){look(nextAngle(angle));return;}
      if(framing!==null)return;
      if(key==='x'&&game&&!node){predict();return;}
      if(key==='k'&&game&&!node){open('card');return;}
      const tab=journalKey(key);
      if(tab&&game){read(tab);return;}
      if(key==='a'&&node){setContinuous(v=>!v);return;}
      if(key==='v'&&game){together();return;}
      if(!game&&key==='enter'&&!(event.target instanceof HTMLButtonElement)){event.preventDefault();start(resume(profile.active),false);return;}
      if(!node)return;
      if(action&&((key==='w'||key==='arrowup')&&gestures[action].direction===-1||(key==='s'||key==='arrowdown')&&gestures[action].direction===1)){event.preventDefault();advance();return;}
      if(key==='r'){open('source');return;}
      if(key===' '||key==='enter'){
        if(event.target instanceof HTMLButtonElement&&keys.current)return;
        event.preventDefault();advance();return;
      }
      if(/^[1-9]$/.test(key)){
        const item=(node.choice??node.deduce??node.inspect)?.[Number(key)-1];
        if(item)choose(item.key);
      }
    };
    window.addEventListener('keydown',handle);
    window.addEventListener('pointerdown',pointer,true);
    return ()=>{window.removeEventListener('keydown',handle);window.removeEventListener('pointerdown',pointer,true);};
  });
  const display=(r:Run)=>r.current?story.sections[r.current.section].name+' · '+names(r.current.role):'已结章';
  return <main id="main" tabIndex={-1} data-demo-screen={place?'walk':!game?'title':node?'story':'end'}
    className={(settings.large?'large ':'')+(settings.still?'still':'')+(pair?' mirrored':'')+(panel==='source'?' in-volume':'')}>
    {place?<Suspense fallback={<div className="busy">步入园中…</div>}><Walk place={place} switchTo={travel} settings={settings}
      album={profile.album??[]} save={album=>save({album,completed:true})} leave={()=>travel(null)}/></Suspense>:!game?<div inert={!!panel} className={'front'+(complete?' cleared':'')}>
      <div className="brand"><div className="scroll"><i/> 红楼梦 · 第二十六至二十八回 <i/></div>
        <h1>大观园<span>入梦</span></h1>
        <h2>门里没听清 <small>试玩版</small></h2>
        <nav>
          {profile.active&&<button className="start" onClick={()=>start(resume(profile.active),false)}>续上前梦 <small>{display(resume(profile.active))}</small><ChevronRight/></button>}
          <button data-demo-action="begin" className={profile.active?'':'start'} onClick={()=>start(first())}>{profile.active?'再入一梦':'开始入梦'} <ChevronRight/></button>
          {complete&&<button onClick={ramble}>园中拾景 <small>{profile.album?.length??0} / 9</small></button>}
          {profile.active&&<button onClick={()=>open('save')}>翻阅存档</button>}
          <button onClick={()=>open('settings')}>游戏设置</button>
          <button onClick={()=>open('credits')}>关于本作</button>
          {window.gardenDesktop&&<button onClick={()=>window.gardenDesktop?.quit()}>退出游戏</button>}
        </nav>
      </div>
      <footer>简体中文 · 离线单人  <span>v{window.gardenDesktop?.version??'0.1.0'}</span></footer>
    </div>:node&&section?<div inert={!!panel||!!pair} className={'play'+(framing!==null?' framing':'')} data-beat={node.id} data-frame={framing??undefined}>
      <Suspense fallback={null}><Stage key={reload} overlay={pair?<DualScene key={pair.id} pair={pair} settings={settings}/>:null} reveal={clean?()=>hide(false):undefined} node={node} control={control} frame={panel==='source'?pageFrame:framing} reader={reader} fallen={game.answers.hillside==='wait'} placed={game.answers.hillside==='flowers'} gathered={game.opened} paused={!!panel&&panel!=='source'||!!pair} settings={settings} focus={point?.focus} angle={angle} take={take}
        onReady={()=>{mark(ticket);if(!node.act)void cue(node.cue).catch(()=>{});}}
        onDone={()=>finish(ticket)}/></Suspense>
      {framing!==null&&<CameraDesk at={framing} total={reader.frames} go={setFrame} angle={angle} cut={()=>look(nextAngle(angle))} clean={clean} hide={conceal} exit={photograph} save={()=>void saveImage()} writing={writingLine} caption={()=>inscribe(v=>!v)}/>}
      {framing!==null&&writingLine&&<div className="inscription"><b>{point?.name??node.speaker??names(node.role)+' · 所见'}</b><span>{shownLine}</span></div>}
      <div className="shade"/>
      <div className="scene-meta"><b>{section.number}</b><div><h2>{section.name}</h2>
        <span>{locationOf(node)} · {section.time}</span></div>
        {game.forkAt!==null&&node.section!=='visit'&&<em>另拟路线</em>}
      </div>
      <div className="tools">
        <button title="重演当前镜头" aria-label="重演当前镜头" onClick={()=>repeat(x=>x+1)}><RotateCcw/></button>
        <button title="镜头 C" aria-label="切换镜头" onClick={()=>look(nextAngle(angle))}><Focus/>{labelAngle(angle)}</button>
        <button title="取景 P" aria-label="取景" onClick={photograph}><Capture/></button>
        <button title="连演 A · 在查验、选择和动作前停下" aria-label="连演" aria-pressed={continuous} className="auto-read" onClick={()=>setContinuous(v=>!v)}>连演</button>
        <button title="原文 R" disabled={busy} onClick={()=>open('source')}><BookOpen/>原文</button>
        <button title="手记 J" onClick={()=>open('notes')}><Feather/>手记{game.notes.length>0&&<sup>{game.notes.length}</sup>}</button>
        <button title="原著对证 Q" onClick={()=>read('prove')} className={story.proofs.some(q=>q.available===node.id&&!profile.studied?.includes(q.key))?'fresh':''}>对证</button>
        <button aria-label="暂停" title="暂停 Esc" onClick={()=>open('pause')}><Menu/></button>
      </div>
      {busy&&<div className="waiting" role="status"><span>{section.number}</span><strong>{section.name}</strong><small>{locationOf(node)} · {section.time}</small></div>}
      {!busy&&story.proofs.some(q=>q.available===node.id&&!profile.studied?.includes(q.key))&&<button className="new-folio" onClick={()=>read('prove')}><BookOpen/>新线索 {story.proofs.find(q=>q.available===node.id)?.title} <ChevronRight/></button>}
      {newlyKnown&&!busy&&!point&&<button className={'parallel-invite'+(!profile.studied?.includes(newlyKnown.key)?' lower':'')} onClick={()=>together(newlyKnown.key)} title="一刻两面 V"><Columns2/>一刻两面 <small>V</small></button>}
      {!busy&&!action&&node.inspect&&!focus&&node.inspect.map((p,i)=>
        <button className={'point '+(game.opened.includes(p.key)?'visited':'')} key={p.key} disabled={node.ordered&&i>game.opened.length}
          data-index={i} data-pin={p.focus} style={{left:'var(--aim'+i+'x, '+p.pin[0]+'%)',top:'var(--aim'+i+'y, '+p.pin[1]+'%)'}} onClick={()=>choose(p.key)}><i>{game.opened.includes(p.key)?'✓':i+1}</i>{p.name}</button>)}
      {!busy&&action&&<Handle key={ticket} action={action} control={control} begin={()=>{control.auto=true}}/>}
      <article className={'lines'+(node.choice||node.deduce?' decide':'')} aria-live="polite">
        <div className="voice"><i/>{point?.name??node.speaker??names(node.role)+' · 所见'}<i/></div>
        <p>{shownLine}</p>
        {action?null:(node.choice||node.deduce)&&!guess?.right?<div className="decision">
          <div>{node.question}</div>
          {(node.choice??node.deduce)!.map((a,i)=><button key={a.key} disabled={busy||game.log.slice(game.visits.at(-1)!.at).some(([,v])=>v===a.key)}
              onClick={()=>choose(a.key)}><small>{i+1}</small><span>{a.name}{node.choice&&<sub>{a.detail}</sub>}</span>
              {node.choice&&<em>{a.canon?'随书':'另拟'}</em>}</button>)}
        </div>:<button className="proceed" disabled={busy} onClick={advance} data-demo-action="continue">
          {point?'回看全景':!canGo(game)&&node.inspect?'细看 '+game.opened.length+' / '+node.inspect.length:node.action??'继续'} <ChevronRight/></button>}
        <div className="bar" key={ticket} data-ended={ended===ticket}/>
      </article>
      {settings.hints&&<div className="hint">{action?'拖动箭头 · 单击也可完成':node.inspect?'点选场中标记 · 数字键选取':node.choice||node.deduce?'数字键选择 · J 手记':continuous?'连演中 · A 停止':'空格 继续 · 拖动环顾'}  Esc 暂停</div>}
    </div>:<Coda keep={()=>open('card')} predict={()=>predict()} inactive={!!panel||!!pair} game={game} together={()=>together()} ramble={ramble} turn={start} read={read} home={home}/>}
    {panel==='card'&&game&&!node&&<Keepsake run={game} save={()=>void saveImage()} leave={backOne}/>}
    {panel==='source'&&node&&<Folio beat={node} fiction={game.forkAt!==null}
      label={point?.name??node.speaker??names(node.role)+' · 所见'} caption={shownLine??node.line}
      at={pageFrame} total={reader.frames} go={seekPage} leave={backOne}/>}
    {panel&&panel!=='card'&&panel!=='source'&&<div inert={!!pair} className="veil" onClick={e=>{if(e.target===e.currentTarget)backOne();}}>
      <section key={panel} className={'dialog'+(panel==='notes'?' ledger':panel==='save'?' shelves':'')} role="dialog" aria-modal="true" aria-label={{pause:'暂停',notes:'手记',save:'存档',credits:'关于本作',settings:'游戏设置',help:'操作说明'}[panel]}>
      <button className="back" ref={back} aria-label="返回" onClick={backOne}><X/></button>
      {panel==='pause'&&<><h2>稍歇片刻</h2><div className="options">
        <button onClick={()=>open(null)}>继续游玩</button><button onClick={()=>open('save')}>存档与读档</button><button onClick={()=>open('settings')}><Settings2/>游戏设置</button>
        <button onClick={()=>open('help')}><CircleHelp/>操作说明</button><button onClick={home}>{pending.current?'返回题页（进度仅本次有效）':'存好进度，返回题页'}</button>
        {window.gardenDesktop&&<button onClick={()=>window.gardenDesktop?.quit()}>退出游戏</button>}</div></>}
      {panel==='help'&&<><h2>入梦指南</h2>
        <p>从门内到门外，你会换成不同的人。仔细听、走近看，手记会按人记下各自知道的事。带“另拟”的选项会改变后来的情节，随时可以回头再选。</p>
        <p>空格或回车继续，数字键选择或查验，拖动画面环顾，双击回正。A 连演，L 回读，C 切镜，P 取景，H 隐藏或恢复界面，J 手记，Q 原著对证，R 原文，M 静音，Esc 暂停或返回，F11 全屏。</p>
        <p>连演只会接着读下一句，碰到查验、动作和选择时会停下来等你。回读可以重看这次走过的对白、查验和选择。</p>
        <p>按 R 让原著与这一镜并排。拖动进度条或用左右键看动作，翻段读上下文，点“本镜出处”回到原段。再按 R 回到刚才的动作，不改变进度。</p>
        <p>取景时用左右键逐帧查看，I 带上台词，H 隐藏操作栏，再单击画面就能恢复。{window.gardenDesktop&&'按 F8 保存当前窗口画面为 PNG，取景时会自动隐去操作栏。'}</p>
        <p>抬闩、推窗、行走和放花时，按箭头方向拖动。单击箭头或按空格可让人物自行完成动作。原著对证里，点选两句相关的句子，找出书里留的线索。按 V 回到同一刻，拖动中缝或用 A、D 看两侧，拖动进度条对照彼此的动作。</p>
        <p>合卷后，按 X 推演另一路。左边保留自己的选择，右边可以换个答法。按 T 换一种，按 N 看次日另拟的后续。只有点“沿右路重走”才会从岔路继续，旧局会放入最近留存。</p>
        <p>合卷后按 K 留笺。T 换题画，I 在结章和诗句间切换，H 净览。{window.gardenDesktop&&'按 F8 存为图片，自动隐去操作栏。'}</p>
        <p>合卷后开放园中拾景。沿游线按 W、S 前进或后退，拖动画面转头，滚轮变焦，F 留景，R 回正。存入画册的角度可以在景名处重新打开。</p>
        <p>每一步在本机自动保存。另有三个手动存档和最近十二次留存，重新入梦会保留上局。原文与回放不会更改进度。</p></>}
      {panel==='settings'&&<><h2>游戏设置</h2><div className="options">
        {(['music','effects'] as const).map(k=><label key={k}>{k==='music'?'配乐':'环境与动作'} <input type="range" value={settings[k]} onChange={e=>change({[k]:Number(e.target.value)})}/><span>{settings[k]}</span></label>)}
        <button onClick={()=>change({mute:!settings.mute})}>{settings.mute?<VolumeX/>:<Volume2/>}静音 {settings.mute?'开':'关'}</button>
        <button onClick={()=>change({large:!settings.large})}>字幕大小 {settings.large?'大':'标准'}</button>
        <button onClick={()=>change({still:!settings.still})}>减少动态 {settings.still?'开':'关'}</button>
        <button onClick={()=>change({hints:!settings.hints})}>操作提示 {settings.hints?'开':'关'}</button>
        <button onClick={()=>{refresh(n=>n+1);change({quality:settings.quality==='full'?'soft':'full'});}}>画质 {settings.quality==='full'?'精细':'流畅'}</button>
        <button onClick={fullscreen}>{full?'退出全屏':'进入全屏'}</button><button onClick={()=>open('help')}>操作说明</button></div></>}
      {panel==='credits'&&<><h2>大观园 · 入梦</h2><p>取材自曹雪芹《红楼梦》第二十六至二十八回。你在这里遇到的门、窗与山坡，既隔开了视线，也隔开了人心。</p>
        <p>“随书”沿用书中事件。人物对白含白话改编，机位、空间、动作和道具属于舞台设计。“另拟”为虚构，次日回访亦为创作。原著对读保留中文维基文库校勘本文字。</p>
        <p>含孤独、丧亲和死亡意象。第二十八回原文中有粗俗酒令和性暗示。</p>
        <p>制作使用生成式 AI 辅助。题画由 OpenAI 图像生成，音乐与环境声由 OpenAI Sound 生成后剪辑。全程在本机运行，无联网生成、账号或遥测。</p>
        <p>校勘本由中文维基文库贡献者整理，按 CC BY-SA 4.0 使用。黛玉与宝钗的部分衣裙经改编，原作为 Style3D CG 的 Ming Dynasty group embroidery horse skirt set（CC BY 4.0）。字体为 Ma Shan Zheng 与 Noto Serif SC。详情见随包 CREDITS.txt 和许可文件。</p></>}
      {panel==='notes'&&game&&<Journal flip={bookmark} select={selectProof} midGesture={!!action} game={game} proofKey={proofKey} together={together} turn={start} studied={profile.studied??[]} leaf={leaf}
        solveCase={key=>{if(!profile.studied?.includes(key))save({studied:[...profile.studied??[],key]});}}/>}
      {panel==='save'&&<Saves profile={profile} playing={!!game} confirm={confirm} read={start} keep={i=>{
        if(!game)return;
        if(profile.bookmarks[i]&&confirm!==i){ask(i);return;}
        const list=[...profile.bookmarks];list[i]=snapshot(game);
        save({bookmarks:list});ask(null);toast('进度已留存');
      }}/>}
      </section>
    </div>}
    {game&&pair&&<>
      {!node&&<Suspense fallback={null}><CompletedScene key={pair.proof.key} pair={pair} settings={settings}/></Suspense>}
      <Parallel key={pair.id} pair={pair} show={together} predict={predict} depart={depart} all={unlocked(game)} still={settings.still}
        compare={()=>returnFromPair(true)} leave={()=>returnFromPair()}/>
    </>}
    {(warning||flash)&&<div role="status" className="flash">{flash||warning}</div>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<GameError><App/></GameError>);
