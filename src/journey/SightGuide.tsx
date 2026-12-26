import {useEffect,useRef} from 'react';
import {Aperture,Camera,Focus,Footprints,ScanLine,X} from 'lucide-react';
import {seekGarden,stopSeeking,useRamble} from './ramble';
import type {Finder} from './useFinder';
import {playStone} from './GardenSound';
import {SightBook} from './SightBook';
import './sights.css';

export function SightTrigger({finder}:{finder:Finder}){
  const {aim,moving,pending,found,view}=finder;
  const {near,aligned,delta,direction}=aim;
  const waiting=aligned&&!finder.settled;
  const repeat=!!view&&found.includes(view.placeId);
  const label=waiting?'水景载入中':pending?'取景中':moving?'引路中':aligned?repeat?'重拍':'留景':near?'对景':'引路';
  const hint=aligned?repeat?'已收入景册':'收入景册':near?direction:
    (delta>0?'前进 ':'后退 ')+Math.abs(delta).toFixed(1)+' 米';
  const action=useRef(finder.act);
  action.current=finder.act;
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key.toLowerCase()!=='p'||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented||e.repeat||
        e.target instanceof Element&&e.target.closest('dialog,input,select,textarea,[contenteditable=true]')&&
          !e.target.matches('.walk-path input[type=range]'))return;
      e.preventDefault();action.current();
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[]);
  return <button className="walk-episode sight-trigger" data-phase={aligned?'shoot':near?'align':'approach'}
    title={label+' (P)'} aria-label={label} aria-description={hint} disabled={pending||moving||waiting} onClick={finder.act}>
    {aligned?<Camera size={19}/>:near?<Focus size={19}/>:<Footprints size={18}/>}
    <span><small>{hint}</small>{label}</span>
  </button>;
}

export function SightGuide({finder,placeId}:{finder:Finder;placeId:string}){
  const {view,aim,allowed,count,hunting,active}=finder;
  const score=<small>{count} / {allowed.length}</small>;
  if(!hunting)return allowed.length?<button className="sight-start" onClick={()=>seekGarden()} aria-label="循文寻景">
    <ScanLine size={17}/>循文寻景{score}
  </button>:null;
  return <>
    <div className="sight-prompt" data-aligned={active&&aim.aligned}>
      <div><Aperture size={17}/><strong>{view?.title??'循文寻景'}</strong>{score}
        <button title="结束寻景 (Esc)" aria-label="结束寻景" onClick={stopSeeking}><X size={17}/></button>
      </div>
      <p>{view?.clue??(allowed.length?'此景尚未读到。打开景册，另选一处。':'此景尚未读到，线索已隐藏。')}</p>
    </div>
    {active&&aim.near&&<div className="sight-reticle" aria-hidden data-in={aim.aligned}>
      <i/><i/><i/><i/>
    </div>}
    {active&&aim.near&&!aim.aligned&&!aim.behind&&Math.abs(aim.offsetX)<.95&&Math.abs(aim.offsetY)<.92&&
      <div className="sight-point" aria-hidden style={{left:(1+aim.offsetX)*50+'%',top:(1+aim.offsetY)*50+'%'}}/>}
    {active&&aim.aligned&&finder.settled&&finder.reflective&&placeId==='aojingxiguan'&&
      <button className="sight-stone" onClick={()=>{
        const now=performance.now();
        if(now-(useRamble.getState().ripple??-2000)<600)return;
        useRamble.setState({ripple:now});playStone(now);
      }}>投石入水</button>}
    {(finder.card||finder.shelf)&&<SightBook finder={finder} placeId={placeId}/>}
  </>;
}
