// A file can name a section, never an arbitrary storage key. Keep the preimage
// before the first write. A surviving marker means the page closed mid-change.
export const undoKey='daguanyuan.progress.undo.v1';
export const pendingKey='daguanyuan.progress.pending.v1';
export type Disk=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type Values=Record<string,string|null>;
export class TransferError extends Error {}
export const stale='本机进度已变化。请关闭其他正在使用本站的页面，再重新预览。';
const unavailable='浏览器未开放本机存储。请检查隐私设置后重试。';

export function read(disk:Disk,name:string){
  try{return disk.getItem(name);}
  catch{throw new TransferError(unavailable);}
}
export function snapshot(disk:Disk,keys:Record<string,string>):Values {
  return Object.fromEntries(Object.entries(keys).map(([slot,key])=>[slot,read(disk,key)]));
}
type Write={name:string;from:string|null;to:string|null};
function replace(disk:Disk,change:Write){
  if(read(disk,change.name)!==change.from)throw new TransferError(stale);
  if(change.to===null)disk.removeItem(change.name);
  else disk.setItem(change.name,change.to);
  if(read(disk,change.name)!==change.to)throw Error();
}

/** Synchronous compare-and-write. Never roll another tab's change back with
 * ours. The receipt and marker also survive a browser exit during this loop. */
export function commit(disk:Disk,keys:Record<string,string>,expected:Values,updates:Values,undoing=false){
  const slots=Object.keys(updates);
  if(!slots.length||slots.some(slot=>!Object.hasOwn(keys,slot)))throw new TransferError('请先选择要恢复的进度。');
  const actual=snapshot(disk,keys);
  if(Object.keys(keys).some(slot=>actual[slot]!==expected[slot])||
    read(disk,undoKey)!==expected.receipt||read(disk,pendingKey)!==expected.pending)
    throw new TransferError(stale);
  if(!undoing&&expected.pending!==null)throw new TransferError('请先处理上次中断的恢复。');
  const writes=slots.filter(slot=>expected[slot]!==updates[slot])
    .map(slot=>({name:keys[slot],from:expected[slot],to:updates[slot]}));
  if(!undoing){
    const receipt=JSON.stringify({version:1,previous:Object.fromEntries(slots.map(slot=>[slot,expected[slot]])),applied:updates});
    writes.unshift({name:undoKey,from:expected.receipt,to:receipt});
  }
  const attempted:Write[]=[];
  // Mark an undo as pending too. Its preimages are already in the receipt.
  if(expected.pending===null)writes.splice(undoing?0:1,0,{name:pendingKey,from:null,to:'1'});
  writes.push({name:pendingKey,from:'1',to:null});
  if(undoing)writes.push({name:undoKey,from:expected.receipt,to:null});
  try{
    for(const change of writes){
      attempted.push(change);
      replace(disk,change);
    }
  }catch(error){
    let incomplete=false;
    for(const change of attempted.reverse()){
      if(incomplete&&(change.name===pendingKey||change.name===undoKey))continue;
      try{
        const value=read(disk,change.name);
        if(value===change.from)continue;
        if(value!==change.to){incomplete=true;continue;}
        replace(disk,{name:change.name,from:value,to:change.from});
      }catch{incomplete=true;}
    }
    if(incomplete){
      try{disk.setItem(pendingKey,'1');}catch{/* retain the receipt for manual recovery */}
      throw new TransferError('恢复中断。请勿继续游玩，检查存储空间后重新打开备份工具，尝试撤销。');
    }
    if(error instanceof TransferError)throw error;
    throw new TransferError('存储空间不足或写入受限，已保留原进度。请腾出空间再试。');
  }
}
export function capture(disk:Disk,keys:Record<string,string>):Values{
  return {...snapshot(disk,keys),receipt:read(disk,undoKey),pending:read(disk,pendingKey)};
}
