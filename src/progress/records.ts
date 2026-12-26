import {z} from 'zod';
import {editionFor,editionIds,type EditionId} from '../data/editions';
import type {CanonData} from '../data/types';
import views from '../../data/canon/garden-sights.json';
import {actFor,mergeLedgers,type Ledger} from '../journey/volumes';
import {mayRead,validateMainProgress} from '../fate/save';
import {times} from '../fate/sequel';
import {previousPage,restorePath} from '../repertory/readingPath';
import type {Repertory} from '../repertory/data';
import {reviewedSource} from '../simulation/continuation';
import {journalPrefix} from '../simulation/journalEncoding';
import {pack,unpack} from '../simulation/journalCompression';
import {currentWorld,restoreJournal} from '../simulation/world';
import {readable} from '../simulation/readingLimit';
import {validateReading} from './reading';
import {TransferError} from './transaction';

export const slots=['ledger','sights','bookmark','reading','main',...editionIds] as const;
export type Slot=typeof slots[number];
export type Context={data:CanonData;limit:number|null;book:()=>Promise<Repertory>};
export type RecordInfo={value:unknown;summary:string;encoded?:string};
const labels={ledger:'行笺',sights:'景册',bookmark:'原著书签',reading:'阅读进度',main:'主线进度'};
export const title=(id:Slot)=>id in labels?labels[id as keyof typeof labels]:editionFor(id as EditionId).shortTitle+'推演';
export const story=(s:Slot):s is EditionId=>editionIds.includes(s as EditionId);
const unique=(values:string[])=>new Set(values).size===values.length;
const scene=z.string().refine(id=>!!actFor(id));
const ledger=z.strictObject({solved:z.array(scene).refine(unique),last:scene.optional()});
const sights=z.array(z.string().refine(id=>views.sights.some(view=>view.placeId===id))).refine(unique);
const bookmark=z.strictObject({
  scene:z.string(),index:z.int().nonnegative(),beat:z.string().optional(),offsetMs:z.int().nonnegative().optional(),
  path:z.discriminatedUnion('kind',[
    z.strictObject({kind:z.literal('trail'),title:z.string()}),
    z.strictObject({kind:z.literal('motif'),id:z.string(),beatId:z.string(),whole:z.boolean()}),
  ]).optional(),
});

// restoreJournal validates locations, timelines and the edition. It deliberately
// accepts older shapes. An exchange file must not carry any extra properties.
function checkFields(input:unknown,clean:unknown){
  if(!input||typeof input!=='object')return;
  if(!clean||typeof clean!=='object'||Array.isArray(input)!==Array.isArray(clean))throw Error();
  for(const [key,value] of Object.entries(input)){
    if(!Object.hasOwn(clean,key))throw Error();
    checkFields(value,(clean as Record<string,unknown>)[key]);
  }
}
type Source='file'|'export'|'local';
function validateJournal(slot:EditionId,item:unknown,ctx:Context,source:Source):RecordInfo{
  const parsed=restoreJournal(JSON.stringify(item),ctx.data);
  const j=parsed.journal;
  if((j.editionId??'original80')!==slot)throw Error();
  if(source!=='export')checkFields(item,j);
  if(source==='local'&&parsed.changes.length)
    throw new TransferError('本版需要迁移，请先在推演设置里检查原档。');
  // A private source may be buried in a historical IF snapshot, not just
  // the active episode. Never move it or detach its provenance from a story.
  let canonical;
  for(const b of [j.main,j.if,...j.archives.map(a=>a.branch)]){
    for(const snapshot of b?.snapshots??[]){
      const c=snapshot.worldState.continuation;
      if(!c)continue;
      if(c.source.imported||c.source.characters!==0||c.source.sha256!=='reviewed-canon')
        throw new TransferError('含私人前情，请使用该版本的专用存档。');
      // The scene-specific source has already been rebuilt by restoreJournal.
      // Rebuild other public sources too, never trust a stored tail or summary.
      if(!c.source.sceneId)c.source=canonical??=reviewedSource(ctx.data,slot,80);
    }
  }
  const world=currentWorld(j);
  const summary=readable(world,ctx.limit)?
    (j.active==='if'?'IF 世界':'主故事')+' · 第 '+world.tick+' 步 · '+j.archives.length+' 条历史线':'超出阅读上限，内容已隐藏';
  return {value:j,summary,encoded:source==='file'?journalPrefix+pack(JSON.stringify(j)):undefined};
}

export async function validate(slot:Slot,input:unknown,ctx:Context,source:Source='file'):Promise<RecordInfo>{
  const raw=input as string;
  const item=source==='file'?input:JSON.parse(story(slot)&&raw.startsWith(journalPrefix)?unpack(raw.slice(journalPrefix.length)):raw);
  switch(slot){
    case 'ledger':{
      const value=ledger.parse(item);
      return {value,summary:value.solved.length+' 枚印记'};
    }
    case 'sights':{
      const value=sights.parse(item);
      return {value,summary:value.length+' 处题景'};
    }
    case 'reading':{
      const value=validateReading(item);
      return {value,summary:'第 '+value.readingProgress+' 回 · '+(value.spoilerLimit===null?'防剧透关闭':'防剧透开启')};
    }
    case 'main':{
      const value=validateMainProgress(item);
      checkFields(item,value);
      const later=value.later,visible=later&&(ctx.limit===null||times[later.step]<=ctx.limit);
      if(!mayRead(ctx.limit,value.step)||later?.active&&!visible)
        return {value,summary:'超出阅读上限，内容已隐藏'};
      let summary='前卷已选 '+value.picks.length+' 次';
      if(mayRead(ctx.limit,'ending'))summary+=' · '+value.endings.length+' 种走法';
      if(value.ink)summary+=' · 题帕 '+value.ink+' 处';
      if(visible){
        summary+=' · 晴雯篇'+(later.active?'':'（暂停）')+'第 '+times[later.step]+' 回，已选 '+later.acts.length+' 次';
        if(later.step==='witness')summary+='，已查 '+later.looked!.length+' 件';
        if(later.word)summary+='，已答晴雯';
        if(later.step==='visit'&&later.tea)summary+=later.tea===1?'，已斟茶':'，已递碗';
        if(later.step==='needle')summary+='，引线 '+later.stitches+' 处';
        if(ctx.limit===null||ctx.limit>=times.end)summary+=' · '+later.collection.length+' 种去处';
      }
      return {value,summary};
    }
    case 'bookmark':{
      const value=bookmark.parse(item);
      const book=await ctx.book();
      const page=previousPage(book,value);
      if(!page||page.index!==value.index||page.offsetMs!==value.offsetMs)throw Error();
      const shot={sceneId:value.scene,beatId:page.scene.beats[page.index].id};
      if(value.path&&!Object.keys(restorePath(book,shot,value.path)).length)throw Error();
      return {value,summary:ctx.limit!==null&&page.scene.chapter>ctx.limit?'超出阅读上限，内容已隐藏':
        '第 '+page.scene.chapter+' 回 · 第 '+(value.index+1)+' 镜'};
    }
    default:return validateJournal(slot,item,ctx,source);
  }
}
export function combine(slot:Slot,local:RecordInfo,incoming:RecordInfo){
  if(slot==='ledger'){
    const here=local.value as Ledger,there=incoming.value as Ledger;
    return {...mergeLedgers(here,there),last:here.last??there.last};
  }
  if(slot==='sights')return [...new Set([...(local.value as string[]),...(incoming.value as string[])])];
}
