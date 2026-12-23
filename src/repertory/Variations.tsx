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
export function Choices({fork,option,tryTake}:VariationProps){
  if(!fork)return null;
  return <section className="variation-options">
    <small><GitFork size={15}/>如果 · 虚构试演</small>
    <h3>{fork.question}</h3>
    <p>{fork.context}</p>
    {fork.options.map(o=><button key={o.id} onClick={()=>tryTake(o)} aria-pressed={o===option}>
      <strong>{o.title}</strong>
      <span>{o===option?'再看一次':Math.round(o.beats.reduce((n,b)=>n+b.durationMs,0)/1000)+' 秒'}<Play size={14}/></span>
    </button>)}
    <button className="choice-return" onClick={()=>tryTake()}><ArrowLeft size={15}/>从这里接看原著</button>
    <p className="stage-note">两种回应均为另拟。试演只在本地播放，主故事、IF 存档和人物记忆保持原样。</p>
  </section>;
}
