import {ArrowLeft, BookOpen, ChevronDown, ChevronRight, Clapperboard} from 'lucide-react';
import {useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {earlierStories, hasEarlierStories, matchesStory} from '../repertory/history';
import {revisit, useReplay} from '../repertory/navigation';
import {replayEpisode} from '../repertory/saved';
import {useSimulation} from '../simulation/store';
import type {Journal} from '../simulation/types';
import {useGarden} from '../state/store';
import './story-history.css';

/** Recheck ownership on click. A deleted save and its replacement can have
 * the very same edition, branch ID, cursor and episode number. */
export function openSavedStory(journal:Journal,number:number){
 const state=useSimulation.getState(), garden=useGarden.getState();
 if(state.journal!==journal||state.editionId!==(journal.editionId??'original80')||
    state.phase!=='ready'||state.preview||state.automatic||useReplay.getState().request||!garden.data)return;
 const episode=replayEpisode(journal,number,garden.data);
 if(episode&&(garden.spoilerLimit===null||episode.scene.chapter<=garden.spoilerLimit))revisit({episode});
}

export function SavedReplayButton({journal,number,past=false}:{journal:Journal;number:number;past?:boolean}){
 const data=useGarden(g=>g.data), limit=useGarden(g=>g.spoilerLimit);
 const playable=useMemo(()=>data?replayEpisode(journal,number,data)?.scene.chapter:undefined,[journal,number,data]);
 if(!playable||limit!==null&&!(playable<=limit))return past?<p className="sim-note">本段未保留可回放的分镜，仅读正文。</p>:null;
 return <button type="button" className="go-replay" aria-haspopup="dialog" onClick={()=>openSavedStory(journal,number)}>
  <Clapperboard size={16} aria-hidden/>{past?'回放往期演出':'回放本段演出'}
 </button>;
}

type HistoryProps={journal:Journal;limit:number|null;includeRecent?:boolean};
function Directory({journal,limit,includeRecent}:HistoryProps){
 const rows=useMemo(()=>earlierStories(journal,limit,includeRecent),[journal,limit,includeRecent]);
 const [query,search]=useState(''),[selected,read]=useState<number|null>(null);
 const filtered=useMemo(()=>rows.filter(row=>matchesStory(row,query)),[rows,query]);
 const story=rows.find(row=>row.number===selected);
 const back=useRef<HTMLButtonElement>(null),last=useRef<HTMLButtonElement>(null);
 useLayoutEffect(()=>{
  const target=selected===null?last.current:back.current;
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'nearest'});
 },[selected]);
 if(!rows.length)return <p role="status" className="sim-note">当前快照之前，没有保留可读的往期正文。</p>;
 return <>
  <div hidden={!!story}>
   <p className="sim-note">只看这条线已保存的往期故事，阅读和回放都不会改变进度。</p>
   <input type="search" aria-label="查找往期故事" placeholder="输入段号、回次、标题或正文" value={query} onChange={e=>search(e.target.value)}/>
   <p role="status" className="sim-note">{filtered.length?'共 '+filtered.length+' 篇，最近的排在前面。':'没有找到，试试其他字词。'}</p>
   <ol aria-label="往期目录">{filtered.map(row=><li key={row.number}>
    <button type="button" onClick={e=>{last.current=e.currentTarget;read(row.number)}}>
     <span><small>{row.label}{!row.reviewed&&' · 仅正文'}</small><strong>{row.title}</strong></span>
     <ChevronRight size={16} aria-hidden/>
    </button>
   </li>)}</ol>
  </div>
  {story&&<section aria-label="阅读往期故事" onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();read(null)}
  }}>
   <button ref={back} type="button" onClick={()=>read(null)}><ArrowLeft size={16} aria-hidden/>返回目录</button>
   <small>{story.label}</small>
   <h4>{story.title}</h4>
   {story.reviewed?<SavedReplayButton journal={journal} number={story.number} past/>:<p className="sim-note">旧档没有核对记录，仅读正文。</p>}
   <div className="sim-narrative">{story.narrative.split(/\n+/).map((p,i)=><p key={i}>{p}</p>)}</div>
   <button type="button" onClick={()=>read(null)}><ArrowLeft size={16} aria-hidden/>回到往期目录</button>
  </section>}
 </>;
}

export default function StoryHistory({journal,includeRecent=false}:{journal:Journal;includeRecent?:boolean}){
 const limit=useGarden(g=>g.spoilerLimit);
 const id=useId(),toggle=useRef<HTMLButtonElement>(null);
 // Only retain an opaque token, never a previous save or its search results.
 const owner=useMemo(()=>Symbol(journal.active+'-'+limit),[journal,limit,includeRecent]);
 const [expanded,expand]=useState<symbol|null>(null);
 const available=useMemo(()=>includeRecent
   ? (limit===null||limit>=80)&&earlierStories(journal,limit,true).length>0
   : hasEarlierStories(journal,limit),[journal,limit,includeRecent]);
 if(!available)return null;
 const open=expanded===owner;
 return <section className="story-history" aria-label="往期故事" onKeyDown={e=>{
  if(open&&e.key==='Escape'&&!e.defaultPrevented){
   if(e.target instanceof HTMLInputElement&&e.target.value)return;
   e.preventDefault();e.stopPropagation();expand(null);toggle.current?.focus();
  }
 }}>
  <button ref={toggle} type="button" aria-expanded={open} aria-controls={id} onClick={()=>expand(open?null:owner)}>
   <BookOpen size={17} aria-hidden/>往期故事<small>查找与回放</small>
   {open?<ChevronDown size={17} aria-hidden/>:<ChevronRight size={17} aria-hidden/>}
  </button>
  <div id={id}>{open&&<Directory journal={journal} limit={limit} includeRecent={includeRecent}/>}</div>
 </section>;
}
