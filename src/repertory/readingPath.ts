import type {MotifRun,Repertory} from './data';
import {resolveShot} from './address';
import type {ShotAddress} from './address';

// The bookmark and the garden may carry public identifiers, never a copy
// of the catalogue, a user's search text, or an unreleased future scene.
export type ReadingPath=
  | {kind:'trail';title:string}
  | {kind:'motif';id:string;beatId:string;whole:boolean};
type Book=Pick<Repertory,'scenes'|'trails'|'motifs'>;
type Context={trail?:number;run?:MotifRun;returnTo?:MotifRun};
export function restorePath(book:Book,shot:ShotAddress,path?:ReadingPath):Context{
  const match=resolveShot(book.scenes,shot);
  if(!match)return {};
  if(path?.kind==='trail'){
    // Reading limits can change both the number and the order of trails.
    const trail=book.trails.findIndex(t=>t.title===path.title&&t.sceneIds.includes(shot.sceneId));
    return trail<0?{}:{trail};
  }
  if(path?.kind!=='motif')return {};
  const motif=book.motifs?.find(m=>m.id===path.id);
  const position=motif?.nodes.findIndex(n=>n.sceneId===shot.sceneId&&n.beatId===path.beatId&&
    match.scene.beats.some(b=>b.id===n.beatId&&b.highlight?.paragraphId===n.paragraphId))??-1;
  if(!motif||position<0)return {};
  const run={motif,position};
  return path.whole||shot.beatId!==path.beatId?{returnTo:run}:{run};
}

export function motifPath(run:MotifRun,whole:boolean):ReadingPath{
  return {kind:'motif',id:run.motif.id,beatId:run.motif.nodes[run.position].beatId,whole};
}

export const bookmarkKey='daguanyuan.repertory.position.v1';
type Bookmark={scene:string;index:number;path?:ReadingPath;beat?:string;offsetMs?:number};
function knownPath(path:unknown):ReadingPath|undefined{
  if(!path||typeof path!=='object'||!('kind' in path))return;
  if(path.kind==='trail'&&'title' in path&&typeof path.title==='string')
    return {kind:'trail',title:path.title};
  if(path.kind==='motif'&&'id' in path&&typeof path.id==='string'&&
     'beatId' in path&&typeof path.beatId==='string'&&'whole' in path&&typeof path.whole==='boolean')
    return {kind:'motif',id:path.id,beatId:path.beatId,whole:path.whole};
}

export function readBookmark():Bookmark{
  try{
    const value=JSON.parse(localStorage.getItem(bookmarkKey)??'null');
    if(typeof value?.scene==='string'&&Number.isSafeInteger(value.index)&&value.index>=0)
      return {scene:value.scene,index:value.index,beat:value.beat,path:knownPath(value.path),
        offsetMs:Number.isSafeInteger(value.offsetMs)&&value.offsetMs>=0?value.offsetMs:undefined};
  }catch{/* storage may be disabled */}
  return {scene:'',index:0};
}

/** Keep old two-field marks readable. New path marks prefer stable beat
 * identifiers to ordinal numbers when a scene is re-edited. */
export function previousPage(book:Book,mark:Bookmark){
  const scene=book.scenes.find(s=>s.id===mark.scene);
  const beat=mark.beat===undefined?scene?.beats[mark.index]:scene?.beats.find(b=>b.id===mark.beat);
  if(!scene||!beat)return;
  const index=scene.beats.indexOf(beat);
  const offset=mark.offsetMs;
  return {scene,index,offsetMs:offset!==undefined&&Number.isSafeInteger(offset)&&offset>=0&&offset<beat.durationMs?offset:undefined};
}

export function savePage(scene:string,index:number,beat:string,path?:ReadingPath,offsetMs?:number){
  const mark:Bookmark=path?{scene,index,beat,path,offsetMs}:{scene,index};
  try{localStorage.setItem(bookmarkKey,JSON.stringify(mark))}catch{/* reading is available in private mode */}
}
