import type {Repertory,Variation} from './data';
import {isSaved,type StageScene} from './sceneSource';

export function variationFor(book:Pick<Repertory,'fiction'>,scene:StageScene){
  const source=book.fiction;
  if(isSaved(scene)||scene.editionId!=='original80'||source?.kind!=='fiction'||
    source.reviewStatus!=='staging_checked'||source.version!==1)return;
  const v=source.variations.find(x=>x.sceneId===scene.id&&x.chapterSha256===scene.chapterSha256);
  if(!v)return;
  const i=scene.beats.findIndex(b=>b.id===v.after);
  const mark=scene.beats[i]?.highlight;
  if(!mark||mark.paragraphId!==v.anchor.paragraphId||mark.start!==v.anchor.start||mark.end!==v.anchor.end||!scene.beats[i+1])return;
  return v;
}

export type AlternativeLink=Pick<Variation,'sceneId'|'after'|'question'>&{chapter:number};

// Preserve catalogue order for "上一处 / 下一处" even if an editor
// reorders the independently maintained fictional alternatives.
export function alternativeLinks(book:Repertory):AlternativeLink[]{
  return book.scenes.flatMap(scene=>{
    const fork=variationFor(book,scene);
    return fork?[{chapter:scene.chapter,sceneId:fork.sceneId,after:fork.after,question:fork.question}]:[];
  });
}
