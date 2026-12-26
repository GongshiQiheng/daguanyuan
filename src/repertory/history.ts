import {editionFor, type EditionId} from '../data/editions';
import {episodeSchema, type Continuation} from '../simulation/continuationTypes';
import type {Journal, WorldState} from '../simulation/types';
import {branchOrigin, currentBranch} from '../simulation/world';
import {requiredChapter} from '../simulation/readingLimit';

type Episode=Continuation['episodes'][number];
const categories=['chronology','knowledge','motivation','continuity','branch','edition','staging'] as const;
export function approvedForReplay(ep:Episode){
 const review=ep.review;
 return !!review?.approved&&review.issues.length===0&&review.checks.length===categories.length
   &&categories.every(key=>review.checks.some(c=>c.category===key&&c.status==='pass'&&c.evidence.trim()));
}

type Recorded={episode:Episode;world:WorldState;editionId:EditionId;inherited:number;uid?:string};

function sceneChapter(world:WorldState) {
 const c=world.continuation;
 return world.branchId==='if'&&world.storyNodeId&&world.storyChapter&&(!c||
   c.source.sceneId===world.storyNodeId&&c.source.through===world.storyChapter&&
   c.source.sha256==='reviewed-canon'&&!c.source.imported&&!c.playbackChapter&&!c.ensemble&&!c.episodes.some(ep=>ep.sourceChapter))
    ?world.storyChapter:undefined;
}

/** The directory and the player must agree on the original snapshot. Ignore
 * later copies in the three-episode window and repeated ticks from interactions.
 * Never consult a snapshot past the cursor, another branch or an archive. */
function* recorded(journal:Journal,only?:number):Generator<Recorded,void>{
 const branch=currentBranch(journal),editionId=journal.editionId??'original80';
 const cursor=branch?.snapshots[branch.cursor]?.worldState;
 if(!branch||branch.id!==journal.active||!cursor?.continuation)return;
 const current=cursor.continuation,isIf=journal.active==='if';
 const origin=isIf?branchOrigin(branch):undefined;
 const inherited=isIf?origin?.sequence:0;
 if(inherited===undefined||!Number.isSafeInteger(inherited)||inherited<0||inherited>=current.sequence)return;
 const first=branch.snapshots[0].worldState;
 const uid=branch.uid??cursor.worldId;
 if(isIf?(!uid||uid==='main'):(branch.intervention||uid!==undefined&&uid!=='main'))return;
 const matches=(world:WorldState)=>world.branchId===branch.id&&world.worldId===uid
   &&(world.editionId??'original80')===editionId&&world.tick<=cursor.tick;
 const scene=sceneChapter(cursor);
 if((cursor.storyNodeId||current.source.sceneId)&&!scene)return;
 if(isIf&&first.tick===branch.forkTick&&(!matches(first)||(first.continuation?.sequence??0)!==inherited||
    (scene?sceneChapter(first):first.continuation?.playbackChapter??80)!==origin?.chapter))return;
 if(!matches(cursor)||current.source.through!==(scene??80)||!Number.isSafeInteger(current.sequence))return;
 const book=!isIf&&editionId!=='original80';
 // A creative branch retains its fork's book chapter; it must not consume
 // a later chapter or pass a lower spoiler gate by changing the chapter.
 const anchor=isIf?(origin?.chapter??current.playbackChapter??80):80;
 if(!book&&((cursor.storyChapter??80)!==anchor||(scene??current.playbackChapter??80)!==anchor))return;
 if(book&&(current.source.imported||current.playbackChapter!==80+current.sequence||
    cursor.storyChapter!==current.playbackChapter||cursor.storyChapter>editionFor(editionId).chapters))return;
 const seen=new Set<number>();
 for(let i=0;i<=branch.cursor;i++){
  const world=branch.snapshots[i].worldState,c=world.continuation;
  if(!c||only!==undefined&&c.sequence!==only)continue;
  const n=c.sequence;
  if(!Number.isSafeInteger(n)||n<=inherited||n>current.sequence||seen.has(n))continue;
  seen.add(n);
  if(!matches(world)||world.storyNodeId!==cursor.storyNodeId||c.source.sceneId!==current.source.sceneId||
     sceneChapter(world)!==scene||c.source.through!==current.source.through||c.source.imported!==current.source.imported||
     c.source.sha256!==current.source.sha256)continue;
  const original=c.episodes.filter(ep=>ep.number===n);
  if(original.length!==1)continue;
  const parsed=episodeSchema.safeParse(original[0]);
  if(!parsed.success)continue;
  const ep=parsed.data;
  // Very old saves can have prose but no review. Never silently upgrade a
  // blocked, contradictory or incomplete review into a legacy text.
  if(!ep.narrative.trim()||ep.review&&!approvedForReplay(ep))continue;
  if(book){
   const source=ep.sourceChapter;
   const expected=editionId==='cheng120'?'wikisource-collated':'user-pdf-guiyou108';
   if(c.source.imported||ep.narrative.length>1800||!source?.title.trim()||source.sourceEdition!==expected||
      source.chapter!==80+n||source.chapter!==world.storyChapter||source.chapter!==c.playbackChapter||
      source.chapter>editionFor(editionId).chapters)continue;
  }else if(ep.sourceChapter||(world.storyChapter??80)!==anchor||(scene??c.playbackChapter??80)!==anchor)continue;
  yield {episode:ep,world,editionId,inherited,uid};
 }
}

