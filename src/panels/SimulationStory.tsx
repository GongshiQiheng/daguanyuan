import {EnsemblePicker,EpisodePerson} from './Ensemble';
import {BookOpen} from 'lucide-react';
import {useReplay} from '../repertory/navigation';
import {compareChapter,comparisonSource} from '../repertory/compare';
import StoryHistory,{SavedReplayButton} from './StoryHistory';
import {useEffect,useRef,useState} from 'react';
import {isBookPlayback,playbackComplete} from '../simulation/continuation';
import {branchOrigin,currentBranch} from '../simulation/world';
import {editionFor} from '../data/editions';
import {useGarden} from '../state/store';
import {isThreadWorld,threadHistory,threadTurn} from '../simulation/threadEncore';
import {useSimulation} from '../simulation/store';
import type {Journal,WorldState} from '../simulation/types';

function PrivateSource({busy}:{busy:boolean}){
 const s=useSimulation();
 const [selection,select]=useState<{file:File;journal:Journal}|null>(null);
 const pending=selection?.journal===s.journal?selection:null;
 return <div className="sim-source-file">
  <p className="sim-note">可选。只选有权发送、截至第 80 回的 TXT 或 Markdown，最大 5 MB。选文件时还不会上传。</p>
  <p className="sim-note">确认后，全文将分段经本站发送给配置的远端模型服务。远端留存期限尚未核实，已发送部分无法撤回。可随时停止后续发送。</p>
  <p className="sim-note">摘要和末尾最多 6,000 字将存入浏览器及导出的存档，并在后续在线推演、复核时发送。也可以直接使用内置前情。</p>
  <label>选择私人前情
   <input type="file" accept=".txt,.md,text/plain" disabled={busy} onChange={event=>{
    const file=event.target.files?.[0];
    if(file&&s.journal){useSimulation.setState({automatic:false});select({file,journal:s.journal});}
    event.target.value='';
   }}/>
  </label>
  {pending&&<div className="sim-save-confirm">
   <strong>{pending.file.name}</strong>
   <div className="sim-file-actions">
    <button type="button" onClick={()=>select(null)}>取消</button>
    <button type="button" disabled={busy} onClick={()=>{
     select(null);
     if(useSimulation.getState().journal===pending.journal)void s.importSource(pending.file,80,true);
    }}>同意发送全文并整理</button>
   </div>
  </div>}
  {s.readingProgress&&<div className="sim-file-actions"><span role="status">{s.readingProgress}</span><button type="button" onClick={s.cancel}>停止发送剩余内容</button></div>}
 </div>;
}

