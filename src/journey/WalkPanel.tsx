import {useEffect,useLayoutEffect,useMemo,useRef,useCallback,useState,type PointerEvent} from 'react';
import {useStore} from 'zustand';
import {ArrowLeft,ArrowRight,BookImage,Camera,ChevronDown,Footprints,LocateFixed,Map as MapIcon,Moon,Play,Sun} from 'lucide-react';
import {useGarden} from '../state/store';
import type {GardenSeason} from '../scene/seasonMaterials';
import {useReplay} from '../repertory/navigation';
import {SoundButton} from './GardenSound';
import {walkingLines} from '../scene/walkingLines';
import {clamp,sight,walkLine,wrap} from '../scene/walkLine';
import {beginWalk,finishWalk,type Trip,useRamble} from './ramble';
import {firstAt,titleAt,visible,volumes} from './volumes';
import {showBook,startStep,useVisit} from './visit';
import {photoMode} from './photo';
import {useFinder} from './useFinder';
import './walk.css';
import {SightGuide,SightTrigger} from './SightGuide';

const routes=volumes.flatMap(v=>v.steps);
const movement:Record<string,[number,number]>={
  ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],
  w:[1,0],s:[-1,0],a:[0,-1],d:[0,1],
};

function useControls(trip:Trip,active:boolean,photo:boolean){
  const {cursor}=trip;
  const drag=useRef<{pointer:number;x:number;y:number;turn:number;tilt:number}|undefined>(undefined);
  const keys=useRef(new Set<string>());
  const press=useRef<{id:number;key:'w'|'s';at:number;distance:number}|undefined>(undefined);
  const [advancing,setAdvancing]=useState(false);
  const update=useCallback(()=>{
    let fore=press.current?movement[press.current.key][0]:0,side=0;
    for(const key of keys.current){fore+=movement[key][0];side+=movement[key][1];}
    cursor.setState({advance:Math.sign(fore),rotate:Math.sign(side)});
  },[cursor]);
  useEffect(()=>{
    const held=keys.current;
    const stop=()=>{held.clear();press.current=undefined;setAdvancing(false);drag.current=undefined;cursor.setState({advance:0,rotate:0});};
    if(!active){stop();return;}
    const onKey=(ev:KeyboardEvent)=>{
      const key=ev.key.length===1?ev.key.toLowerCase():ev.key;
      if(ev.type==='keyup'&&held.has(key)){held.delete(key);update();return;}
      if(ev.defaultPrevented||ev.altKey||ev.ctrlKey||ev.metaKey||ev.type!=='keydown'||document.querySelector('dialog[open]')||
        ev.target instanceof Element&&ev.target.closest('input,select,textarea,[contenteditable=true]')&&
          !ev.target.matches('.walk-path input[type=range]'))return;
      if(key==='m'&&!ev.repeat&&!photo){ev.preventDefault();showBook(undefined,'map');return;}
      if(key==='i'||key==='k'){
        ev.preventDefault();
        cursor.setState(s=>({tilt:clamp(s.tilt+(key==='i'?.045:-.045),-1.34,1.17)}));return;
      }
      if(key==='f'){cursor.setState({tilt:0,turn:0});return;}
      if(!Object.hasOwn(movement,key))return;
      ev.preventDefault();
      if(!ev.repeat){held.add(key);update();}
    };
    window.addEventListener('keydown',onKey);window.addEventListener('keyup',onKey);
    window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
    return ()=>{
      stop();
      window.removeEventListener('keydown',onKey);window.removeEventListener('keyup',onKey);
      window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop);
    };
  },[active,cursor,update,photo]);
  const look={
    onPointerDown:(e:PointerEvent)=>{
      if(!active||e.button!==0||drag.current)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const {turn,tilt}=cursor.getState();
      drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,turn,tilt};
    },
    onPointerMove:(e:PointerEvent)=>{
      const from=drag.current;
      if(!from||e.pointerId!==from.pointer)return;
      const scale=2.6/Math.max(390,Math.min(790,e.currentTarget.clientWidth));
      cursor.setState({turn:wrap(from.turn+(from.x-e.clientX)*scale),tilt:clamp(from.tilt+(e.clientY-from.y)*scale,-1.34,1.17)});
    },
    onLostPointerCapture:()=>{drag.current=undefined;},
  };
  const release=(id:number)=>{
    if(press.current?.id!==id)return;
    press.current=undefined;setAdvancing(false);update();
  };
  const hold=(key:'w'|'s')=>({
    onPointerDown:(e:PointerEvent)=>{
      if(!active||e.button!==0||press.current)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current={id:e.pointerId,key,at:performance.now(),distance:cursor.getState().distance};
      setAdvancing(key==='w');update();
    },
    onPointerUp:(e:PointerEvent)=>{
      if(press.current?.id!==e.pointerId)return;
      const {at,distance}=press.current;
      if(performance.now()-at<175&&Math.abs(cursor.getState().distance-distance)<.3){
        const line=walkingLines[trip.id];
        cursor.setState({distance:clamp(distance+(key==='w'?.42:-.42),0,walkLine(line).length)});
      }
      release(e.pointerId);
    },
    onPointerCancel:(e:PointerEvent)=>release(e.pointerId),
    onLostPointerCapture:(e:PointerEvent)=>release(e.pointerId),
  });
  return {look,hold,advancing};
}
function WalkPath({trip,track,station,mark,set,nudge}:{
  trip:Trip;track:ReturnType<typeof walkLine>;station:string;mark?:number;
  set:(distance:number)=>void;nudge:(forward:boolean)=>void;
}){
  const cm=useStore(trip.cursor,s=>Math.round(s.distance*100));
  const length=Math.round(track.length*100);
  return <div className="walk-path">
    <div><strong>{station}</strong><span>{(cm/100).toFixed(1)} / {(length/100).toFixed(1)} 米</span></div>
    <label>
      <input type="range" aria-label="步游进度" aria-valuetext={station+'，共走了'+(cm/100).toFixed(1)+'米'} min={0} max={length} value={cm} step={1}
        onChange={e=>set(Number(e.target.value)/100)} onKeyDown={e=>{
          if(e.key.startsWith('Arrow')){e.preventDefault();nudge(['ArrowUp','ArrowRight'].includes(e.key));}
        }} style={{backgroundSize:100*cm/length+'% 3px,100% 3px'}}/>
      {mark!==undefined&&<i className="sight-station" aria-hidden style={{left:'calc(7px + (100% - 14px) * '+clamp(mark/track.length,0,1)+')'}}/>}
      {track.nodes.slice(1,-1).map(({at})=><i key={at} style={{left:(100*at/track.length)+'%'}}/>)}
    </label>
  </div>;
}

