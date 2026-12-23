import {cardFor,checkAction,eligible,supportsEnsemble} from '../../server/ensemble.mjs';
import {useGarden} from '../state/store';
import type {EnsembleAction} from '../simulation/continuationTypes';
import {atChapter80} from '../simulation/ensemble';
import {useSimulation} from '../simulation/store';
import type {WorldState} from '../simulation/types';
import './ensemble.css';

const label={active:'行动',left:'离场',died:'离世'};

function Entry({who,quote,learned,intention,to}:{who:string;quote:string;learned:string;intention:string;to?:string}){
 return <div className="ensemble-entry">
  <b>{who}</b><p>{quote}</p>
  {to&&<p><span>传给</span>{to}</p>}
  {learned&&<p><span>本人得知</span>{learned}</p>}
  {intention&&<p><span>下一步</span>{intention}</p>}
 </div>;
}

export function EpisodePerson({action,world,narrative}:{action:EnsembleAction;world:WorldState;narrative:string}){
 const card=cardFor(action.id),places=useGarden(s=>s.data?.places);
 if(!card)return null;
 if(!places||checkAction(action,narrative,places))return <p className="ensemble-note">这段旧记录的行动或传话无法核对，请以正文为准。</p>;
 return <details className="ensemble-outcome">
  <summary>{card.name} · 本段{label[action.state]}{action.to!=='none'&&'与传话'}</summary>
  <Entry {...action} who="当段原句" to={action.to==='none'?undefined:world.agents[action.to]?.name}/>
 </details>;
}

export function occurrence(number:number,fork?:number){
 if(fork===undefined)return '第 '+number+' 段';
 return number<=fork?'分岔前 · 第 '+number+' 段':'IF 分支 · 第 '+(number-fork)+' 段';
}

export function EnsemblePicker({world,busy,fork}:{world:WorldState;busy:boolean;fork?:number}){
 const story=world.continuation;
 const limit=useGarden(s=>s.spoilerLimit);
 const edition=useSimulation(s=>s.editionId);
 const set=useSimulation(s=>s.setContinuation);
 if(edition!=='original80'||!atChapter80(world)||story&&!supportsEnsemble(edition,story.source))return null;
 const ledger=story?.ensemble;
 const focus=ledger?.focus??'none',selected=cardFor(focus);
 if(limit!==null&&limit<80){
  if(!selected)return null;
  return <div className="ensemble">
   <p className="ensemble-note">上次选定的群像人物仍会影响下一段。当前阅读进度隐藏了第 80 回末的资料。</p>
   <button type="button" disabled={busy} onClick={()=>set(story?.direction??'',80,'none')}>取消关注，随前情展开</button>
  </div>;
 }
 const people=ledger?.people??[],last=people.find(person=>person.id===focus);
 const options=(kind:'contextual'|'restricted')=>eligible.filter(c=>c.eligibility===kind).map(person=>{
  const record=people.find(r=>r.id===person.id);
  return <option key={person.id} value={person.id} disabled={record?.state==='died'}>
    {person.name}{person.addressAt80?'（'+person.addressAt80+'）':''}{record?.state==='died'?' · 已故':''}
  </option>;
 });
 return <div className="ensemble">
  <label className="ensemble-focus"><span>下一段关注</span>
   <select value={focus} disabled={busy} onChange={e=>set(story?.direction??'',80,e.target.value)}>
    <option value="none">随前情展开</option>
    <optgroup label="府中人事">{options('contextual')}</optgroup>
    <optgroup label="须交代病况或来访缘由">{options('restricted')}</optgroup>
   </select>
  </label>
  {selected?<div key={selected.id}>
   <p className="ensemble-note">{last?.state==='left'?'上次已离场，再出场须交代归来。':last?.intention?'此前打算　'+last.intention:selected.entryCondition}</p>
   <details className="ensemble-about">
    <summary>{selected.name} · 前八十回所见</summary>
    <p>{selected.role}</p><p>{selected.recent}</p><p>{selected.witnessed}</p>
    <p>{selected.limits}</p>
    <small>依据第 {selected.chapters.join('、')} 回。续演另按本分支的经历展开。</small>
   </details>
  </div>:!story?.sequence&&<p className="ensemble-note">可选一人，看看这件事会让谁作出新的选择。是否出场由前情决定。</p>}
  {!!people.length&&<details className="ensemble-about">
   <summary>人物近况 · {people.length} 人</summary>
   {people.slice().reverse().map(r=><Entry key={r.id} {...r}
    who={cardFor(r.id)?.name+' · '+occurrence(r.number,fork)+' · '+label[r.state]}/>)}
  </details>}
 </div>;
}
