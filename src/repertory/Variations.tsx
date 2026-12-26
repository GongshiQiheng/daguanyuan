import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {playAtSite} from '../journey/visit';
import {fictionCue} from './fictionCue';
import {useReplay} from './navigation';
import {stageUnavailable} from './RenderGuard';
import {ArrowLeft,GitFork,Play} from 'lucide-react';
import type {Repertory,Variation,VariationTake} from './data';
import {isSaved,type StageScene} from './saved';

export function variationFor(book:Pick<Repertory,'fiction'>,scene:StageScene){
  const source=book.fiction;
  if(isSaved(scene)||scene.editionId!=='original80'||source?.kind!=='fiction'||
    source.reviewStatus!=='staging_checked'||source.version!==1)return;
  const v=source.variations.find(x=>x.sceneId===scene.id&&x.chapterSha256===scene.chapterSha256);
  if(!v)return;
  const i=scene.beats.findIndex(b=>b.id===v.after);
  const mark=scene.beats[i]?.highlight;
  if(!mark||mark.paragraphId!==v.anchor.paragraphId||mark.start!==v.anchor.start||mark.end!==v.anchor.end||!scene.beats[i+1])return;
  return v;
}

export function matchesVariation(fork:Variation|undefined,query:string){
  const word=query.trim();
  return !!word&&!!fork&&['如果试演','虚构试演',fork.question,...fork.options.map(o=>o.title)].some(text=>text.includes(word));
}

export type VariationProps={
  fork?:Variation;option?:VariationTake;tryTake:(option?:VariationTake)=>void;
};
function usePermitsSite(){
  const idle=useGarden(s=>s.tourState.status==='idle');
  const ready=useSimulation(s=>s.phase==='ready');
  return idle&&ready&&!stageUnavailable();
}

export function TrialLocation({fork,option,index,offset}:{fork:Variation;option:VariationTake;index:number;offset:()=>number}){
  const allows=usePermitsSite();
  const shot=fictionCue(fork,option,index);
  return shot&&allows?<button className="garden-link fiction-label" aria-label={'在园中试演 · '+option.title} onClick={()=>{
    const ms=Math.min(Math.round(offset()),option.beats[index].durationMs-1);
    playAtSite(shot,ms);
  }}>虚构试演<small>园中看</small><ArrowUpRight size={14}/></button>:<span className="fiction-label">如果 · 虚构试演</span>;
}

export function Choices({fork,option,tryTake}:VariationProps){
  const limit=useGarden(s=>s.spoilerLimit);
  const reply=useReplay(s=>!!s.request?.reply)&&fork?.sceneId==='original80.026.closed-door'&&(limit===null||limit>=34);
  const [garden,place]=useState(reply);
  const allowed=usePermitsSite();
  if(!fork)return null;
  const available=allowed&&fork.options.every(o=>fictionCue(fork,o));
  const perform=(o:VariationTake)=>{
    const shot=garden&&available&&fictionCue(fork,o);
    if(shot)playAtSite(shot);
    else tryTake(o);
  };
  return <section className="variation-options">
    <small><GitFork size={15}/>{reply&&allowed?'回话 · 虚构串演，全段另拟':'如果 · 虚构试演'}</small>
    <h3>{fork.question}</h3>
    <p>{fork.context}{reply&&allowed&&' 替晴雯做个决定。散场时可带着这句话，随她去送帕。'}</p>
    {available&&<div className="choice-place" role="group" aria-label="试演场地">
      <button aria-pressed={!garden} onClick={()=>place(false)}>小戏台</button>
      <button aria-pressed={garden} onClick={()=>place(true)}>园中实景</button>
    </div>}
    {fork.options.map(o=><button key={o.id} onClick={()=>perform(o)} aria-pressed={o===option}>
      <strong>{o.title}</strong>
      <span>{o===option?'再看一次':Math.round(o.beats.reduce((n,b)=>n+b.durationMs,0)/1000)+' 秒'}<Play size={14}/></span>
    </button>)}
    <button className="choice-return" onClick={()=>tryTake()}><ArrowLeft size={15}/>从这里接看原著</button>
    <p className="stage-note">两种回应均为另拟。试演只在本地播放，主故事、IF 存档和人物记忆保持原样。</p>
  </section>;
}
