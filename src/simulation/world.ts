import {decodeBrowserSave} from './journalEncoding';
import {validSnapshotEnsemble} from './ensemble';
import {sceneSource} from '../../server/continuation.mjs';
import type {CanonData, Manifest, Vec3} from '../data/types';
import {editionFor, type EditionId} from '../data/editions';
import {agentIds, directiveSchema, recoverableJournalSchema, SNAPSHOT_LIMIT, type Agent, type AgentId, type Branch, type Intervention, type Journal, type Memory, type PlayerDirective, type Snapshot, type WorldState} from './types';
import {courtPath, courtRoutes, previousRoads, slotOffset} from './space';

export const homes: Record<AgentId, string> = {baoyu: 'yihongyuan', daiyu: 'xiaoxiangguan', baochai: 'hengwuyuan', wangxifeng: 'daguanyuan_gate'};
export const agentColors: Record<AgentId, string> = {baoyu: '#9c493b', daiyu: '#416b67', baochai: '#9a7435', wangxifeng: '#77506c'};
const traits: Record<AgentId, [string[], string[]]> = {
  baoyu: [['重情', '不喜拘束'], ['珍惜与黛玉的情谊', '读书写诗']],
  daiyu: [['敏感', '才思敏捷'], ['寻求真诚与理解', '静养写作']],
  baochai: [['周全', '克制'], ['维持和睦', '读书自持']],
  wangxifeng: [['果断', '善于筹划'], ['照料家务', '维持收支']],
};
export const clone = <T,>(value: T): T => structuredClone(value);
export const clamp = (n: number) => Math.max(0, Math.min(100, n));
export function clockLabel(minutes: number) {
  const day = Math.floor(minutes / 1440) + 1, local = minutes % 1440;
  return `第${day}日 ${String(Math.floor(local / 60)).padStart(2, '0')}:${String(local % 60).padStart(2, '0')}`;
}
// Characters occupy small, distinct slots on the existing walkable road node.
// The Jia residence is off-map: Xifeng uses the gate as its explicitly staged anchor.
export function placePosition(manifest: Manifest, place: string, agent: AgentId, spot: 'gate' | 'court' = 'gate'): Vec3 {
  const node = manifest.pathNodes.find(n => n.id === place);
  if (!node || !manifest.places.some(p => p.id === place)) throw new Error(`地点未连接道路：${place}`);
  if (spot === 'court') {
    const route = courtPath(manifest, place, agent);
    if (!route.length) throw new Error('此景尚未设置可验证的院内路线。');
    return [...route.at(-1)!];
  }
  const offset = slotOffset(agent);
  return node.position.map((v, i) => v + offset[i]) as Vec3;
}
export function addMemory(agent: Agent, memory: Omit<Memory, 'id'>) {
  const id = memory.sourceEventId ? `${agent.id}:${memory.type}:${memory.sourceEventId}` : `${agent.id}:${memory.tick}:${agent.memories.filter(m => m.tick === memory.tick).length}:${memory.type}:${memory.knowledgeId ?? ''}`;
  agent.memories.push({...memory, id});
  if (memory.type === 'knowledge' && memory.knowledgeId) {
    agent.knowledgeLedger ??= {};
    agent.knowledgeLedger[memory.knowledgeId] ??= {source: memory.sourceAgent, sharedWith: [], learnedTick: memory.tick};
  }
  if (agent.memories.length > 48) {
    // Preserve intervention knowledge while evicting the oldest routine memory.
    let discard = agent.memories.findIndex(m => m.type !== 'knowledge');
    if (discard < 0) discard = agent.memories.findIndex(m => m.origin !== 'initial');
    agent.memories.splice(discard < 0 ? 0 : discard, 1);
  }
  for (const key of Object.keys(agent.knowledgeLedger ?? {})) if (!agent.memories.some(m => m.type === 'knowledge' && m.knowledgeId === key)) delete agent.knowledgeLedger![key];
}
export function createWorld(data: CanonData, editionId: EditionId = 'original80'): WorldState {
  const agents = Object.fromEntries(agentIds.map(id => {
    const person = data.characters.find(c => c.id === id);
    if (!person) throw new Error(`已核对人物资料中缺少 ${id}`);
    const agent: Agent = {
      id, name: person.name, alive: true, location: homes[id], position: placePosition(data.manifest, homes[id], id),
      personality: traits[id][0], goals: traits[id][1], mood: {calm: id === 'daiyu' ? 58 : 72, energy: 78},
      relationships: Object.fromEntries(agentIds.map(other => [other, {affection: other === id ? 0 : (id === 'baoyu' && other === 'daiyu') || (id === 'daiyu' && other === 'baoyu') ? 85 : 55, trust: other === id ? 0 : 68, jealousy: 10, resentment: 5}])) as Agent['relationships'],
      memories: [], knownLocations: {...homes}, currentAction: null, spot: 'gate', plan: null,
    };
    addMemory(agent, {tick: 0, type: 'activity', content: `午后在${data.places.find(p => p.id === homes[id])!.name}歇息。`, participants: [id], origin: 'initial'});
    return [id, agent];
  })) as WorldState['agents'];
  return {editionId, storyChapter: 23, tick: 0, minutes: 14 * 60, branchId: 'main', worldId: 'main', directives: [], world: {jia_family_stability: 80, jia_family_finance: 70}, agents, events: [], contentType: 'generated'};
}
export function layoutRevision(data: CanonData) {
  return JSON.stringify({nodes: data.manifest.pathNodes, edges: data.manifest.pathEdges});
}
export function createJournal(data: CanonData, editionId: EditionId = 'original80'): Journal {
  const world = createWorld(data, editionId);
  world.storyChapter=80;
  return {editionId, version: 1, layoutRevision: layoutRevision(data), active: 'main', interventionSerial: 0, directiveSerial: 0, archives: [], if: null, main: {id: 'main', uid: 'main', forkTick: 0, intervention: null, prompt: '', cursor: 0, snapshots: [{worldState: world, actions: [], summary: '第80回结束。人物站位是三维展示锚点，不代表原文地点。', provider: '初始设定'}]}};
}
export function currentBranch(journal: Journal): Branch { return journal[journal.active]!; }
export function currentWorld(journal: Journal): WorldState {
  const branch = currentBranch(journal);
  return branch.snapshots[branch.cursor].worldState;
}
export function forkPoint(world: WorldState) {
  return {forkSequence: world.continuation?.sequence ?? 0, forkChapter: world.storyNodeId ? world.storyChapter : world.continuation?.playbackChapter ?? 80};
}
/** Retain the selected moment, then original episode snapshots for replay and
 * recent interactions. Older branches may already have lost their fork. */
