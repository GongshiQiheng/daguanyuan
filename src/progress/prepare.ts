import {mainProgressKey} from '../fate/save';
import {useHistoryPage} from '../fate/history';
import {sightsKey,useSights} from '../journey/sights';
import {useVisit} from '../journey/visit';
import {ledgerKey} from '../journey/volumes';
import {throwIfAborted} from '../loading/abort';
import {fetchRepertory} from '../repertory/catalogue';
import {bookmarkKey} from '../repertory/readingPath';
import {useSimulation,useStoryHost} from '../simulation/entry';
import {editionStorageKey} from '../simulation/journalStorage';
import {useGarden} from '../state/store';
import type {Request,Result} from './backup';
import {readingKey,validateReading} from './reading';
import type {Slot} from './records';
import {capture,commit,pendingKey,read,stale,TransferError,undoKey,type Disk,type Values} from './transaction';

export const keys:Record<Slot,string>={
  ledger:ledgerKey,sights:sightsKey,main:mainProgressKey,reading:readingKey,bookmark:bookmarkKey,
  original80:editionStorageKey('original80'),cheng120:editionStorageKey('cheng120'),guiyou108:editionStorageKey('guiyou108'),
};

type Job={mode:'export';stories:boolean}|{mode:'import';file:File}|{mode:'undo'};
export interface Preview extends Omit<Result,'updates'>{
  prior:boolean;
  notices:string[];
  confirm:(selected:Slot[])=>Promise<void>;
}
const unavailable='浏览器未开放本机存储。请检查隐私设置后重试。';

async function process(request:Request,signal:AbortSignal):Promise<Result>{
  const book=()=>fetchRepertory(signal).catch(()=>{throw new TransferError('公开书目暂未载入，无法核验原著书签，请稍后重试。');});
  const fallback=async()=>{
    throwIfAborted(signal);
    const {processBackup}=await import('./backup');
    throwIfAborted(signal);
    return processBackup(request,book);
  };
  if(typeof Worker==='undefined')return fallback();
  let worker:Worker;
  try{worker=new Worker(new URL('./transfer.worker.ts',import.meta.url),{type:'module'});}
  catch{return fallback();}
  return new Promise<Result>((resolve,reject)=>{
    const stop=()=>{worker.terminate();signal.removeEventListener('abort',abort);};
    const abort=()=>{stop();reject(new DOMException('已取消','AbortError'));};
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage=({data})=>{
      if(data.catalogue){
        book().then(value=>worker.postMessage({book:value})).catch(error=>{stop();reject(error);});
        return;
      }
      stop();
      if(data.error)reject(new TransferError(data.error));
      else resolve(data.result);
    };
    worker.onerror=event=>{
      event.preventDefault();stop();
      fallback().then(resolve,reject);
    };
    worker.onmessageerror=()=>{stop();reject(new TransferError('无法读取核验结果，请重试。'));};
    try{worker.postMessage({request});}catch{stop();fallback().then(resolve,reject);}
  });
}