function CompareOriginal({world,number}:{world:WorldState;number:number}){
 const journal=useSimulation(s=>s.journal);
 const limit=useGarden(g=>g.spoilerLimit);
 const source=comparisonSource(journal,world,number,limit);
 const pending=useRef<AbortController|null>(null);
 const [status,show]=useState<'idle'|'checking'|'error'|'mismatch'>('idle');
 useEffect(()=>()=>pending.current?.abort(),[]);
 if(!source)return null;
 if(status==='mismatch')return <p role="status" className="sim-note">本段来源与公开校本不符，无法对读。</p>;
 async function open(){
  if(pending.current)return;
  const controller=new AbortController();
  pending.current=controller;
  show('checking');
  try{
   const result=await compareChapter(()=>{
    const live=useSimulation.getState();
    if(live.journal!==journal||live.editionId!=='cheng120'||live.phase!=='ready'||live.preview||useReplay.getState().request)return;
    return comparisonSource(live.journal,world,number,useGarden.getState().spoilerLimit);
   },controller.signal);
   if(!controller.signal.aborted)show(result==='mismatch'?'mismatch':'idle');
  }catch{
   if(!controller.signal.aborted)show('error');
  }finally{pending.current=null}
 }
 return <button type="button" className="go-replay" aria-haspopup="dialog" disabled={status==='checking'} onClick={open}>
  <BookOpen size={16}/>{status==='checking'?'正在核对原著…':status==='error'?'载入失败，重试对读第 '+source.chapter+' 回原著':'对读第 '+source.chapter+' 回原著'}
 </button>;
}
const checks={chronology:'时间顺序',knowledge:'人物知情',motivation:'选择与动机',continuity:'前后衔接',branch:'分支条件',edition:'版本依据',staging:'场景一致性'};
/** Implementation provenance belongs in server/continuation.mjs and third_party/. */
export default function SimulationStory({world,busy}:{world:WorldState;busy:boolean}){
 const [selectedShot,setSelectedShot]=useState('');
 const data=useGarden(g=>g.data);
 const s=useSimulation(),c=world.continuation,edition=editionFor(s.editionId);
 const playback=!!s.journal&&isBookPlayback(s.journal),complete=!!s.journal&&playbackComplete(s.journal);
 const branch=s.journal?.active==='if'?currentBranch(s.journal):null,origin=branch?branchOrigin(branch):null;
 const episodes=c?.episodes.filter(r=>r.number<=c.sequence&&(!branch||origin?.sequence===undefined||r.number>origin.sequence))??[];
 const canReplay=!busy&&!s.preview&&!s.automatic&&s.journal&&s.editionId===(s.journal.editionId??'original80');
 const inherited=branch&&origin?.sequence!==undefined?c?.episodes.filter(r=>r.number<=origin.sequence!)??[]:[];
 const newest=useRef<HTMLElement>(null),previousSequence=useRef(c?.sequence);
 useEffect(()=>{if(busy)return;if(c?.sequence&&c.sequence!==previousSequence.current)newest.current?.scrollIntoView({block:'start',behavior:'smooth'});previousSequence.current=c?.sequence;},[c?.sequence,busy]);
 const scene=world.storyNodeId,lockedSource=scene&&c?.source.imported;
 const direction=<label>你希望故事如何发展？<textarea aria-label="故事发展方向" maxLength={800} disabled={busy||!!lockedSource} value={c?.direction??''} onChange={e=>s.setContinuation(e.target.value,scene?world.storyChapter!:80)} placeholder="可以留空，让人物依照前情自行选择。"/></label>;
 return <section className={'sim-story'+(branch?' sim-branch-story':'')} aria-label={branch?'分支故事':'故事续演'}>
  {!branch&&!episodes.length&&<><div className="sim-story-heading"><h3>{playback?(complete?'后续回目已演绎完毕':'沿原文，走进后续情节'):'第80回之后，故事由此新生'}</h3></div>
  <p className="sim-note">{edition.shortTitle} · 从第80回结束开始 · {playback?'原文演绎':'自由推演'}</p>
  {playback?<p className="sim-note">{complete?`已演至第${edition.chapters}回，可回看快照或创建IF世界。`:`下一回：第${(c?.playbackChapter??80)+1}回。按本版本正文顺序呈现情节；对白与镜头依据原文改编。`}</p>:<><p className="sim-note">不预设续本结局，依据前80回的人物与前情展开。</p>{direction}</>}
  </>}
  {scene&&<p className="sim-note">第 {world.storyChapter} 回画卷 · 从本幕当下自由推演。只承接各人的起始记忆和本线经历，不预设回末结果。</p>}
  {world.legacySceneChapter&&<p className="sim-note">旧版从第 {world.legacySceneChapter} 回画卷入局，已写的故事使用了第 80 回末的前情。这里保留原线。想从当时的时刻继续，可重新从画卷入局。</p>}
  {lockedSource&&<div className="sim-save-confirm">
   <p>旧版在本幕挂接了第 80 回的私人前情。它将留在原档中，不会在本幕发送。可另开一条画卷分支。</p>
   <button type="button" className="sim-export" disabled={busy} onClick={()=>s.enterStory(scene!,false)}>保留本线，重新入局</button>
  </div>}
  {branch&&!episodes.length&&!lockedSource&&isThreadWorld(world)&&<div className="sim-branch-empty">
    <h3>散社以后 · 已走 {threadHistory(world).length} / 4 轮</h3>
    <p>「本地对话」可免口令玩完。选择在线推演会使用当前分支的前情，请先确认访问口令和推演设置。</p>
    {threadTurn(world)&&<p>在线推演进入下一段后，这一席话会结束。想保留这个时点，可以先另开一线。</p>}
    <button type="button" className="sim-branch-button" disabled={busy} onClick={()=>{
      s.focus(threadTurn(world)??'daiyu');
      useSimulation.setState({recordView:'participate',participationView:'choice'});
    }}>回到本地对话</button>
    {threadHistory(world).map((e,i)=><p key={e.id}>{i+1} · {e.outcome}</p>)}
  </div>}
  {branch&&!episodes.length&&!lockedSource&&!isThreadWorld(world)&&<div className="sim-branch-empty"><h3>分支已开启，新的故事还未发生</h3><p>点击「推演这个如果」，看这个改变怎样影响人物的选择。</p><span>不会改写主故事，也不预设这个如果的结局。</span></div>}
  {canReplay&&s.journal&&<StoryHistory journal={s.journal}/>}
  {!playback&&<EnsemblePicker world={world} fork={origin?.sequence} busy={busy||!!s.preview}/>}
  {episodes.slice().reverse().map((r,i)=><article ref={i===0?newest:undefined} key={r.number}><small>{branch?`IF 分支${origin?.sequence!==undefined?` · 第${r.number-origin.sequence}段`:''}`:r.sourceChapter?`原文演绎 · 第${r.sourceChapter.chapter}回`:`第${r.number}段`}</small><h4>{r.title}</h4><div className="sim-narrative">{r.narrative.split(/\n+/).map((p,i)=><p key={i}>{p}</p>)}</div>{(r.shots?.length||r.ensembleActions?.length)&&canReplay&&s.journal?<SavedReplayButton journal={s.journal} number={r.number}/>:null}
    {r.ensembleActions?.[0]&&<EpisodePerson action={r.ensembleActions[0]} world={world} narrative={r.narrative}/>}
    {!busy&&!s.preview&&playback&&s.editionId==='cheng120'&&r.sourceChapter&&<CompareOriginal key={s.journal?.main.cursor+'-'+r.sourceChapter.sha256} world={world} number={r.number}/>}
    {r.shots?.length ? <details className="story-shots" aria-label="剧情分镜"><summary>随剧情看园</summary>{r.shots.map((shot,index)=><button key={index} aria-pressed={selectedShot===`${r.number}:${index}`} disabled={!world.agents[shot.agent].alive||world.agents[shot.agent].location!==shot.place} onClick={()=>{setSelectedShot(`${r.number}:${index}`);s.focus(shot.agent);useSimulation.setState({cameraMode:'follow',focusRevision:s.focusRevision+1});}}><strong>{world.agents[shot.agent].name} · {data?.places.find(p=>p.id===shot.place)?.name??'园中'}</strong><span>{shot.caption}</span></button>)}</details>:null}<details><summary>前因与后果</summary><p>{r.causality}</p></details>{r.review&&<details className="sim-review"><summary>情节核对记录</summary><dl>{r.review.checks.map(check=><div key={check.category}><dt>{checks[check.category]}</dt><dd>{check.evidence}</dd></div>)}</dl></details>}</article>)}
  {!!inherited.length&&<details><summary>分岔前的最近前情</summary>{inherited.map(r=><div key={r.number}><h4>{r.title}</h4><p>{r.narrative}</p></div>)}</details>}
  {!!c?.threads.length&&<details><summary>尚未解开的线索</summary><ul>{c.threads.map(t=><li key={t}>{t}</li>)}</ul></details>}
  {branch&&<details><summary>补充分支的发展方向</summary>{direction}<p className="sim-note">补充探索方向不会替换顶部的分支条件，也不等于已经发生的事实。</p></details>}
  {!!episodes.length&&!branch&&!playback&&<details><summary>下一段的发展方向</summary>{direction}</details>}
  <details><summary>前情资料</summary>
   {scene?<p className="sim-note">本幕采用经审核的改编起点。人物站位与时间为舞台安排。</p>:<p className="sim-note">主故事从第 80 回结束开始。{branch?'本分支继承分岔时的故事和人物记忆，按新的假设继续创作。':playback?'每回从服务器核验过的本版本正文取材，不混用另一本结局。':'内置前情由服务器提供第 80 回结尾及相关历史片段。'}</p>}
   {!playback&&!scene&&!c?.sequence&&<PrivateSource busy={busy}/>}
   {c?.source.imported&&<p>{c.source.label} · {c.source.characters.toLocaleString()} 字</p>}
   {!!c?.sequence&&<p className="sim-note">在「时间快照」可恢复过往进度。{!scene&&!playback?'更换原文需回到续演前。':''}</p>}
  </details>
 </section>;
}
