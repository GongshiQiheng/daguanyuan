import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {BookOpen,Clapperboard} from 'lucide-react';
import {storyNodes} from '../data/editions';
import {resumeAfterArrival} from '../dreams/identity';
import {cancelStory,requestStory,resumeAlbum,retryStory,useSimulation,useStoryHost} from '../simulation/entry';
import {useGarden} from '../state/store';

export function StoryButton(){
  return <button className="story-nav" aria-label="剧情画卷" onClick={()=>requestStory(m=>
    m.useSimulation.setState({libraryOpen:true,libraryFocus:undefined,automatic:false}))}>
    <Clapperboard size={16}/><span>剧情画卷</span></button>;
}
export function DreamButton(){
  const panels=useStoryHost(s=>s.panels);
  if(panels)return <panels.DreamButton/>;
  return <button className="dream-entry" onClick={()=>requestStory(m=>
    m.useDreams.setState({collectionOpen:true,arrived:null}))}>
    <BookOpen size={17}/><span>我的梦藏</span></button>;
}

function StoryNotice({failed}:{failed:boolean}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=dialog.current!,previous=document.activeElement;
    el.showModal();
    return ()=>{
      el.close();
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
    };
  },[]);
  return createPortal(<dialog ref={dialog} className="story-loading" aria-label="载入故事" onCancel={cancelStory}>
    <p role={failed?'alert':'status'}>{failed?'故事暂时无法载入。':'正在打开故事…'}</p>
    {failed&&<button onClick={retryStory}>重试</button>}
    <button onClick={cancelStory}>取消</button>
  </dialog>,document.body);
}

function selectedStory(){
  const garden=useGarden.getState(),sim=useSimulation.getState();
  if(!garden.selectedEventId||sim.open||!sim.comicAutomatic)return;
  return storyNodes(garden.data?.editionCatalog,sim.editionId,garden.spoilerLimit)
    .find(n=>n.eventId===garden.selectedEventId);
}
export default function StoryHost(){
  const {panels,status}=useStoryHost();
  const event=useGarden(s=>s.selectedEventId),loaded=useGarden(s=>s.loaded);
  useEffect(()=>{
    const target=selectedStory();
    if(target)requestStory(m=>{
      if(selectedStory()?.id===target.id)m.useSimulation.getState().openComic(target.id);
    });
  },[event]);
  useEffect(()=>{
    if(!panels)return resumeAfterArrival(loaded,resumeAlbum);
  },[panels,loaded]);
  return <>
    {status!=='idle'&&<StoryNotice failed={status==='failed'}/>}
    {panels&&<><panels.StoryExperience/><panels.DreamExperience/></>}
  </>;
}
