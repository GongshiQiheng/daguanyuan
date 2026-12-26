import type {Branch, Journal, WorldState} from './types';

export function currentBranch(journal: Journal): Branch { return journal[journal.active]!; }
export function currentWorld(journal: Journal): WorldState {
  const branch = currentBranch(journal);
  return branch.snapshots[branch.cursor].worldState;
}
