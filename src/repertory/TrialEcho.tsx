import {useEffect} from 'react';
import {create} from 'zustand';
import './trialEcho.css';
import type {Variation,VariationTake} from './data';

// Share only the key of the ending reached in this page. No script, source
// passage, simulation memory or browser save ever enters this store.
type Seen=ReadonlySet<string>;
const key=(fork:Variation,take:VariationTake)=>[fork.sceneId,fork.chapterSha256,fork.after,take.id].join('/');
const useSeen=create<Seen>(()=>new Set());

export function rememberEnding(seen:Seen,fork:Variation,take:VariationTake):Seen {
  const id=key(fork,take);
  if(!fork.options.includes(take)||seen.has(id))return seen;
  return new Set(seen).add(id);
}
export function compareEndings(seen:Seen,fork:Variation){
  return fork.options.length===2&&fork.options.every(o=>seen.has(key(fork,o)))?fork.contrast:undefined;
}

export function TrialEcho({fork,option}:{fork:Variation;option:VariationTake}){
  const note=useSeen(s=>compareEndings(s,fork));
  useEffect(()=>{
    useSeen.setState(s=>rememberEnding(s,fork,option),true);
  },[fork,option]);
  return note?<div role="note" className="trial-echo"><b>虚构试演 · 两种余味</b>{note}</div>:null;
}
