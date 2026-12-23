import {ArrowRight,Route,ChevronDown} from 'lucide-react';
import type {RepertoryTrail} from './data';
import './storyLinks.css';

export function StoryLinks({sceneId,trails,active,filtered,select,next,go}:{
  sceneId:string;trails:RepertoryTrail[];active?:number;filtered:boolean;select:(i?:number)=>void;next?:string;go?:()=>void;
}){
  const items=trails.map((trail,i)=>({trail,i})).filter(({trail})=>trail.sceneIds.includes(sceneId));
  if(!items.length&&!filtered)return null;
  return <div className="story-links">
    <label>
      <Route size={14}/>
      <select aria-label="本场故事线" value={active??(filtered?'filtered':'')}
        onChange={e=>select(e.currentTarget.value===''?undefined:Number(e.currentTarget.value))}>
        <option value="">{active===undefined&&!filtered?'选故事线':'回到全书'}</option>
        {filtered&&active===undefined&&<option value="filtered" disabled>当前选集</option>}
        {items.map(({trail,i})=><option key={trail.title} value={i}>{trail.title}</option>)}
      </select>
      <ChevronDown size={13}/>
    </label>
    {go&&next?<button onClick={go} title={'下一场 · '+next}>
      <span>{active===undefined&&!filtered?'下场':'接看'}《{next}》</span><ArrowRight size={14}/>
    </button>:<small>{active===undefined&&!filtered?'最后一场':'当前选集末尾'}</small>}
  </div>;
}