export function recordedEpisode(journal:Journal,number:number){
 if(Number.isSafeInteger(number)&&number>0)return recorded(journal,number).next().value;
}

export interface PastStory{
 number:number;
 label:string;
 title:string;
 narrative:string;
 reviewed:boolean;
}

/** Cheap eligibility check for the collapsed control. Recent episodes are
 * rendered inline and inherited episodes have their own disclosure. */
export function hasEarlierStories(journal:Journal,limit:number|null){
 const branch=currentBranch(journal);
 const world=branch?.snapshots[branch.cursor]?.worldState,c=world?.continuation;
 if(!c||!branch.cursor||branch.id!==journal.active||limit!==null&&!(limit>=(sceneChapter(world)??80)))return false;
 const origin=branch.id==='if'?branchOrigin(branch):undefined;
 const fork=branch.id==='if'?origin?.sequence:0;
 if(fork===undefined||limit!==null&&limit<(origin?.chapter??80))return false;
 return c.sequence-fork>c.episodes.filter(ep=>ep.number>fork&&ep.number<=c.sequence).length;
}

/** Project only the fields the reader can see. Keep no references to the
 * journal, review notes, imported source, messages, player tasks or ledger. */
export function earlierStories(journal:Journal,limit:number|null=null,includeRecent=false):PastStory[]{
 const branch=currentBranch(journal);
 const recent=branch?.snapshots[branch.cursor]?.worldState.continuation?.episodes;
 if(!recent)return [];
 const visible=new Set(recent.map(ep=>ep.number));
 const rows:PastStory[]=[];
 for(const {episode:ep,world,inherited} of recorded(journal)){
  if(!includeRecent&&visible.has(ep.number)||limit!==null&&!(Math.max(sceneChapter(world)??80,requiredChapter(world))<=limit))continue;
  const label=ep.sourceChapter?'第 '+ep.sourceChapter.chapter+' 回':
   (branch.id==='if'?'IF · ':'')+'第 '+(ep.number-inherited)+' 段';
  rows.push({number:ep.number,label,title:ep.title.trim()||'未题名',narrative:ep.narrative,reviewed:!!ep.review});
 }
 return rows.reverse();
}

export function matchesStory(story:PastStory,query:string){
 const text=query.normalize('NFKC').trim().toLowerCase();
 if(!text)return true;
 const number=text.match(/^第?\s*(\d+)\s*([段回])?$/);
 if(number)return story.label.includes('第 '+Number(number[1])+' '+(number[2]??''));
 return [story.title,story.narrative].some(value=>value.normalize('NFKC').toLowerCase().includes(text));
}
