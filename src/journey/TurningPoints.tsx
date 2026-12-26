import {useState} from 'react';
import {ChevronLeft,ChevronRight,KeyRound,Play,ScrollText} from 'lucide-react';
import {showAccess} from '../panels/AccessGate';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/entry';
import {actFor,firstAt} from './volumes';
import {useVisit} from './visit';
import {showChoice,showPreview,useAlternatives,useReachableStories} from './StoryBridge';
import {revisit} from '../repertory/navigation';

export function Unlock({compact=false}:{compact?:boolean}){
  const known=useSimulation(s=>!!s.accessToken.trim());
  if(known)return null;
  return <button type="button" className="unlock-online" onClick={showAccess}>
    <KeyRound size={15}/><span>{compact?'填写口令':'在线推演需口令，点此填写'}</span><ChevronRight size={15}/>
  </button>;
}

export function Moments(){
  const nodes=useReachableStories();
  const busy=useSimulation(s=>s.phase!=='ready');
  if(!nodes.length)return null;
  return <section className="story-prelude" aria-label="从一幕开始">
    <header><h3>从画卷入局</h3><button type="button" disabled={busy} onClick={()=>showPreview(nodes[0].id)}>全部 {nodes.length} 幕<ChevronRight size={14}/></button></header>
    <div className="story-strips">{nodes.slice(0,3).map(node=>
      <button key={node.id} disabled={busy} onClick={()=>showPreview(node.id)}>
        <img loading="lazy" alt="" src={import.meta.env.BASE_URL+'comics/'+node.art+'-mobile.webp'}/>
        <span><small>第 {node.chapter} 回</small>{node.title}</span>
      </button>)}</div>
    <p>先看分镜。选择「从此幕入局」后，另存一条 IF 线。</p>
  </section>;
}

export function TryFiction(){
  const variants=useAlternatives(),last=useVisit(s=>s.ledger.last);
  const [pick,select]=useState<string>();
  const places=useGarden(s=>s.data?.places);
  const chosen=variants.find(f=>f.sceneId===pick)??variants.find(f=>f.sceneId===last)??variants[0];
  if(!chosen)return null;
  const pos=variants.indexOf(chosen),step=actFor(chosen.sceneId);
  const point=step&&firstAt(step),name=places?.find(p=>p.id===point?.placeId)?.name;
  const turn=(d:number)=>select(variants[(pos+d+variants.length)%variants.length].sceneId);
  return <section className="try-fiction" aria-label="如果试演">
    <div><span>如果试演</span><small>无需口令 · 不改存档</small>
      {variants.length>1&&<div>
        <button type="button" aria-label="上一处试演" onClick={()=>turn(-1)}><ChevronLeft size={16}/></button>
        <span>{pos+1} / {variants.length}</span>
        <button type="button" aria-label="下一处试演" onClick={()=>turn(1)}><ChevronRight size={16}/></button>
      </div>}
    </div>
    <button className="try-this" type="button" onClick={()=>showChoice(chosen)}>
      <span aria-live="polite"><small>{point&&'第 '+point.chapter+' 回 · '+name}</small><strong>{chosen.question}</strong></span>
      <Play size={16} fill="currentColor"/>
    </button>
    <div><span>选一种回应，看人物如何接话。</span>
      <button type="button" onClick={()=>revisit({library:true,query:'如果试演'})}>选场<ScrollText size={14}/></button></div>
  </section>;
}
