import type {CanonData} from '../data/types';
import type {Repertory} from '../repertory/data';
import {MAX_JOURNAL_BYTES} from '../simulation/journalEncoding';
import {validateReading} from './reading';
import {combine,slots,story,title,validate,type Context,type Slot,type RecordInfo} from './records';
import {TransferError,type Values} from './transaction';

const format='daguanyuan.progress';
type Records=Partial<Record<Slot,unknown>>;
export type Request={
  values:Values;data:CanonData;limit:number|null;
} & ({mode:'export';stories:boolean}|{mode:'import';file:File}|{mode:'undo'});
export type Row={
  slot:Slot;label:string;summary:string;before?:string;
  action:'add'|'merge'|'replace'|'same'|'skip'|'export'|'undo';
};
export type Result={rows:Row[];updates:Values;date?:string;blob?:Blob};
const invalid='文件格式、项目或版本不匹配。请选择本站导出的「本机进度」文件。';
const invalidUndo='撤销记录不完整，未改动本机进度。';
const skipped=(slot:Slot,error:unknown):Row=>({slot,label:title(slot),action:'skip',
  summary:error instanceof TransferError?error.message:'本机记录未通过校验，原记录已保留。'});

function fields(value:unknown,allowed:readonly string[]):value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length>0&&
    Object.keys(value).every(k=>allowed.includes(k));
}
async function readFile(file:File):Promise<{records:Records;date:string}>{
  if(!/\.json$/i.test(file.name)||!file.size||file.size>MAX_JOURNAL_BYTES)
    throw new TransferError('请选择不超过 64 MiB 的本机进度 JSON 文件。');
  let bytes;
  try{bytes=await file.arrayBuffer();}catch{throw new TransferError('文件无法读取，请重新选择。');}
  try{
    const data:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!fields(data,['format','version','createdAt','records'])||data.format!==format||data.version!==1||
      typeof data.createdAt!=='string'||new Date(data.createdAt).toISOString()!==data.createdAt||
      !fields(data.records,slots))throw Error();
    return {records:data.records,date:data.createdAt};
  }catch{throw new TransferError(invalid);}
}

async function exporting(request:Request&{mode:'export'},ctx:Context):Promise<Result>{
  const records:Records={},rows:Row[]=[];
  for(const slot of slots){
    const raw=request.values[slot];
    if(raw==null||!request.stories&&story(slot))continue;
    try{
      const {value,summary}=await validate(slot,raw,ctx,'export');
      records[slot]=value;
      rows.push({slot,label:title(slot),summary,action:'export'});
    }catch(error){rows.push(skipped(slot,error));}
  }
  if(!Object.keys(records).length)return {updates:{},rows};
  const createdAt=new Date().toISOString();
  const blob=new Blob([JSON.stringify({format,version:1,createdAt,records})],{type:'application/json'});
  if(blob.size>MAX_JOURNAL_BYTES)
    throw new TransferError('合计超过 64 MiB。请取消包含推演，再从各版本的推演设置分别导出存档。');
  return {rows,updates:{},blob,date:createdAt};
}

async function importing(request:Request&{mode:'import'},ctx:Context):Promise<Result>{
  const {records,date}=await readFile(request.file);
  // Preview is shown before the reader decides whether to take the limit.
  // Honour both devices' settings, including on a blank destination browser.
  if(records.reading!==undefined){
    try{
      const {spoilerLimit}=validateReading(records.reading);
      if(spoilerLimit!==null)ctx.limit=Math.min(ctx.limit??120,spoilerLimit);
    }catch{throw new TransferError('阅读进度未通过校验。未导入任何项目。');}
  }
  const rows:Row[]=[],updates:Values={};
  for(const slot of slots){
    if(!Object.hasOwn(records,slot))continue;
    let incoming:RecordInfo;
    try{incoming=await validate(slot,records[slot],ctx);}
    catch(error){
      if(error instanceof TransferError)throw error;
      throw new TransferError(title(slot)+'未通过校验。未导入任何项目。');
    }
    const raw=request.values[slot];
    let local:RecordInfo|undefined;
    if(raw!=null){
      try{local=await validate(slot,raw,ctx,'local');}
      catch(error){rows.push(skipped(slot,error));continue;}
    }
    const combined=local&&combine(slot,local,incoming);
    const value=combined??incoming.value;
    const equal=local&&JSON.stringify(value)===JSON.stringify(local.value);
    const summary=combined?(await validate(slot,combined,ctx)).summary:incoming.summary;
    const action=equal?'same':!local?'add':combined?'merge':'replace';
    rows.push({slot,label:title(slot),summary,before:local?.summary,action});
    if(!equal)updates[slot]=incoming.encoded??JSON.stringify(value);
  }
  return {rows,updates,date};
}

// Undo is local-only. Never accept a receipt from the file picker. Validate
// both sides against the same rules, and refuse to lose a later play session.
async function prior(values:Values,ctx:Context):Promise<Result>{
  try{
    const receipt:unknown=JSON.parse(values.receipt??'null');
    if(!fields(receipt,['version','previous','applied'])||receipt.version!==1||
      !fields(receipt.previous,slots)||!fields(receipt.applied,slots))throw Error();
    const {previous,applied}=receipt;
    if(typeof previous.reading==='string'){
      const {spoilerLimit}=validateReading(JSON.parse(previous.reading));
      if(spoilerLimit!==null)ctx.limit=Math.min(ctx.limit??120,spoilerLimit);
    }
    const updates:Values={},rows:Row[]=[];
    for(const slot of slots){
      if(!Object.hasOwn(previous,slot)&&!Object.hasOwn(applied,slot))continue;
      const old=previous[slot],next=applied[slot],current=values[slot];
      if((old!==null&&typeof old!=='string')||typeof next!=='string')throw Error();
      if(current!==next&&!(values.pending!==null&&current===old))
        throw new TransferError('恢复后进度已有新变化。为保留新进度，无法直接撤销。请先备份当前进度。');
      const from=await validate(slot,next,ctx,'local');
      const to=old===null?undefined:await validate(slot,old,ctx,'local');
      rows.push({slot,label:title(slot),action:'undo',before:current===next?from.summary:undefined,
        summary:to?.summary??'移除本次新增的记录'});
      updates[slot]=old;
    }
    return {rows,updates};
  }catch(error){
    if(error instanceof TransferError)throw error;
    throw new TransferError(invalidUndo);
  }
}

export async function processBackup(request:Request,book:()=>Promise<Repertory>):Promise<Result>{
  const ctx:Context={data:request.data,limit:request.limit,book};
  if(request.mode==='export')return exporting(request,ctx);
  if(request.mode==='undo')return prior(request.values,ctx);
  return importing(request,ctx);
}
