import type {CanonData, Manifest, Vec3} from '../data/types';
import {agentIds, type AgentId} from './types';
import stage from '../../config/simulation.stage.json';
import {z} from 'zod';

/** Staged walking approaches follow the existing Blender courtyard paving.
 * They add no buildings or canon. Blender x/y/z maps to Three x/z/-y.
 * See r8_courtyard.py, refined_modules.py and the GLB clearance report. */
export const courtRoutes = stage.courts as unknown as Record<string, {name: string; points: Vec3[]}>;
export function slotOffset(id: AgentId): Vec3 {
  const slot = agentIds.indexOf(id);
  return [slot % 2 ? .65 : -.65, 0, slot < 2 ? .65 : -.65];
}
export function courtPath(manifest: Manifest, placeId: string, agent: AgentId): Vec3[] {
  const place = manifest.places.find(p => p.id === placeId), route = courtRoutes[placeId];
  if (!place || !route) return [];
  const offset = slotOffset(agent);
  return route.points.map(point => point.map((v, i) => v + place.position[i] + offset[i]) as Vec3);
}
export function placeSetting(data: CanonData, id: string) {
  const place = data.places.find(p => p.id === id);
  return {id, name: place?.name ?? id, atmosphere: place?.theme ?? '园中停留',
    activities: id === 'qiushuangzhai' ? ['write', 'talk', 'read'] : id === 'xiaoxiangguan' ? ['write', 'read', 'rest'] : id === 'hengwuyuan' ? ['read', 'observe'] : ['observe', 'talk', 'rest'],
    spots: courtRoutes[id] ? ['gate', 'court'] : ['gate']};
}
export function spotName(data: CanonData, location: string, spot?: string) {
  const place = data.places.find(p => p.id === location)?.name ?? location;
  return spot === 'court' && courtRoutes[location] ? `${place} · ${courtRoutes[location].name}` : place;
}

const roadId = z.string().min(1).max(120);
const coordinate = z.number().finite().min(-100000).max(100000);
const savedRoads = z.object({
  nodes: z.array(z.object({id: roadId, position: z.tuple([coordinate, coordinate, coordinate])}).strict()).min(1).max(4096),
  edges: z.array(z.object({from: roadId, to: roadId, kind: roadId}).strict()).min(1).max(8192),
}).strict();

/** Only the identifiers of reachable destinations can be transferred. Nothing
 * in an imported layout becomes a new route in the live scene. */
export function previousRoads(revision: string, data: CanonData): Manifest {
  const invalid = new Error('存档道路资料不完整，无法安全迁移。');
  let old: z.infer<typeof savedRoads>;
  try { old = savedRoads.parse(JSON.parse(revision)); } catch { throw invalid; }
  const check = ({nodes, edges}: typeof old) => {
    const links = new Map(nodes.map(n => [n.id, new Set<string>()]));
    if (links.size !== nodes.length || !links.has('daguanyuan_gate')) throw invalid;
    for (const {from, to} of edges) {
      if (from === to || !links.has(from) || !links.has(to)) throw invalid;
      links.get(from)!.add(to);
      links.get(to)!.add(from);
    }
    const reachable = new Set(['daguanyuan_gate']);
    for (const id of reachable) for (const next of links.get(id)!) reachable.add(next);
    if (data.places.some(place => !reachable.has(place.id))) throw invalid;
  };
  check(old);
  check({nodes: data.manifest.pathNodes, edges: data.manifest.pathEdges});
  // Legacy revisions do not record courtyard paving. A court is accepted only
  // when the saved position still agrees with the current verified endpoint.
  return {...data.manifest, pathNodes: old.nodes, pathEdges: old.edges};
}
