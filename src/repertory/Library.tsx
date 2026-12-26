import {variationFor,matchesVariation} from './Variations';
import {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, Box, BookOpenText, ChevronRight, Clapperboard, ScrollText, Search, Users, X} from 'lucide-react';
import {Portrait} from './Portrait';
import {MotifShelf} from './Motifs';
import type {MotifRun, Repertory, RepertoryRelation, RepertoryScene} from './data';
import {matchesScene} from './reading';
import type {StageScene} from './saved';
import {costume} from './staging';
import {wardrobe} from './wardrobe';
import {canPerform} from './stagePlan';
import {RenderGuard} from './RenderGuard';
import {continuationEntry,personLabels,personScenes,type PersonRole,type PersonScene} from './personScenes';
import './personScenes.css';
const PortraitStudy=lazy(()=>import('./PortraitStudy'));

export type Shelf = {query?:string;view:'scenes'|'people'|'motifs'; motifId?:string; personId?:string; placeId?:string; sceneId?:string; trail?:number; part?:'all'|'original80'|'cheng120';trials?:boolean; study?:boolean; look?:string; beatId?:string};
type Props = {
  compact?:boolean;
  data:Pick<Repertory,'characters'|'scenes'|'trails'|'relations'|'motifs'|'fiction'>; current:StageScene; shelf:Shelf; dismiss:()=>void;
  open:(s:Shelf)=>void; follow:(r:MotifRun)=>void; choose:(scene:RepertoryScene, list: string[], index?:number,choices?:boolean,fullCast?:boolean,context?:Shelf)=>void;
};
const edition = (s:StageScene)=>s.editionId==='cheng120'?'程高续回':'前八十回';

/** Never substitute a neighboring event or a filtered-out scene for a cited one. */
export function sceneForRelation(relation:RepertoryRelation, scenes:readonly RepertoryScene[]) {
  const candidates=scenes.filter(s =>
    s.chapter===relation.chapter && s.editionId===(relation.chapter<=80?'original80':'cheng120')
    && s.paragraphIds.some(id => relation.paragraphIds.includes(id)));
  const target=relation.sceneId ? candidates.find(s => s.id===relation.sceneId)
    : candidates.length===1 ? candidates[0] : undefined;
  return target && [relation.fromId,relation.toId].every(id =>
    target.characterIds.includes(id) || target.mentionedIds.includes(id)) ? target : undefined;
}

function SceneRow({scene,active,staged,choices,question,choose}:{choices:boolean;question?:string;scene:RepertoryScene;active:boolean;staged:boolean;choose:()=>void}){
  return <button className="replay-row" onClick={choose} aria-current={active ? 'true':undefined}>
    <span className="chapter-mark">{String(scene.chapter).padStart(2,'0')}</span>
    <span><strong>{scene.title}</strong><small>{scene.chapter>80?'程高续回 · ':''}{question??((scene.certainty==='display_only'?'借景关联 · ':scene.certainty==='residency_inference'?'推定 · ':'')+scene.location)}{choices&&!question?' · 可试演“如果”':''}</small></span>
    <span className="row-kind">{question?'试演':staged?<><Clapperboard size={14}/> 演出</>:<><BookOpenText size={14}/> 读本</>}</span>
    <ChevronRight size={16}/>
  </button>;
}

