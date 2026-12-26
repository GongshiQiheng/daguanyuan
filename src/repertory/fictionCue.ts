import {siteShots,type SiteShot} from './court';
import type {Variation,VariationTake} from './data';

export function fictionCue(fork:Variation,option:VariationTake,index=0):SiteShot|undefined{
  const beat=option.beats[index];
  const anchor=siteShots.find(s=>s.sceneId===fork.sceneId&&s.beatId===fork.after);
  if(!anchor||!fork.options.includes(option)||!beat?.id.startsWith('if-'))return;
  return {...anchor,label:option.title,beatId:beat.id,fiction:{after:fork.after,optionId:option.id}};
}
export function afterFork(fork:Variation){
  const list=siteShots.filter(s=>s.sceneId===fork.sceneId);
  const index=list.findIndex(s=>s.beatId===fork.after);
  return index<0?undefined:list[index+1];
}
