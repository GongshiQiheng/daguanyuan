import {useEffect,useMemo,useState} from 'react';
import {BookOpenText,ChevronRight,GitBranch,ScanLine,ScrollText} from 'lucide-react';
import {storyNodes,type StoryNode} from '../data/editions';
import {useGarden} from '../state/store';
import {requestStory,useSimulation} from '../simulation/entry';
import {revisit} from '../repertory/navigation';
import {stageUnavailable} from '../repertory/RenderGuard';
import {fetchRepertory} from '../repertory/catalogue';
import {alternativeLinks,type AlternativeLink} from '../repertory/alternatives';
import {actFor,firstAt,titleAt,visible,type Station} from './volumes';
import {startStep,useVisit} from './visit';
import {findOnFoot,readableSights} from './sights';

declare const __GARDEN_VARIATIONS__:AlternativeLink[];
const links=typeof __GARDEN_VARIATIONS__==='undefined'?undefined:__GARDEN_VARIATIONS__;
// Production gets a small verified index. Development can still use the
// shared catalogue. The stage always checks the actual scene and anchor.
export function useAlternatives(){
  const [available,keep]=useState<AlternativeLink[]>(links??[]),limit=useGarden(s=>s.spoilerLimit);
  useEffect(()=>{
    if(links)return;
    const subscribe=new AbortController();
    fetchRepertory(subscribe.signal).then(b=>{if(!subscribe.signal.aborted)keep(alternativeLinks(b));}).catch(()=>{});
    return ()=>subscribe.abort();
  },[]);
  return useMemo(()=>available.filter(f=>limit===null||f.chapter<=limit),[available,limit]);
}
export function showChoice(fork:Pick<AlternativeLink,'sceneId'|'after'>,reply=false){
  useSimulation.setState({automatic:false});
  revisit({shot:{sceneId:fork.sceneId,beatId:fork.after},choices:true,reply});
}
export function useReachableStories(){
  const data=useGarden(s=>s.data),limit=useGarden(s=>s.spoilerLimit);
  const id=useSimulation(s=>s.editionId);
  return storyNodes(data?.editionCatalog,id,limit);
}
export function showPreview(id:string){
  function available(){
    const {data,spoilerLimit}=useGarden.getState(),s=useSimulation.getState();
    return s.phase==='ready'&&storyNodes(data?.editionCatalog,s.editionId,spoilerLimit).some(n=>n.id===id);
  }
  if(available())requestStory(m=>{
    if(available())m.useSimulation.setState({libraryOpen:true,libraryFocus:id,automatic:false});
  });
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
  const serial=(fork:AlternativeLink)=>fork.sceneId==='original80.026.closed-door'&&(limit===null||limit>=34)&&!stageUnavailable();
  const ready=useSimulation(s=>s.phase==='ready');
  const {guessFirst,ledger}=useVisit();
  const title=(fork:AlternativeLink)=>{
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