export default function WalkPanel({trip}:{trip:Trip}){
  const line=walkingLines[trip.id];
  const paths=useGarden(s=>s.data!.manifest.places);
  const ready=useRamble(s=>s.ready===trip);
  const limit=useGarden(s=>s.spoilerLimit);
  const season=useGarden(s=>s.season);
  const night=useGarden(s=>s.timeOfDay==='night');
  const modal=useVisit(s=>!!s.opened);
  const photo=useVisit(s=>s.clean),replay=useReplay(s=>!!s.request);
  const finder=useFinder(trip,ready,modal||replay||photo);
  const blocked=modal||replay||finder.locked;
  const {look,hold,advancing}=useControls(trip,ready&&!blocked,photo);
  const {track}=finder;
  const marks=useVisit(s=>s.ledger.solved);
  const episode=useMemo(()=>{
    const list=routes.filter(s=>firstAt(s).placeId===trip.id&&visible(s,limit));
    return list.find(s=>!marks.includes(s.sceneId))??list[0];
  },[trip.id,limit,marks]);
  const position=paths.findIndex(p=>p.id===trip.id);
  const next=paths[(position+1)%paths.length];
  const length=Math.round(track.length*100);
  // Rebuild the controls only at a named stop or the end of the path.
  // The slider alone needs centimetre updates while walking.
  const station=useStore(trip.cursor,s=>sight(track,{turn:0,tilt:0,distance:Math.round(s.distance*100)/100}).station.name);
  const atEnd=useStore(trip.cursor,s=>Math.round(s.distance*100)>=length-1);
  useLayoutEffect(()=>{
    if(useRamble.getState().trip===trip)useRamble.setState({line});
  },[trip,line]);
  const set=(n:number)=>trip.cursor.setState({distance:clamp(n,0,track.length)});
  const nudge=(forward:boolean)=>{
    const cm=Math.round(trip.cursor.getState().distance*100);
    const nodes=forward?track.nodes:[...track.nodes].reverse();
    const target=nodes.find(n=>forward?n.at>cm/100+.03:n.at<cm/100-.03);
    if(target)set(target.at);
  };
  const control=(forward:boolean)=>{
    const title=forward?'向前走':'向后退';
    return <button key={forward?'forward':'back'} {...hold(forward?'w':'s')} title={'按住'+title} aria-label={title} className="walk-step"
      onClick={event=>{if(event.detail===0)nudge(forward);}}>
      {forward?<ArrowRight size={19}/>:<ArrowLeft size={19}/>}<span>{forward?'前行':'退后'}</span>
    </button>;
  };
  return <section className="walk-panel" aria-label="园中步游" data-place={trip.id} data-ready={ready} data-seeking={finder.hunting} data-stop={station}>
    <div className="walk-look" {...look} aria-hidden="true" onWheel={e=>{
      if(!ready||blocked||e.ctrlKey)return;
      const dy=e.deltaY*(e.deltaMode===0?1:32);
      set(trip.cursor.getState().distance+clamp(dy*.004,-.68,.68));
    }}/>
    {!photo&&<>
      <div className="walk-top">
        <button className="walk-exit" title="退出步游 (Esc)" aria-label="退出步游" onClick={()=>finishWalk()}><ArrowLeft size={18}/><span>返回</span></button>
        <label><Footprints size={18}/><select aria-label="选择步游地点" value={trip.id} onChange={e=>{beginWalk(e.target.value);e.target.blur();}}>
          {paths.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select><ChevronDown size={15}/></label>
        <label className="walk-season"><select aria-label="步游时令" title="随时换季" value={season} onChange={e=>{
          useGarden.setState({season:e.target.value as GardenSeason});e.target.blur();
        }}>
          <option value="spring">春</option><option value="summer">夏</option><option value="autumn">秋</option><option value="winter">冬</option>
        </select><ChevronDown size={14}/></label>
        {finder.hunting?<button className="walk-atlas" aria-label="查看景册" aria-haspopup="dialog" disabled={!ready} onClick={()=>finder.open(true)}>
          <BookImage size={17}/><span>景册</span>
        </button>:<button className="walk-atlas" aria-label="按园图选戏" title="按园图选戏 (M)" onClick={()=>showBook(undefined,'map')}>
          <MapIcon size={17}/><span>选戏</span>
        </button>}
        <div className="walk-tools">
          <SoundButton/>
          <button aria-label={night?'转为白昼':'转为月夜'} title={night?'白昼':'月夜'} onClick={()=>useGarden.setState({timeOfDay:night?'day':'night'})}>{night?<Sun size={18}/>:<Moon size={18}/>}</button>
          <button aria-label="朝向前路" title="朝向前路 (F)" disabled={!ready} onClick={()=>trip.cursor.setState({turn:0,tilt:0})}><LocateFixed size={18}/></button>
          <button aria-label="步游留影" title="取景留影 (H)" disabled={!ready} onClick={()=>photoMode(true)}><Camera size={18}/></button>
        </div>
      </div>
      {!ready?<p className="walk-wait" role="status">正在铺开{paths[position].name}的步道…</p>:<>
        <SightGuide finder={finder} placeId={trip.id}/>
        <div className="walk-progress">
          {finder.active?<div className="walk-hint"><small>游园编排</small>
            {finder.failed?'画面未能保存，请重试':finder.aim.aligned?finder.settled?'景已入框，可以留景':'正在等水景铺开…':finder.aim.near?'拖动画面，将金点移入框内':'走近步道上的金菱标记'}
          </div>:<div className="walk-hint"><small>游园编排</small><span>拖动环看</span><i>·</i><span>按住前行</span><span className="walk-keys"> 或用方向键</span></div>}
          <WalkPath trip={trip} track={track} station={station} mark={finder.active?finder.mark.distance:undefined} set={set} nudge={nudge}/>
          <div className="walk-actions">
            {control(false)}
            {!finder.active&&!advancing&&atEnd?<button key="next" className="walk-next" aria-label={'下一景 · '+next.name} onClick={()=>beginWalk(next.id)}><span>下一景</span><ArrowRight size={17}/></button>:control(true)}
          </div>
          {finder.active?<SightTrigger finder={finder}/>:episode?<button className="walk-episode" onClick={()=>startStep(episode)}>
            <Play size={16} fill="currentColor"/><span><small>{firstAt(episode).chapter>80?'程高续回':'入戏'} · 第{firstAt(episode).chapter}回</small>{titleAt(episode,marks.includes(episode.sceneId))}</span>
          </button>:limit!==null&&<div className="walk-episode walk-unread" role="note">
            <span><small>已读至第{limit}回</small>后文已隐藏</span>
          </div>}
        </div>
      </>}
    </>}
  </section>;
}
