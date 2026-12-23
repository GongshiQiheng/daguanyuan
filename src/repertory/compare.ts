import {episodeSchema,type Continuation} from '../simulation/continuationTypes';
import type {Journal,WorldState} from '../simulation/types';
import {approvedForReplay} from './saved';
import type {Repertory} from './data';
import {revisit} from './navigation';

type Source=NonNullable<Continuation['episodes'][number]['sourceChapter']>;
const edition='wikisource-collated';

function reviewedEpisode(world:WorldState,number:number){
  const c=world.continuation;
  if(world.branchId!=='main'||world.editionId!=='cheng120'||!c||c.source?.through!==80||c.source.imported||
      number>c.sequence||c.sequence>40||c.playbackChapter!==80+c.sequence||world.storyChapter!==c.playbackChapter)return;
  const matches=c.episodes.filter(ep=>ep.number===number);
  if(matches.length!==1)return;
  const parsed=episodeSchema.safeParse(matches[0]);
  if(!parsed.success||!approvedForReplay(parsed.data))return;
  const ep=parsed.data,source=ep.sourceChapter;
  if(!ep.title.trim()||!ep.causality.trim()||ep.narrative.trim().length<200||ep.narrative.length>1800||
      source?.sourceEdition!==edition||source.chapter!==80+number||!source.title.trim())return;
  return {...ep,sourceChapter:source};
}

function sameSource(a:Source,b:Source|undefined){
  return !!b&&a.chapter===b.chapter&&a.sha256===b.sha256&&a.sourceEdition===b.sourceEdition&&a.title===b.title;
}

/** Local checks only. The visible excerpt must still belong to the selected
 * main snapshot, even if it has no usable shots. Do not search future ticks. */
export function comparisonSource(journal:Journal|null|undefined,world:WorldState,number:number,limit:number|null):Source|undefined{
  if(journal?.active!=='main'||journal.editionId!=='cheng120'||!Number.isInteger(number)||number<1||number>40||
      limit!==null&&!(80+number<=limit))return;
  const branch=journal.main;
  if(branch.id!=='main'||branch.intervention||branch.snapshots[branch.cursor]?.worldState!==world)return;
  const uid=branch.uid??world.worldId;
  if(uid!==world.worldId||uid!==undefined&&uid!=='main')return;
  const visible=reviewedEpisode(world,number);
  if(!visible)return;
  const original=branch.snapshots.slice(0,branch.cursor+1).find(s=>s.worldState.continuation?.sequence===number)?.worldState;
  if(!original||original.worldId!==uid)return;
  const saved=original===world?visible:reviewedEpisode(original,number);
  if(!saved||saved.title!==visible.title||saved.narrative!==visible.narrative||saved.causality!==visible.causality||
      !sameSource(saved.sourceChapter,visible.sourceChapter))return;
  return visible.sourceChapter;
}

/** firstScene opens the first entry. Check all its same-chapter neighbours
 * before allowing the reader to step through them in publication order. */
export function matchesChapter(book:Repertory,source:Source){
  if(book.version!==1||book.reviewStatus!=='source_checked'||book.sourceEdition!==edition||
      source.sourceEdition!==edition||!Number.isInteger(source.chapter)||source.chapter<81||source.chapter>120||
      !/^[a-f0-9]{64}$/.test(source.sha256))return false;
  const scenes=book.scenes.filter(s=>s.chapter===source.chapter);
  return scenes.length>0&&scenes.every(s=>s.editionId==='cheng120'&&s.chapterSha256===source.sha256);
}

// fetchRepertory caches its checked public catalogue. Cache only public
// headings here, never a private episode, its narrative or a rejected job.
const headings=new Map<string,string>();
export async function compareChapter(current:()=>Source|undefined,signal:AbortSignal){
  const source=current();
  if(signal.aborted||!source)return 'stale';
  const live=()=>!signal.aborted&&sameSource(source,current());
  const {fetchRepertory,loadChapter}=await import('./reading');
  if(!live())return 'stale';
  const book=await fetchRepertory(signal);
  if(!live())return 'stale';
  if(!matchesChapter(book,source))return 'mismatch';
  const {chapter,sha256}=source;
  const key=chapter+'.'+sha256;
  let title=headings.get(key);
  if(title===undefined){
    const text=await loadChapter(chapter,sha256,signal);
    if(!live())return 'stale';
    title=text.title;
    headings.set(key,title);
  }
  if(title!==source.title)return 'mismatch';
  if(!live())return 'stale';
  revisit({chapter});
  return 'opened';
}
