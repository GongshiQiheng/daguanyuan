import type {Repertory,Variation,VariationTake} from './data';
import {arrivalShots,replyTitle,resolveReply,type Reply} from './replies';
import {variationFor} from './Variations';
import {afterFork,fictionCue} from './fictionCue';
import {fictionPlacement,fictionFrame} from '../scene/fictionSites';
import {siteShots,shotKey,type SiteShot} from './court';
import {stagePlan} from './director';
import {resolveShot} from './address';
import {placementFor} from '../scene/sitePlacements';

// The stage can vary the number of featured people. The garden visitor may
// walk all the way round a group, so every declared body must be present.
export function courtProgram(book:Repertory,first:SiteShot):CourtProgram{
  if(first.fiction?.reply)return replySequence(book,first);
  if(first.fiction)return trial(book,first);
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
export type CourtProgram={
  shots:SiteShot[];scores:NonNullable<ReturnType<typeof stagePlan>>[];start:number;
  reply?:Reply;
  fiction?:{fork:Variation;option:VariationTake;resume:SiteShot};
};

// Only warm a shot in the already selected programme. A chosen alternate
// can return to the very next original beat after its verified anchor.
export function nextInCourt(run:CourtProgram,index:number){
  const shot=run.shots[index],next=run.shots[index+1];
  if(!shot||!next||shot.sceneId!==next.sceneId||shot.chapter!==next.chapter||shot.placeId!==next.placeId)return;
  if(shot.fiction?.optionId===next.fiction?.optionId)return next;
  if(!shot.fiction||next.fiction)return;
  const scene=run.scores[index+1].scene;
  const anchor=scene.beats.findIndex(b=>b.id===shot.fiction!.after);
  if(scene.id===next.sceneId&&anchor>=0&&scene.beats[anchor+1]?.id===next.beatId)return next;
}

/** No alternate beat is inserted into the quotation sequence. Re-resolve the
 * anchor and the continuation against the current, progress-filtered book. */
function trial(book:Repertory,first:SiteShot):CourtProgram{
  const data=first.fiction!;
  const target=resolveShot(book.scenes,{sceneId:first.sceneId,beatId:data.after});
  const fork=target&&variationFor(book,target.scene);
  const option=fork?.options.find(o=>o.id===data.optionId);
  const resume=fork&&afterFork(fork);
  if(!target||!fork||!option||!resume||fork.after!==data.after||
    target.scene.certainty!=='explicit'||target.scene.placeId!==first.placeId||
    target.scene.chapter!==first.chapter||target.scene.beats[target.index+1]?.id!==resume.beatId)
    throw Error('Unlinked garden alternative');
  const start=option.beats.findIndex(b=>b.id===first.beatId);
  if(start<0)throw Error('Unknown alternative frame');
  const actors=new Set(book.characters.filter(x=>x.modelId).map(x=>x.id));
  const shots=option.beats.map((_,i)=>{
    const shot=fictionCue(fork,option,i);
    if(!shot?.fiction)throw Error('Unmapped choice');
    const anchor=placementFor(shot);
    shot.fiction.blocking=fictionPlacement(shot,anchor);
    shot.fiction.camera=fictionFrame;
    return shot;
  });
  const scores=option.beats.map((beat,i)=>{
    const score=stagePlan(target.scene,beat,actors,false);
    if(!score||score.away.length||score.visible.length!==beat.actors.length||
      score.id!==shotKey(shots[i])||score.night!==placementFor(shots[i]).night)
      throw Error('Incomplete casting for '+beat.id);
    // Preserve the original plan's cast and lighting but time weather and
    // footsteps using this performance's own three cuts.
    return {...score,siteFiction:true,scene:{...score.scene,beats:option.beats}};
  });
  return {shots,scores,start,fiction:{fork,option,resume}};
}

function replySequence(book:Repertory,first:SiteShot):CourtProgram{
  const reply=resolveReply(book,first);
  const choice=reply.choice;
  if(!choice){
    const shots=arrivalShots(reply);
    const actors=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
    const scores=shots.map((shot,i)=>{
      const target=resolveShot(book.scenes,shot);
      if(!target||target.scene.placeId!==shot.placeId||target.scene.chapter!==shot.chapter)throw Error('Missing reply stage');
      const {scene,index}=target;
      const body=scene.beats[index];
      // Borrow the blocking and prop tracks only. Do not give the new
      // captions any public prose offsets, viewpoints or observations.
      const beat={...body,text:i===0?reply.route.arrival:reply.route.delivery,
        paragraphIds:[],observations:[],highlight:undefined,sides:undefined};
      const score=stagePlan(scene,beat,actors,false);
      if(!score||score.id!==shotKey(shot)||score.visible.length!==beat.actors.length||
        score.away.length||score.night!==placementFor(shot).night)throw Error('Broken reply casting');
      return {...score,siteFiction:true,scene:{...score.scene,beats:[beat]}};
    });
    return {shots,scores,reply,start:0};
  }
  const base=trial(book,first);
  if(base.scores.length!==choice.beats.length)throw Error('Incomplete reply');
  const beats=base.scores.map(({beat},i)=>{
    const line=choice.beats[i];
    if(beat.id!==line.id||!line.text)throw Error('Unmatched reply dialogue');
    return {...beat,text:line.text};
  });
  const shots=base.shots.map(shot=>({...shot,label:replyTitle(choice),
    fiction:{...shot.fiction!,reply:{origin:reply.route.origin,decision:choice.id}}}));
  const scores=base.scores.map((score,i)=>({...score,beat:beats[i],scene:{...score.scene,beats}}));
  return {shots,scores,reply,start:0};
}
