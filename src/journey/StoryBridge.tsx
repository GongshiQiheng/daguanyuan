import {useEffect,useMemo,useState} from 'react';
import {BookOpenText,ChevronRight,GitBranch,ScanLine,ScrollText} from 'lucide-react';
import {storyNodes,type StoryNode} from '../data/editions';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {revisit} from '../repertory/navigation';
import {stageUnavailable} from '../repertory/RenderGuard';
import {fetchRepertory} from '../repertory/catalogue';
import {variationFor} from '../repertory/Variations';
import type {Repertory,Variation} from '../repertory/data';
import {actFor,firstAt,titleAt,visible,type Station} from './volumes';
import {startStep,useVisit} from './visit';
import {findOnFoot,readableSights} from './sights';

// The theatre and garden already share one abortable request for the public
// catalogue. Prompts never import or publish the other editions' texts.
export function useAlternatives(){
  const [book,keep]=useState<Repertory>(),limit=useGarden(s=>s.spoilerLimit);
  useEffect(()=>{
    const subscribe=new AbortController();
    fetchRepertory(subscribe.signal).then(b=>{if(!subscribe.signal.aborted)keep(b);}).catch(()=>{});
    return ()=>subscribe.abort();
  },[]);
  return useMemo(()=>book?.scenes.flatMap(scene=>{
    if(limit!==null&&scene.chapter>limit)return [];
    const fork=variationFor(book,scene);
    return fork?[fork]:[];
  })??[],[book,limit]);
}
export function showChoice(fork:Variation,reply=false){
  useSimulation.setState({automatic:false});
  revisit({shot:{sceneId:fork.sceneId,beatId:fork.after},choices:true,reply});
}
export function useReachableStories(){
  const data=useGarden(s=>s.data),limit=useGarden(s=>s.spoilerLimit);
  const id=useSimulation(s=>s.editionId);
  return storyNodes(data?.editionCatalog,id,limit);
}
export function showPreview(id:string){
  const {data,spoilerLimit}=useGarden.getState();
  const s=useSimulation.getState();
  if(s.phase!=='ready'||!storyNodes(data?.editionCatalog,s.editionId,spoilerLimit).some(n=>n.id===id))return;
  useSimulation.setState({libraryOpen:true,libraryFocus:id,automatic:false});
}
// After chapter 80 the same chapter number can describe unrelated events.
export const matchesStory=(node:StoryNode,sceneId:string,chapter:number)=>
  node.chapter===chapter&&node.editions.some(edition=>sceneId.startsWith(edition+'.'));

export function AfterPlay({step}:{step:Station}){
  const fork=useAlternatives().find(v=>v.sceneId===step.sceneId);
  const limit=useGarden(s=>s.spoilerLimit);
  const sight=readableSights(limit).find(v=>v.sceneId===step.sceneId);
  const chapter=firstAt(step).chapter;
  const node=useReachableStories().find(n=>matchesStory(n,step.sceneId,chapter));
  const available=useSimulation(s=>s.phase==='ready');
  return fork||node||sight?<div className="field-again">
    {sight&&<button onClick={()=>findOnFoot(sight)}><ScanLine size={15}/>循文寻景 · {sight.title}<ChevronRight size={14}/></button>}
    {fork&&<button onClick={()=>showChoice(fork)}><GitBranch size={15}/>{fork.question}<ChevronRight size={14}/></button>}
    {node&&<button disabled={!available} onClick={()=>showPreview(node.id)}><BookOpenText size={15}/>本回推演 · {node.title}<ChevronRight size={14}/></button>}
  </div>:null;
}
export function StoryDoors({sceneId,chapter,pause}:{sceneId:string;chapter:number;pause:()=>void}){
  const limit=useGarden(s=>s.spoilerLimit),step=actFor(sceneId);
  const node=useReachableStories().find(n=>matchesStory(n,sceneId,chapter));
  const busy=useSimulation(s=>s.phase!=='ready');
  const eligible=step&&visible(step,limit)&&!stageUnavailable();
  return node||eligible?<div className="story-doors">
    {eligible&&<button onClick={()=>{pause();startStep(step);}}><ScrollText size={15}/>循迹入戏</button>}
    {node&&<button disabled={busy} onClick={()=>{pause();showPreview(node.id);}}><GitBranch size={15}/>本回推演 · {node.title}</button>}
  </div>:null;
}

/** Offer only forks that still point to a verified paragraph and a visible stop. */
export function VolumeChoices({steps}:{steps:Station[]}){
  const possible=useAlternatives(),stories=useReachableStories();
  const limit=useGarden(s=>s.spoilerLimit);
  const serial=(fork:Variation)=>fork.sceneId==='original80.026.closed-door'&&(limit===null||limit>=34)&&!stageUnavailable();
  const ready=useSimulation(s=>s.phase==='ready');
  const {guessFirst,ledger}=useVisit();
  const title=(fork:Variation)=>{
    const step=actFor(fork.sceneId);
    return guessFirst&&step&&!ledger.solved.includes(fork.sceneId)?
      '第'+firstAt(step).chapter+'回 · '+titleAt(step,false):fork.question;
  };
  const forks=steps.flatMap(step=>possible.filter(f=>f.sceneId===step.sceneId));
  const nodes=stories.filter(node=>steps.some(step=>matchesStory(node,step.sceneId,firstAt(step).chapter)));
  if(!forks.length&&!nodes.length)return null;
  return <section className="volume-choices" aria-label="卷外另演">
    <div><strong>卷外另演</strong><span>虚构分支与原文分开</span></div>
    {forks.map(fork=><button className="volume-door" key={fork.sceneId} onClick={()=>showChoice(fork,serial(fork))}>
      <GitBranch size={16}/><span><small>{serial(fork)?'回话 · 两次选择，四种收尾':'试演两种选择'}</small>{title(fork)}</span><ChevronRight size={17}/>
    </button>)}
    {nodes.map(node=><button className="volume-door" key={node.id} disabled={!ready} onClick={()=>showPreview(node.id)}>
      <BookOpenText size={16}/><span><small>第{node.chapter}回 · 预览推演起点</small>{node.title}</span><ChevronRight size={17}/>
    </button>)}
  </section>;
}
