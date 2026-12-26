import {costume} from '../repertory/staging';
import {actorURL,setURL} from '../repertory/resources';
import type {SiteCast,SiteShot} from '../repertory/court';
import type {Performance} from '../repertory/director';
import {placementFor} from './sitePlacements';

// The garden has its own walls and planting. Only the animated door
// comes from the theatre. Preload, mount and retry one shared resource.
export const courtyardDoorURL=setURL('court/gate');

export function usesFurniture({shot,score}:Pick<SiteCast,'shot'|'score'>){
  if(score.scene.id==='thread.074.witness')return false;
  // The painter's free-standing frame carries its own workbench.
  if(score.scene.id==='original80.048.picture'||score.scene.id==='original80.050.urge')return false;
  return !!placementFor(shot).indoor&&['study','chamber','hall','temple','plain','rest','green','cell'].includes(score.set);
}

export function courtAssets(score:Performance,shot:SiteShot){
  return [
    ...score.set==='gate'?[courtyardDoorURL]:usesFurniture({score,shot})?[setURL(score.set)]:[],
    ...score.visible.map(a=>actorURL(costume(score.scene,score.beat.id,a.id),score.detail))
  ];
}