function storage(){
  try{return localStorage;}catch{throw new TransferError(unavailable);}
}
export function recoveryState(){
  const disk=storage();
  return {pending:read(disk,pendingKey)!==null,undo:read(disk,undoKey)!==null};
}
// A damaged receipt or a newer play session may make rollback impossible.
// Discard only that particular receipt, never another tab's replacement.
export function reviewDiscard(){
  const disk=storage(),pending=read(disk,pendingKey),receipt=read(disk,undoKey);
  return {confirm(){
    if(read(disk,pendingKey)!==pending||read(disk,undoKey)!==receipt)throw new TransferError(stale);
    try{
      disk.removeItem(pendingKey);
      disk.removeItem(undoKey);
    }catch{
      if(pending!==null)try{disk.setItem(pendingKey,pending);}catch{/* The receipt can still be opened. */}
      throw new TransferError('无法删除撤销记录，请检查存储设置。游玩进度未改动。');
    }
  }};
}
// A damaged file also shows a warning, but its empty fallback is not a save.
// Only prefer the in-memory page after the reader has actually played.
function localThread(raw:string|null,unavailable=false){
  const current=useHistoryPage.getState(),p=current.page;
  if(!unavailable&&!current.warning&&current.raw===raw)return;
  if(p.step!=='gate'||p.seen||p.observed.length||p.endings.length||p.later)return p;
}
function persistedLimit(raw:string|null){
  try{return raw===null?null:validateReading(JSON.parse(raw)).spoilerLimit;}
  catch{return null;}
}
function ensureIdle(restore:boolean){
  const s=useSimulation.getState();
  if(s.automatic||s.phase!=='ready'||s.preview||useStoryHost.getState().status==='loading')
    throw new TransferError('请先停止自动续演，等待本次推演完成后再操作。');
  const runtime=useStoryHost.getState().runtime?.getState();
  if(restore&&runtime?.unsavedEditions.length)
    throw new TransferError('有推演进度只保存在本页。请先勾选「包含三版推演」下载备份，再处理存档提示。');
  if(restore&&(useVisit.getState().temporary||useSights.getState().temporary||
    runtime?.storageNotice))
    throw new TransferError('有进度未能正常保存，请先备份本页进度并处理存档提示。');
}
export async function prepare(job:Job,signal:AbortSignal):Promise<Preview>{
  throwIfAborted(signal);
  const garden=useGarden.getState(),data=garden.data,limit=garden.spoilerLimit;
  if(!data)throw new TransferError('园中资料正在载入，请稍后重试。');
  ensureIdle(job.mode!=='export');
  const notices:string[]=[];
  let disk:Disk|undefined,expected:Values;
  try{
    disk=storage();
    expected=capture(disk,keys);
  }catch(error){
    if(job.mode!=='export')throw error;
    disk=undefined;
    expected=Object.fromEntries([...Object.keys(keys),'pending','receipt'].map(key=>[key,null]));
    notices.push('无法读取浏览器存储。这份备份只含本页能取得的项目。');
  }
  const held=localThread(expected.main,!disk);
  const keepThread='本页主线与已存记录不同。请先备份本页并保存文件，刷新页面后再恢复。';
  if(job.mode!=='export'&&held)throw new TransferError(keepThread);
  if(job.mode==='import'&&expected.pending!==null)throw new TransferError('请先处理上次中断的恢复。');
  const values={...expected};
  if(job.mode!=='undo')values.receipt=null;
  const savedLimit=persistedLimit(expected.reading);
  const protectPage=limit!==null&&(savedLimit===null||savedLimit>limit);
  if(job.mode!=='export'&&protectPage)
    throw new TransferError('本页防剧透范围比已存设置更严格。请先在游园设置里重新保存阅读上限，避免重载后显示未读内容。');
  if(job.mode==='export'){
    if(held){
      values.main=JSON.stringify(held);
      notices.push('主线采用当前页面的选择。未改动浏览器原档或其他页面保存的进度。');
    }
    if(protectPage){
      values.reading=JSON.stringify({readingProgress:limit,spoilerLimit:limit});
      notices.push('防剧透采用本页较严格的阅读上限。');
    }
    const visit=useVisit.getState(),sights=useSights.getState();
    if(visit.temporary||!disk&&(visit.ledger.last||visit.ledger.solved.length))values.ledger=JSON.stringify(visit.ledger);
    if(sights.temporary||!disk&&sights.found.length)values.sights=JSON.stringify(sights.found);
    const runtime=useStoryHost.getState().runtime?.getState();
    if(runtime?.unsavedEditions.length){
      if(job.stories){
        for(const id of runtime.unsavedEditions){
          const journal=runtime.editionJournals[id];
          if(!journal)throw new TransferError('本页有一版推演暂时无法读取，请先保留当前页面。');
          values[id]=JSON.stringify(journal);
        }
        notices.push('有推演未能写入本机，备份优先采用本页的推演进度。请确认对应版本已列入备份，其他页面的存档不会改动。');
      }else notices.push('有推演只保存在本页，此文件未包含它。请返回并勾选「包含三版推演」。');
    }
    if(!job.stories)values.original80=values.cheng120=values.guiyou108=null;
  }
  const previewLimit=savedLimit===null?limit:Math.min(limit??120,savedLimit);
  const {rows,date,blob,updates}=await process({...job,values,data,limit:previewLimit},signal);
  throwIfAborted(signal);
  function apply(selected:Slot[]){
    throwIfAborted(signal);
    if(job.mode==='export'||!disk)throw new TransferError('备份预览不能写入本机。');
    ensureIdle(true);
    if(localThread(expected.main))throw new TransferError(keepThread);
    const g=useGarden.getState();
    if(g.data!==data||g.spoilerLimit!==limit||g.readingProgress!==garden.readingProgress)
      throw new TransferError(stale);
    const changes:Values={};
    for(const slot of selected){
      if(!Object.hasOwn(updates,slot))throw new TransferError(stale);
      changes[slot]=updates[slot];
    }
    if(job.mode==='undo'&&Object.keys(changes).length!==Object.keys(updates).length)
      throw new TransferError('请完整撤销同一次恢复。');
    commit(disk,keys,expected,changes,job.mode==='undo');
  }
  return {rows,date,blob,notices,prior:expected.receipt!==null,async confirm(selected){
    // Guard cooperating tabs in addition to rechecking every stored preimage.
    if(typeof navigator!=='undefined'&&navigator.locks)
      await navigator.locks.request('daguanyuan.progress', {signal},()=>apply(selected));
    else apply(selected);
  }};
}
