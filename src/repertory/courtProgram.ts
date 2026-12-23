import type {Repertory} from './data';
import {siteShots,shotKey,type SiteShot} from './court';
import {stagePlan} from './director';
import {resolveShot} from './address';
import {placementFor} from '../scene/sitePlacements';

// The stage can vary the number of featured people. The garden visitor may
// walk all the way round a group, so every declared body must be present.
export function courtProgram(book:Repertory,first:SiteShot){
  const shots=siteShots.filter(s=>s.sceneId===first.sceneId);
  const start=shots.findIndex(s=>shotKey(s)===shotKey(first));
  const target=resolveShot(book.scenes,shots[0]);
  if(start<0||!target||target.scene.certainty!=='explicit')throw Error('Wrong location');
  const {scene,index}=target;
  const actors=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
  const scores=shots.map((shot,i)=>{
    const beat=scene.beats[index+i];
    if(!beat||beat.id!==shot.beatId||scene.placeId!==shot.placeId||scene.chapter!==shot.chapter)
      throw Error('Noncontiguous court sequence');
    const score=stagePlan(scene,beat,actors,false);
    const maximum=shotKey(shot)==='original80.037.poetry-club/gather'?7:4;
    if(!score||score.id!==shotKey(shot)||score.away.length||score.visible.length>maximum||
      score.night!==placementFor(shot).night)throw Error('Incomplete court score');
    return score;
  });
  return {shots,scores,start};
}
export type CourtProgram=ReturnType<typeof courtProgram>;