function PersonList({entries,current,watch}:{entries:PersonScene[];current:string;watch:(entry:PersonScene,whole:boolean)=>void}){
  const [chosen,pick]=useState<PersonRole>();
  if(!entries.length)return <p className="library-empty">已读回目内还没有相关场次。</p>;
  const groups=(Object.keys(personLabels) as PersonRole[]).map(role=>({
    role,rows:entries.filter(entry=>entry.role===role),
  })).filter(g=>g.rows.length);
  const active=groups.find(g=>g.role===chosen)??groups.find(g=>g.rows.some(row=>row.scene.id===current))??groups[0];
  return <>
    <div className="person-groups" role="group" aria-label="相关场次">
      {groups.map(g=><button key={g.role} aria-pressed={g===active} onClick={()=>pick(g.role)}>
        {personLabels[g.role]} <span>{g.rows.length}</span>
      </button>)}
    </div>
    {active.role==='voice'&&<p className="person-note">画外声以字幕呈现。</p>}
    {active.role==='script'&&<p className="person-note">本场分镜有此人，当前未呈现三维形象。</p>}
    <div className="replay-rows">
      {active.rows.map(entry=>{
        const {scene,index,fullCast}=entry;
        const jump=index>0;
        const location=(scene.certainty==='display_only'?'借景关联 · ':scene.certainty==='residency_inference'?'推定 · ':'')+scene.location;
        return <div key={scene.id} className="person-entry">
          <button className="replay-row" onClick={()=>watch(entry,false)} aria-current={scene.id===current?'true':undefined}>
            <span className="chapter-mark">{String(scene.chapter).padStart(2,'0')}</span>
            <span><strong>{scene.title}</strong>
              <small>{scene.chapter>80?'程高续回 · ':''}{fullCast?'完整群像 · ':''}{scene.id==='original80.051.revisit'?'宝玉藏身 · 晴雯只露手':location}</small>
            </span>
            <span className="row-kind">{jump?'第 '+(index+1)+' 镜':'看整场'}</span>
            <ChevronRight size={16}/>
          </button>
          {jump&&<button className="person-whole" aria-label={'从头看整场《'+scene.title+'》'} onClick={()=>watch(entry,true)}>整场</button>}
        </div>;
      })}
    </div>
  </>;
}

