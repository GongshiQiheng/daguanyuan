import {isThreadWorld} from '../simulation/threadEncore';
import {beginThread} from '../fate/entry';
import {showAccess} from './AccessGate';
import {Moments,TryFiction,Unlock} from '../journey/TurningPoints';
import SimulationSaves from './SimulationSaves';
import {canContinue,readable,requiredChapter} from '../simulation/readingLimit';
import StoryHistory from './StoryHistory';
import SimulationStory from './SimulationStory';
import SimulationBranch from './SimulationBranch';
import {useEffect, useRef, useState} from 'react';
import {ArrowRight, Download, GitBranch, LocateFixed, RotateCcw, X} from 'lucide-react';
import {useGarden} from '../state/store';
import {agentIds} from '../simulation/types';
import {exportJournal, exportPreviousSaves, hasPreviousSaves, useSimulation, useWorldHidden} from '../simulation/store';
import {agentColors, clockLabel, currentBranch, currentWorld} from '../simulation/world';
import {spotName} from '../simulation/space';
import {SimulationAutomatic, SimulationRunControls, SimulationSpeed} from './SimulationControls';
import SimulationInteractions from './SimulationInteractions';
import SimulationParticipation from './SimulationParticipation';
import {SimulationFlow, SimulationWorldlines} from './SimulationWorldlines';
import Disclosure from './Disclosure';
import {isBookPlayback} from '../simulation/continuation';

export const EXAMPLE_IF = '如果宝玉提前知道贾府准备让他迎娶薛宝钗，会发生什么？';
const examples = [{label: '宝玉提前知情', text: EXAMPLE_IF}, {label: '黛玉安心静养', text: '如果黛玉暂时放下忧虑，心境平静下来，会如何与宝玉相处？'}, {label: '贾府周转困难', text: '如果贾府财力大减，凤姐面对收支困难会如何应对？'}];
const actions: Record<string, string> = {move: '沿路行走', visit: '前去拜访', talk: '交谈', observe: '观望', rest: '休息', read: '读书', write: '写字', wait: '等候'};
const kinds: Record<string, string> = {rule: '规则校验', relationship: '关系变化', intervention: '假设条件', dialogue: '对话', player: '你的托付', reflection: '人物自省', action: '行动', conversation: '你们的交谈', choice: '你的抉择', gathering: '园中小聚'};

