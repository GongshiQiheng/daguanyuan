import {currentWorld} from './world';
import type {Journal,WorldState} from './types';

/** An IF world inherits its fork's chapter. The step count of a fictional
 * continuation doesn't correspond to a chapter in either published edition. */
export function requiredChapter(world:WorldState) {
  const c=world.continuation;
  return Math.max(world.storyChapter??(world.storyNodeId?23:80),c?.source.through??0,c?.playbackChapter??0,
    ...c?.episodes.map(ep=>ep.sourceChapter?.chapter??0)??[]);
}
export function readable(world:WorldState,limit:number|null){
  return limit===null||requiredChapter(world)<=limit;
}
export function hiddenWorld(journal:Journal|null,preview:WorldState|null,limit:number|null) {
  return !!journal&&limit!==null&&(!readable(currentWorld(journal),limit)||!!preview&&!readable(preview,limit));
}
export function canContinue(journal:Journal,limit:number|null){
  if(limit===null)return true;
  const world=currentWorld(journal);
  const next=journal.active==='main'&&(journal.editionId??'original80')!=='original80'
    ? (world.continuation?.playbackChapter??80)+1 : 80;
  return next<=limit&&readable(world,limit);
}