export default function Library({data,current,shelf,dismiss,choose,open,follow,compact=false}:Props){
  const [query,search]=useState(shelf.query??'');
  const study=!!shelf.study;
  const showStudy=(on:boolean)=>open({...shelf,study:on});
  const [part,select]=useState<NonNullable<Shelf['part']>>(shelf.part??'all');
  const [trials,showTrials]=useState(shelf.trials??false);
  const root=useRef<HTMLElement>(null);
  useEffect(()=>{root.current?.focus();},[shelf]);
  const now=shelf.view;
  const staged=useMemo(()=>{
    const models=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
    return new Set(data.scenes.filter(s=>canPerform(s,models)).map(s=>s.id));
  },[data]);
  const hero=data.characters.find(c=>c.id===shelf.personId);
  const entries=useMemo(()=>hero?personScenes(data,hero.id,compact):[],[hero,data,compact]);
  const continuation=hero&&continuationEntry(data.scenes,hero.id);
  const looks=useMemo(()=>{
    if(!study||!hero?.modelId)return [];
    const choices=wardrobe(data,hero.id,compact);
    const scene=data.scenes.find(s=>s===current);
    const index=scene?.beats.findIndex(b=>b.id===shelf.beatId&&b.actors.some(a=>a.id===hero.id))??-1;
    if(scene&&index>=0){
      const key=costume(scene,scene.beats[index].id,hero.id);
      const choice=choices.find(a=>a.key===key);
      if(choice){choice.scene=scene;choice.index=index}
    }
    return choices;
  },[study,hero,data,current,shelf.beatId,compact]);
  const related=hero?data.relations.filter(r=>r.toId===hero.id||r.fromId===hero.id).sort((a,b)=>a.chapter-b.chapter):[];
  const roles=data.characters.filter(c=>[c.name,...c.aliases].some(a=>a.includes(query.trim())));
  const trail = shelf.trail===undefined ? undefined : data.trails[shelf.trail];
  const matches=useMemo(()=>hero?entries.map(e=>e.scene):(trail?trail.sceneIds.map(id=>data.scenes.find(s=>s.id===id)!).filter(Boolean):data.scenes).filter(s=>{
    return (!shelf.placeId || s.placeId===shelf.placeId) && (!trail || trail.sceneIds.includes(s.id))
      && (part==='all'||s.editionId===part)&&(!trials||!!variationFor(data,s))
      && (matchesScene(s,query,data.characters)||matchesVariation(variationFor(data,s),query));
  }),[data,hero,entries,shelf.placeId,part,trials,query,trail]);
  const variants=(s:RepertoryScene)=>{
    const fork=variationFor(data,s);
    return !hero&&(trials||matchesVariation(fork,query))?fork:undefined;
  };
  const watch=(s:RepertoryScene)=>{
    const fork=variants(s);
    const anchor=fork?s.beats.findIndex(b=>b.id===fork.after):undefined;
    choose(s,matches.map(m=>m.id),anchor,!!fork,false,{view:'scenes',placeId:shelf.placeId,query,trail:shelf.trail,part,trials});
  };
  const sceneList=!hero&&<div className="replay-rows">
    {matches.map(s=><SceneRow key={s.id} scene={s} choices={!!variationFor(data,s)} question={variants(s)?.question} staged={staged.has(s.id)} active={s.id===current.id} choose={()=>watch(s)}/>)}
    {!matches.length&&<div className="library-empty"><p>此范围内还没有相应的场次。</p>
      <button onClick={()=>{search('');select('all');showTrials(false);open({view:'scenes'})}}>浏览可读回目</button></div>}
  </div>;
  const people = () => open({view:'people'});
  return <div className="shelf-shade" onClick={event=>{if(event.target===event.currentTarget)dismiss()}}>
    <section className={'replay-shelf'+(study?' with-study':'')} ref={root} aria-label={hero?hero.name:now==='scenes'?'回目与场次':now==='motifs'?'循物追看':'人物与关系'} tabIndex={-1}
      onKeyDown={event=>{
        if(event.key==='Escape'&&study){
          event.preventDefault();event.stopPropagation();showStudy(false);root.current?.focus();return;
        }
        if(event.key==='Tab'){
        const nodes=Array.from(root.current!.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,summary,a[href]')).filter(node=>node.getClientRects().length);
        const last=nodes[nodes.length-1];
        if(event.shiftKey && (event.target===nodes[0]||event.target===root.current)){event.preventDefault();last?.focus()}
        else if(!event.shiftKey&&event.target===last){event.preventDefault();nodes[0]?.focus()}
      }}}>
      <div className="shelf-heading">
        {hero?<button onClick={study?()=>showStudy(false):people}><ArrowLeft size={18}/>{study?'返回人物小传':'人物谱'}</button>:<div className="replay-tabs">
          <button onClick={()=>open({view:'scenes'})} aria-pressed={now==='scenes'}><BookOpenText size={17}/>场次</button>
          <button onClick={people} aria-pressed={now==='people'}><Users size={17}/>人物谱</button>
          {!!data.motifs?.length&&<button onClick={()=>open({view:'motifs'})} aria-pressed={now==='motifs'}><ScrollText size={16}/>物件</button>}
        </div>}
        <button className="replay-icon" aria-label="收起目录" onClick={dismiss}><X size={21}/></button>
      </div>
      {hero?<div className="profile-content">
        {study&&hero.modelId&&<RenderGuard fallback={<p role="alert">三维部件未能载入。</p>}><Suspense fallback={<p role="status">正在取出造型…</p>}><PortraitStudy person={hero} looks={looks} initial={shelf.look} watch={look=>choose(look.scene,matches.map(s=>s.id),look.index)}/></Suspense></RenderGuard>}
        <div className="shelf-scroll">
        <div className="role-bio">
          <Portrait person={hero}/>
          <div><h2>{hero.name}</h2><small>{hero.aliases.join(' · ')}</small></div>
          {hero.modelId&&<button className="inspect-role" onClick={()=>showStudy(!study)} aria-pressed={study}><Box size={17}/>{study?'收起造型':'近看三维造型'}</button>}
          {hero.bio&&<p>{hero.bio}<small>据第 {hero.chapter} 回</small></p>}
        </div>
        {continuation&&<details className="person-info"><summary>第 80 回后 · 自由续演可关注</summary><p>{continuation}</p></details>}
        {!!related.length&&<details className="person-info"><summary>关系与往来 · {related.length}</summary><ul className="kinship">
          {related.map((r,i)=>{
            const peer=data.characters.find(p=>p.id===(r.toId===hero.id?r.fromId:r.toId));
            if(!peer)return null;
            const chapterScene=sceneForRelation(r,data.scenes);
            return <li key={i}>
              <button onClick={()=>open({view:'people',personId:peer.id})}>{r.fromId===hero.id?'→ ':'← '}{peer.name}</button>
              <span>{r.label}</span>
              <button disabled={!chapterScene} title={chapterScene?.title} onClick={()=>chapterScene&&choose(chapterScene,[])}>第 {r.chapter} 回</button>
            </li>;
          })}
        </ul></details>}
        <h3>相关场次 · {entries.length}</h3>
        <PersonList entries={entries} current={current.id} watch={({scene,index,fullCast},whole)=>
          choose(scene,matches.map(s=>s.id),whole?0:index,false,fullCast,{view:'people',personId:hero.id})}/>
        </div>
      </div>:now==='motifs'?<MotifShelf key={shelf.motifId??'all'} scenes={data.scenes} motifs={data.motifs??[]} current={shelf.motifId}
        pick={motifId=>open({view:'motifs',motifId})} follow={follow}/>:<>
        <label className="shelf-search"><Search size={17}/><input type="search" value={query}
          placeholder={now==='scenes'?'回数、场名、地点或人物':'姓名或别名'} onChange={e=>search(e.target.value)}/></label>
        {now==='scenes' ? <>
          <div className="shelf-filters">
            <select value={part} aria-label="回目范围" onChange={e=>{const value=e.target.value;if(value==='all'||value==='original80'||value==='cheng120')select(value);if(value==='cheng120')showTrials(false)}}>
              <option value="all">全书</option><option value="original80">前八十回</option>
              {data.scenes.some(s=>s.chapter>80)&&<option value="cheng120">程高续回</option>}
            </select>
            <select value={shelf.trail??''} aria-label="追看故事线" onChange={e=>open({view:'scenes',trail:e.target.value?Number(e.target.value):undefined})}>
              <option value="">全部故事线</option>{data.trails.map(({title},i)=><option value={i} key={title}>{title}</option>)}
            </select>
            {!!data.fiction?.variations.length&&<button disabled={part==='cheng120'} aria-pressed={trials} onClick={()=>showTrials(!trials)}>如果试演</button>}
          </div>
          {trials&&<p className="trail-intro">从原著的一句话分岔。每场有两种虚构回应，可随时接回原著。</p>}
          {trail?.intro&&<p className="trail-intro">{trail.intro}</p>}
          <div className="shelf-summary">
            <span>{shelf.placeId?'本景关联 · ':''}{new Set(matches.map(s=>s.chapter)).size} 回 · {matches.length} 场</span>
            {shelf.placeId ? <button onClick={()=>open({view:'scenes'})}>解除地点筛选 ×</button> :
              matches.length>0&&<button onClick={()=>watch(matches[0])}>从首场看起</button>}
          </div>
          <div className="shelf-scroll" key={query+part+trials+shelf.trail}>{sceneList}</div>
        </> : <div className="shelf-scroll">
          <p className="shelf-summary">{roles.length} 位人物 · {roles.filter(c=>!!c.modelId).length} 位有三维造型</p>
          <div className="replay-cast">{roles.map(c=><button key={c.id} onClick={()=>open({view:'people',personId:c.id})}>
            <Portrait person={c}/><span>{c.name}</span></button>)}</div>
          {!roles.length&&<p className="library-empty">暂未找到这个名字。</p>}
        </div>}
      </>}
    </section>
  </div>;
}
export {edition};