function limitSnapshots(branch: Branch, limit: number) {
  const {snapshots, cursor} = branch;
  if (snapshots.length <= limit) return;
  if (branch.id === 'if' && snapshots[0].worldState.tick === branch.forkTick) {
    const point = forkPoint(snapshots[0].worldState);
    branch.forkSequence ??= point.forkSequence;
    branch.forkChapter ??= point.forkChapter;
  }
  const keep = new Set([cursor]);
  for (let i = cursor; i >= 0 && keep.size < limit; i--) {
    const c = snapshots[i].worldState.continuation;
    if (c?.sequence && c.sequence !== snapshots[i - 1]?.worldState.continuation?.sequence) keep.add(i);
  }
  for (let i = cursor - 1; i >= 0 && keep.size < limit; i--) keep.add(i);
  for (let i = cursor + 1; i < snapshots.length && keep.size < limit; i++) keep.add(i);
  branch.snapshots = snapshots.filter((_, i) => keep.has(i));
  branch.cursor = branch.snapshots.indexOf(snapshots[cursor]);
}
/** All callers append to a private transaction, after its actions have completed. */
export function appendSnapshot(next: Journal, snapshot: Snapshot): Journal {
  const branch = currentBranch(next);
  branch.snapshots.splice(branch.cursor + 1, Infinity, snapshot);
  branch.cursor++;
  limitSnapshots(branch, snapshot.worldState.continuation ? SNAPSHOT_LIMIT : 30);
  return next;
}
export function forkWorld(journal: Journal, intervention: Intervention, prompt: string): Journal {
  const result = clone(journal), world = clone(currentWorld(journal));
  if (intervention.type !== 'world' && !world.agents[intervention.target].alive) throw new Error('不能改变已故人物的当下知情或状态。请回到更早的快照再创建分支。');
  if (result.if) {
    if (result.archives.length >= 3) throw new Error('已保留三条历史世界线。请先导出存档，再删除一条不再需要的历史线。');
    result.archives.push({id: result.if.uid ?? 'legacy-if', name: result.if.prompt.slice(0, 24), branch: clone(result.if)});
  }
  result.interventionSerial += 1;
  world.branchId = 'if';
  world.worldId = `if:${result.interventionSerial}`;
  world.resolvedEncounters = (world.resolvedEncounters ?? []).map(e => ({...e, id: e.id.replace(/^(main|if:\d+):encounter:/, `${world.worldId}:encounter:`)}));
  for (const id of agentIds) { world.agents[id].plan = null; if(world.agents[id].story)world.agents[id].story!.steps=[]; }
  if (intervention.type === 'knowledge') {
    addMemory(world.agents[intervention.target], {tick: world.tick, type: 'knowledge', content: intervention.content, participants: [intervention.target], knowledgeId: `if:${result.interventionSerial}:${world.tick}:${intervention.target}`, origin: 'intervention'});
  } else if (intervention.type === 'mood') world.agents[intervention.target].mood[intervention.field] = intervention.value;
  else world.world[intervention.field] = intervention.value;
  world.events = [{id: `${world.worldId}:${world.tick}:intervention`, tick: world.tick, time: clockLabel(world.minutes), kind: 'intervention', text: interventionDescription(world, intervention), contentType: 'generated'}];
  result.if = {id: 'if', uid: world.worldId, forkTick: world.tick, ...forkPoint(world), intervention, prompt, cursor: 0, snapshots: [{worldState: world, actions: [], summary: '只改变起始条件；后续行为等待下一步推演。', provider: '用户设定'}]};
  result.active = 'if';
  return result;
}
export function interventionDescription(world: WorldState, intervention: Intervention) {
  if (intervention.type === 'knowledge') return `${world.agents[intervention.target].name}得知：${intervention.content}`;
  if (intervention.type === 'mood') return `${world.agents[intervention.target].name}的${intervention.field === 'calm' ? '平静' : '精力'}设为 ${intervention.value}。`;
  return `${intervention.field === 'jia_family_finance' ? '贾府财力' : '贾府安定'}设为 ${intervention.value}。`;
}
export function restoreTick(journal: Journal, index: number): Journal {
  const next = clone(journal), branch = currentBranch(next);
  if (!Number.isInteger(index) || !branch.snapshots[index]) throw new Error('此快照不存在。');
  branch.cursor = index;
  return next;
}
/** Older saves may have lost their first snapshot; never invent their origin. */
export function branchOrigin(branch: Branch) {
  const initial=branch.snapshots[0].worldState, exact=initial.tick===branch.forkTick;
  const current=branch.snapshots[branch.cursor]?.worldState;
  // Old branches could start in a painting and then jump to chapter 80. Keep
  // that already-written history at 80, including its original spoiler gate.
  const chapter=current?.storyNodeId?current.storyChapter:branch.forkChapter??(exact?initial.continuation?.playbackChapter??80:undefined);
  return {sequence:branch.forkSequence??(exact?initial.continuation?.sequence??0:undefined),chapter};
}
export function resumeArchive(journal: Journal, archiveId: string): Journal {
  const next = clone(journal), index = next.archives.findIndex(a => a.id === archiveId);
  if (index < 0) throw new Error('此历史世界线不存在。');
  const archived = next.archives.splice(index, 1)[0];
  if (next.if) next.archives.push({id: next.if.uid ?? 'legacy-if', name: next.if.prompt.slice(0, 24), branch: next.if});
  next.if = archived.branch; next.active = 'if';
  return next;
}
/** A player's request is saved pending. Only an executed Tick consumes it. */
export function queueDirective(journal: Journal, data: CanonData, input: Omit<PlayerDirective, 'id' | 'tick'>): Journal {
  const next = clone(journal), branch = currentBranch(next), world = currentWorld(next);
  const directive = directiveSchema.parse({...input, id: `player:${++next.directiveSerial}`, tick: world.tick});
  if (!world.agents[directive.agent].alive) throw new Error('这位人物当前无法接受托付。');
  if (directive.kind === 'move' && (!data.places.some(p => p.id === directive.target) || directive.spot === 'court' && !courtRoutes[directive.target!])) throw new Error('请选择现有地点和已验证的院内路线。');
  if (directive.kind === 'visit' && (!agentIds.includes(directive.target as AgentId) || directive.target === directive.agent)) throw new Error('请选择另一位人物。');
  if (directive.kind === 'tell' && !directive.content?.trim()) throw new Error('请写下要告诉此人的消息。');
  world.directives = world.directives.filter(d => d.agent !== directive.agent).concat(directive);
  branch.snapshots = branch.snapshots.slice(0, branch.cursor + 1);
  return next;
}
// Only validated completed snapshots may be restored from browser storage.
export function restoreJournal(raw: string, data: CanonData, strictIdentity = true) {
  const parsed = recoverableJournalSchema.parse(JSON.parse(decodeBrowserSave(raw)));
  const revision = layoutRevision(data);
  const old = parsed.layoutRevision === revision ? null : previousRoads(parsed.layoutRevision, data);
  const changes = new Set<string>();
  const edition = parsed.editionId ?? 'original80', lastChapter = editionFor(edition, data.editionCatalog).chapters;
  const nodes = data.editionCatalog?.nodes.filter(node => node.editions.includes(edition)) ?? [];
  if (!parsed[parsed.active] || parsed.main.id !== 'main' || (parsed.if && parsed.if.id !== 'if')) throw new Error('存档分支不完整。');
  if (new Set(parsed.archives.map(a => a.id)).size !== parsed.archives.length || parsed.archives.some(a => a.branch.id !== 'if' || a.id === parsed.if?.uid || a.branch.uid && a.id !== a.branch.uid)) throw new Error('历史世界线标识不一致。');
  for (const branch of [parsed.main, parsed.if, ...parsed.archives.map(a => a.branch)].filter((b): b is Branch => !!b)) {
    if (!branch.snapshots[branch.cursor]) throw new Error('存档快照索引无效。');
    const validateIdentity = strictIdentity || !!old || branch.snapshots.length > SNAPSHOT_LIMIT;
    if (validateIdentity && branch.uid && (branch.uid === 'main') !== (branch.id === 'main')) throw Error('存档世界线标识不符。');
    // Before scene-specific continuation, a first step deleted the scene ID.
    // A late painting must still require that chapter even when its written
    // continuation was incorrectly based on the chapter-80 endpoint.
    const initial = branch.snapshots[0].worldState;
    const entrance = branch.id === 'if' && nodes.find(n => n.id === initial.storyNodeId ||
      !branch.intervention && branch.prompt === n.title + ' · 第' + n.chapter + '回');
    for (const snapshot of branch.snapshots) {
      const world = snapshot.worldState;
      if ((world.editionId ?? 'original80') !== edition || (world.storyChapter ?? 23) > lastChapter || (world.legacySceneChapter ?? 0) > lastChapter) throw new Error('存档文学版本或回目不一致。');
      const scene = nodes.find(n => n.id === world.storyNodeId && n.chapter === world.storyChapter);
      if (world.storyNodeId !== undefined && (!scene || branch.id !== 'if')) throw new Error('存档剧情起点不属于当前版本。');
      const c = world.continuation;
      if (scene?.seed.inactiveAgents?.some(id => world.agents[id].alive)) throw Error('存档人物状态与画卷不符。');
      if (scene && c) {
        if (c.playbackChapter || c.ensemble || c.episodes.some(ep => ep.sourceChapter)) throw Error('存档画卷时点不符。');
        if (c.source.sceneId === undefined && c.source.through === 80 && !c.sequence && !c.memory && !c.threads.length && !c.episodes.length) {
          // A pending private source is never silently deleted or sent. The UI
          // offers to archive it and start the painting again.
          if (!c.source.imported) {
            c.source = sceneSource(scene);
            changes.add('未开始的画卷续演已回到本幕时点');
          }
        } else if (c.source.sceneId !== scene.id || c.source.through !== scene.chapter || c.source.imported) throw Error('存档画卷前情不符。');
        else c.source = sceneSource(scene);
      } else if (c && validateIdentity && (c.source.sceneId || c.source.through !== 80 || (c.playbackChapter ?? 80) > lastChapter ||
        c.episodes.some(ep => ep.number > c.sequence || (ep.sourceChapter?.chapter ?? 0) > lastChapter))) throw Error('存档续演时点不属于本版本。');
      if (entrance && !scene && c?.sequence && c.source.through === 80 && world.legacySceneChapter !== entrance.chapter) {
        world.legacySceneChapter = entrance.chapter;
        changes.add('旧版已写的跨回故事保留原记录，阅读需同时满足画卷和续演进度');
      }
      if (!validSnapshotEnsemble(world,edition,data.places))throw Error('存档群像人物与当前版本、段落或人物状态不一致。');
      if (world.branchId !== branch.id || validateIdentity && branch.uid && world.worldId && world.worldId !== branch.uid) throw new Error('存档分支不一致。');
      const gathering = snapshot.worldState.gathering;
      if (gathering && (!courtRoutes[gathering.place] || gathering.createdTick > snapshot.worldState.tick)) throw new Error('存档小聚地点或时间无效。');
      if ((snapshot.worldState.conversations ?? []).some(t => t.tick > snapshot.worldState.tick) || (snapshot.worldState.resolvedEncounters ?? []).some(e => e.tick > snapshot.worldState.tick)) throw new Error('存档互动时间无效。');
      for (const id of agentIds) {
        const agent = snapshot.worldState.agents[id];
        if(agent.story?.steps.some(step=>!data.places.some(p=>p.id===step.place)||step.target===id))throw new Error('存档剧情计划含无效地点或人物。');
        const expected = placePosition(old ?? data.manifest, agent.location, id, agent.spot ?? 'gate');
        if (agent.id !== id || agent.position.some((v, i) => Math.abs(v - expected[i]) > .001)) throw new Error('存档人物不在有效道路节点。');
        if (old) agent.position = placePosition(data.manifest, agent.location, id, agent.spot ?? 'gate');
        if (Object.values(agent.knownLocations).some(place => !data.places.some(p => p.id === place))) throw new Error('存档含未知地点。');
      }
      for (const directive of snapshot.worldState.directives) {
        if (directive.kind === 'move' && (!data.places.some(p => p.id === directive.target) || directive.spot === 'court' && !courtRoutes[directive.target!])) throw new Error('存档托付含未知地点或路线。');
        if (directive.kind === 'visit' && (!agentIds.includes(directive.target as AgentId) || directive.target === directive.agent)) throw new Error('存档托付含未知人物。');
        if (directive.kind === 'tell' && !directive.content?.trim()) throw new Error('存档托付缺少消息。');
      }
      if (new Set(snapshot.worldState.directives.map(d => d.agent)).size !== snapshot.worldState.directives.length) throw new Error('同一人物有重复待办。');
    }
    if (branch.snapshots.length > SNAPSHOT_LIMIT) {
      limitSnapshots(branch, SNAPSHOT_LIMIT);
      changes.add('较长的世界线已保留当前时刻和最多 64 个快照');
    }
  }
  if (old) {
    parsed.layoutRevision = revision;
    changes.add('人物已按原地点迁到新路网');
  }
  return {journal: parsed, changes: [...changes]};
}
export function readJournal(raw: string, data: CanonData): Journal {
  // Replay readers can inspect old records whose identity cannot be verified.
  // Their eligibility check still rejects every unmatched scene.
  return restoreJournal(raw, data, false).journal;
}