export default function SimulationPanel() {
  const s = useSimulation(), data = useGarden(state => state.data);
  const limit=useGarden(state=>state.spoilerLimit),hidden=useWorldHidden();
  const [draft, setPrompt] = useState<string>();
  const topics=limit===null?examples:examples.slice(1,2);
  // Update a preset immediately when the reading cap changes, including
  // on an already open branch composer. Preserve a player's own text.
  const prompt=draft===undefined||limit!==null&&examples.some(t=>t.text===draft)?topics[0].text:draft;
  const [config, setConfig] = useState<{configured: boolean; needsToken?: boolean; modelLabel?: string} | null>(null);
  const [configError, setConfigError] = useState(false), [configAttempt, setConfigAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!s.open) return;
    heading.current?.focus();
    if(hidden)return;
    const abort = new AbortController(); setConfigError(false);
    fetch('/api/simulation/config', {signal: abort.signal}).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(config => { setConfig(config);  }).catch(() => { if (!abort.signal.aborted) setConfigError(true); });
    return () => abort.abort();
  }, [s.open, configAttempt, hidden]);
  useEffect(() => {
    if (s.automatic&&s.journal&&(hidden||!canContinue(s.journal,limit))) {
      useSimulation.setState({automatic:false});
      return;
    }
    if (!s.automatic || s.phase !== 'ready' || !s.open || s.paused) return;
    const timer = setTimeout(() => { if (!document.hidden) void useSimulation.getState().next(); }, 1400);
    return () => clearTimeout(timer);
  }, [s.automatic, s.phase, s.open, s.paused, s.journal, hidden, limit]);
  useEffect(() => {
    const visibility = () => { if (document.hidden) useSimulation.setState({automatic: false}); };
    document.addEventListener('visibilitychange', visibility); return () => document.removeEventListener('visibilitychange', visibility);
  }, []);
  useEffect(() => {
    if (!scroll.current) return;
    const request = s.inspectionTarget && !s.immersive ? scroll.current.querySelector<HTMLFormElement>('.sim-request') : null;
    if (request) {
      request.scrollIntoView({block: 'start'});
      request.querySelector<HTMLSelectElement>('select')?.focus({preventScroll: true});
      useSimulation.setState({inspectionTarget: null});
    } else scroll.current.scrollTop = 0;
  }, [s.recordView, s.immersive, s.inspectionRevision, s.ifComposerOpen]);
  useEffect(()=>{if(s.open&&s.ifComposerOpen)scroll.current?.scrollTo(0,0);},[s.open,s.ifComposerOpen]);
  if (!s.open || !s.journal || !data) return null;
  const world = s.preview ?? currentWorld(s.journal), branch = currentBranch(s.journal), snapshot = branch.snapshots[branch.cursor];
  const busy = s.phase !== 'ready', person = s.focused ?? 'baoyu', actor = world.agents[person], view = s.recordView;
  if(hidden){
    const required=Math.max(requiredChapter(currentWorld(s.journal)),requiredChapter(world));
    return <aside className="simulation-panel" aria-label="世界推演控制台">
      <div className="sim-heading"><div><h2 tabIndex={-1} ref={heading}>阅读进度</h2></div>
        <button type="button" className="sim-expand" onClick={s.toggle}>返回园林</button>
      </div>
      <div className="sim-scroll" ref={scroll}>
        <p className="sim-note" role="status">你已读至第 {limit} 回。这条故事线涉及第 {required} 回，已暂时隐藏正文和人物状态。存档会保留。</p>
        <button type="button" className="go-replay" onClick={()=>{
          useGarden.setState({settingsOpen:true,sourcesOpen:false});
          requestAnimationFrame(()=>{
            const progress=document.querySelector<HTMLInputElement>('.settings-panel input[type=range]');
            progress?.focus({preventScroll:true});
            progress?.scrollIntoView({block:'center'});
          });
        }}>调整阅读进度</button>
        {busy&&<button type="button" className="go-replay" onClick={s.cancel}>撤销本步</button>}
        {!busy&&!s.preview&&<StoryHistory journal={s.journal} includeRecent/>}
        <details className="sim-options"><summary>本机存档</summary><SimulationSaves key={s.editionId+limit}/></details>
      </div>
    </aside>;
  }
  const playback=isBookPlayback(s.journal),isIf=s.journal.active==='if';
  const local=isIf&&!s.ifComposerOpen&&isThreadWorld(world);
  const playing=local&&view==='participate';
  const status = s.phase === 'conversing' ? `${world.agents[s.actor ?? 'baoyu'].name}正在回应…` : s.paused ? '已暂停 · 可继续或撤销本步' : s.phase === 'parsing' ? s.readingProgress || '正在解析假设条件…' : s.phase === 'reviewing' ? '正在核对前情、时间顺序与人物状态…' : s.phase === 'deciding' ? (playback?`正在根据原文演绎第${(world.continuation?.playbackChapter??80)+1}回…`:'正在根据前情推演下一段故事…') : s.phase === 'executing' ? `${world.agents[s.actor!].name}正在${actions[world.agents[s.actor!].currentAction?.action ?? 'wait']}…` : s.automatic ? '自动推演中' : `故事已记至第 ${world.tick} 步`;
  return <aside className={'simulation-panel ' + (expanded ? 'expanded' : '') + (s.ifComposerOpen ? ' composing' : '')+(isIf&&!s.ifComposerOpen?' if-world':'')+(playing?' sim-after-poetry':'')} aria-label="世界推演控制台" hidden={s.immersive}>
    <div className="sim-heading"><div><h2 tabIndex={-1} ref={heading}>{s.ifComposerOpen?'开启 IF 分支':playing?'散社以后':isIf?'IF 世界':'世界推演'}</h2></div>{playing&&<button className="sim-return-thread" disabled={busy} onClick={()=>{s.toggle();beginThread()}}>回到入戏</button>}<button className="sim-expand" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '返回园景' : '专注阅读'}</button></div>
    {!s.ifComposerOpen && (!playing||busy||s.automatic) && <div className="sim-primary-dock"><SimulationRunControls/>{(busy||s.paused||s.automatic)&&<div className="sim-status"><p role="status">{status}</p>{busy && <button onClick={s.cancel}>撤销本步</button>}</div>}</div>}
    <div className="sim-scroll" ref={scroll}>
      {s.error && (s.ifComposerOpen || !(view === 'participate' && s.participationView === 'chat')) && <div className="sim-error" role="alert">{s.error}<button aria-label="关闭推演提示" onClick={() => useSimulation.setState({error: ''})}><X size={14}/></button></div>}
      {s.storageNotice && <p className="sim-error" role="status">{s.storageNotice}</p>}
      {!s.ifComposerOpen&&isIf&&!playing&&<SimulationBranch branch={branch} busy={busy}/>}
      {s.ifComposerOpen ? <div className="if-composer">
        <TryFiction/><div className="if-fork-map"><span>当前故事{world.storyNodeId?' · 第'+world.storyChapter+'回画卷':world.continuation?.sequence?` · 第${world.continuation.sequence}段`:' · 第80回结束'}</span><GitBranch size={18}/><strong>你的新分支</strong></div>
        <form className="sim-if" onSubmit={e => { e.preventDefault(); if(!s.accessToken)showAccess();else void s.createIf(prompt); }}>
          <label htmlFor="sim-if-input">写下你的「如果」</label><textarea id="sim-if-input" value={prompt} maxLength={400} rows={3} disabled={busy} onChange={e => setPrompt(e.target.value)} aria-describedby="sim-if-help"/>
          <details className="sim-examples-disclosure"><summary>试试一个假设</summary><div className="sim-examples">{topics.map(topic => <button type="button" key={topic.label} disabled={busy} onClick={() => setPrompt(topic.text)}>{topic.label}</button>)}</div></details>
          <Unlock/><p id="sim-if-help" className="sim-note">改变人物知情、心境或贾府处境。分支保留前情，后续独立存档。</p>
          <button type="submit" className="sim-branch-button" disabled={busy || !prompt.trim()}><GitBranch size={15}/>以这个如果创建分支<ArrowRight size={15}/></button>
          {s.journal.if && <p className="sim-note">当前 IF 将自动保留到“世界线”，可随时恢复。</p>}
        </form>

        {busy ? <div className="sim-status"><p role="status">{status}</p><button onClick={s.cancel}>取消解析</button></div> : <button className="sim-text-action" onClick={() => useSimulation.setState({ifComposerOpen: false})}>返回当前故事</button>}
      </div> : <>
      <div className="sim-tabs" role="group" aria-label="推演记录分类">{([['events', local?'在线续演':isIf?'分支故事':'园中纪事'], ['participate', local?'本地对话':'入局互动']] as const).map(([key, label]) => <button key={key} aria-pressed={view === key} onClick={() => useSimulation.setState({recordView: key, ...(key === 'participate' ? {automatic: false} : {})})}>{label}</button>)}
        <Disclosure className="sim-records-more" label={<span>{({people: '人物心迹', flow: '消息流转', worlds: '世界线', history: '时间快照'} as Record<string,string>)[view] ?? '更多记录'}</span>}>{([['people', '人物心迹'], ['flow', '消息流转'], ['worlds', '世界线'], ['history', '时间快照']] as const).map(([key, label]) => <button key={key} aria-pressed={view === key} onClick={() => useSimulation.setState({recordView: key})}>{label}</button>)}</Disclosure>
      </div>
      {view === 'participate' && <SimulationParticipation world={world} data={data}/>}
      {view === 'events' && <>
        {!isIf&&!world.continuation?.sequence&&!busy&&<><Moments/><Unlock/></>}
        <SimulationStory key={s.editionId+world.worldId} world={world} busy={busy}/>
        {!isIf&&!world.continuation?.sequence && world.events.length > 0 && <section className="sim-events" aria-label="推演日志"><h3>这一刻，园中发生了什么</h3>{world.events.length ? <ol>{world.events.map(e => <li key={e.id} className={'sim-event ' + e.kind}><time>{e.time.split(' ')[1]}</time><div><span>{kinds[e.kind] ?? '行动'}</span><p>{e.text}</p>{e.reason && <details><summary>为何这样行动</summary><p>{e.reason}</p><small>事件 {e.id}</small></details>}</div></li>)}</ol> : <div className="sim-empty"><p>四人各在一方，故事尚未展开。</p><span>创建一个 IF 世界，或先运行主世界作为对照。</span></div>}{!busy && world.events.length > 0 && <details className="sim-summary"><summary>本步小结</summary><p>{snapshot.summary}</p></details>}</section>}
      </>}
      {view === 'people' && <section className="sim-people" aria-label="人物状态与记忆">
        <div className="sim-person-tabs">{agentIds.map(id => <button key={id} disabled={!world.agents[id].alive} aria-pressed={id === person} onClick={() => s.focus(id)}><span style={{background: agentColors[id]}}/>{world.agents[id].name}</button>)}</div>
        <div className="sim-person-heading"><div><h3>{actor.name}</h3><p>{actor.id === 'wangxifeng' && actor.location === 'daguanyuan_gate' ? '贾府 · 园门展示锚点' : spotName(data, actor.location, actor.spot)}</p></div><button onClick={() => s.focus(person)}><LocateFixed size={15}/>跟随人物</button></div>
        <p className="sim-note">{actor.personality.join(' · ')}<br/>{actor.goals.join('；')}</p><div className="sim-world-stats"><span>平静 <strong>{actor.mood.calm}</strong></span><span>精力 <strong>{actor.mood.energy}</strong></span></div>
        <SimulationInteractions key={person} id={person} world={world} data={data}/>
        <h4>此人的记忆 <span>{actor.memories.length} 条</span></h4><ol className="sim-memories">{actor.memories.slice(-8).reverse().map(memory => <li key={memory.id}><span>Tick {memory.tick} · {memory.origin === 'intervention' ? 'IF 新增知情' : memory.origin === 'player' ? '你的消息' : memory.type === 'knowledge' ? '获知消息' : memory.type === 'reflection' ? '自省' : '个人经历'}</span><p>{memory.content}</p>{memory.sourceAgent && <small>消息来自{world.agents[memory.sourceAgent].name}</small>}</li>)}</ol>
        <h4>与他人的关系</h4><div className="sim-table-wrap"><table><caption>数值为推演设定，每项每步变化最多5点</caption><thead><tr><th>人物</th><th>亲近</th><th>信任</th><th>妒意</th><th>怨意</th></tr></thead><tbody>{agentIds.filter(id => id !== person).map(id => <tr key={id}><th scope="row">{world.agents[id].name}</th><td>{actor.relationships[id].affection}</td><td>{actor.relationships[id].trust}</td><td>{actor.relationships[id].jealousy}</td><td>{actor.relationships[id].resentment}</td></tr>)}</tbody></table></div>
      </section>}
      {view === 'flow' && <SimulationFlow/>}{view === 'worlds' && <SimulationWorldlines data={data}/>}
      {view === 'history' && <section className="sim-history" aria-label="世界快照"><h3>回到一个已发生的时刻</h3><p className="sim-note">续演开始前保留最近 30 个快照。进入续演后最多保留 64 个，优先保留故事段落。恢复后继续会改写后续记录。</p><ol>{branch.snapshots.map((item, index) => !readable(item.worldState,limit)?null:<li key={index}><div><strong>{item.worldState.continuation ? (item.worldState.continuation.sequence ? `第${item.worldState.continuation.sequence}段` : '续演起点') : `Tick ${item.worldState.tick}`}</strong>{!item.worldState.continuation && <span>{clockLabel(item.worldState.minutes)}</span>}{item.label && <span>{item.label}</span>}</div><button disabled={busy || index === branch.cursor} onClick={() => s.restore(index)}>{index === branch.cursor ? '当前时刻' : <><RotateCcw size={13}/>恢复</>}</button></li>)}</ol><button className="sim-export" onClick={exportJournal}><Download size={15}/>导出所有世界与全部快照</button></section>}
      </>}<details className="sim-options"><summary>推演设置</summary><SimulationSpeed/><SimulationAutomatic/>{configError && <p className="sim-note">暂时无法获取服务状态。<button onClick={() => setConfigAttempt(configAttempt + 1)}>重试</button></p>}{config && !config.configured && <p className="sim-error">故事服务尚未配置，无法推演剧情。</p>}<SimulationSaves key={s.editionId+limit}/>{hasPreviousSaves()&&<button className="sim-export" onClick={exportPreviousSaves}><Download size={15}/>导出旧版世界存档</button>}</details>
    </div>
  </aside>;
}
