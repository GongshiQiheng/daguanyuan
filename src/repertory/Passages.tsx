import {Fragment, useMemo} from 'react';
import {shotFragment} from './address';
import type {RepertoryScene} from './data';
import {isSaved, type StageScene} from './saved';

export type PlayLine=(scene:RepertoryScene,index:number)=>void;
type Span={scene:RepertoryScene;index:number;start:number;end:number};

// Highlight offsets refer to the unmodified UTF-16 source. In particular,
// do not simplify or normalise the text before building these links.
export function lineIndex(scenes:readonly RepertoryScene[],current:StageScene){
  const byParagraph=new Map<string,Span[]>();
  if(isSaved(current))return byParagraph;
  for(const scene of scenes){
    if(scene.chapter!==current.chapter||scene.editionId!==current.editionId||scene.chapterSha256!==current.chapterSha256)continue;
    scene.beats.forEach(({highlight},index)=>{
      if(!highlight)return;
      const {paragraphId,start,end}=highlight;
      const spans=byParagraph.get(paragraphId)??[];
      spans.push({scene,index,start,end});
      byParagraph.set(paragraphId,spans);
    });
  }
  for(const spans of byParagraph.values())spans.sort((a,b)=>a.start-b.start);
  return byParagraph;
}

export function useLines(scenes:readonly RepertoryScene[],scene:StageScene){
  return useMemo(()=>lineIndex(scenes,scene),[scenes,scene]);
}

export function Passage({text,spans,current,play}:{text:string;spans?:Span[];current:string;play:PlayLine}){
  if(!spans?.length)return text;
  let last=0;
  const links=[];
  for(const {scene,index,start,end} of spans){
    // If the anchors ever become ambiguous keep the original prose intact.
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<last||end<=start||end>text.length)return text;
    const beatId=scene.beats[index].id;
    const key=scene.id+'/'+beatId;
    const line=text.slice(start,end);
    const title='从这里演《'+scene.title+'》第 '+(index+1)+' 镜';
    links.push(<Fragment key={key}>{text.slice(last,start)}<a
      className="passage-link" aria-current={key===current?'step':undefined}
      href={shotFragment({sceneId:scene.id,beatId})} title={title} aria-label={title+'，'+line}
      onClick={event=>{
        if(event.button!==0||event.metaKey||event.shiftKey||event.ctrlKey||event.altKey)return;
        event.preventDefault();
        play(scene,index);
      }}>{key===current?<mark>{line}</mark>:line}</a></Fragment>);
    last=end;
  }
  return <>{links}{text.slice(last)}</>;
}
