import script from '../../data/canon/garden-replies.json';
import {variationFor} from './Variations';
import {resolveShot} from './address';
import {type SiteShot,siteShots} from './court';
import {afterFork,fictionCue} from './fictionCue';
import type {Repertory,Variation} from './data';

type Route=typeof script.routes[number];
type Choice=Route['choices'][number];
export type Reply={route:Route;choice?:Choice;door:Variation;letter:Variation;resume:SiteShot};
const [first,second,third]=script.anchors;
const railing=siteShots.find(s=>s.sceneId===second.sceneId&&s.beatId===second.beatId)!;
const deliver=siteShots.find(s=>s.sceneId===third.sceneId&&s.beatId===third.beatId)!;

export function laterVisit(door:Variation,origin:string,limit:number|null){
  if(limit!==null&&limit<railing.chapter||script.version!==1||script.kind!=='fiction'||script.reviewStatus!=='staging_checked'||
    door.sceneId!==first.sceneId||door.after!==first.beatId||door.chapterSha256!==first.chapterSha256||
    !door.options.some(option=>option.id===origin)||!script.routes.some(row=>row.origin===origin))return;
  return interlude(railing,origin);
}

function interlude(basis:SiteShot,origin:string):SiteShot{
  return {...basis,label:basis===railing?'回话 · 栏边':'回话 · 旧帕',
    fiction:{after:basis.beatId,optionId:'visit',reply:{origin}}};
}
export const replyTitle=(choice:Choice)=>choice.id==='return-message'?'回话 · 捎信':'回话 · 问帕';

export function answerShot({route,letter}:Reply,id:string){
  const option=letter.options.find(o=>o.id===id);
  const choice=route.choices.find(c=>c.id===id);
  const shot=choice&&option&&fictionCue(letter,option);
  if(!shot?.fiction||!choice)return;
  return {...shot,label:replyTitle(choice),
    fiction:{...shot.fiction,reply:{origin:route.origin,decision:choice.id}}};
}

// Read only a checked edition with all three anchors still present. Neither a
// URL nor a saved game can supply the words, gestures or memory for this scene.
export function resolveReply(book:Repertory,entry:SiteShot):Reply{
  const address=entry.fiction?.reply;
  const route=script.routes.find(c=>c.origin===address?.origin);
  if(!route||!address||script.anchors.length!==3)throw Error('Unknown reply');
  const scenes=script.anchors.map(a=>{
    const source=resolveShot(book.scenes,a);
    const h=source?.scene.beats[source.index].highlight;
    if(!source||source.scene.editionId!=='original80'||source.scene.certainty!=='explicit'||
      source.scene.chapterSha256!==a.chapterSha256||h?.paragraphId!==a.paragraphId||
      h.start!==a.start||h.end!==a.end)throw Error('Missing reply reference');
    return source.scene;
  });
  const door=variationFor(book,scenes[0]),letter=variationFor(book,scenes[2]);
  const resume=letter&&afterFork(letter);
  if(!door||!letter||!resume||!laterVisit(door,route.origin,null)||letter.after!==third.beatId||
    scenes[1].placeId!==railing.placeId||scenes[2].placeId!==deliver.placeId||
    entry.chapter!==railing.chapter||entry.placeId!==railing.placeId)throw Error('Unlinked reply');
  const choice=route.choices.find(c=>c.id===address.decision);
  const reply={route,choice,door,letter,resume};
  const start=address.decision===undefined?interlude(railing,route.origin):answerShot(reply,address.decision);
  if(!start||start.beatId!==entry.beatId||start.sceneId!==entry.sceneId||start.fiction?.after!==entry.fiction?.after||
    start.fiction?.optionId!==entry.fiction?.optionId)throw Error('Wrong reply entrance');
  return reply;
}
export function arrivalShots(reply:Reply){
  return [interlude(railing,reply.route.origin),interlude(deliver,reply.route.origin)];
}
