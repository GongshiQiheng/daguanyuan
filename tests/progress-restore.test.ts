import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import {advance,emptyProgress} from '../src/fate/save';
import {readThread,storeThread,useHistoryPage} from '../src/fate/history';
import {volumes} from '../src/journey/volumes';
import {keys,prepare,recoveryState,reviewDiscard} from '../src/progress/prepare';
import {readLimit,readingKey} from '../src/progress/reading';
import {capture,commit,pendingKey,undoKey,type Disk} from '../src/progress/transaction';
import {ACCESS_KEY} from '../src/simulation/access';
import {useGarden} from '../src/state/store';

const id=volumes[0].steps[0].sceneId;
const ledger=JSON.stringify({solved:[id]});
const reading=JSON.stringify({readingProgress:26,spoilerLimit:26});
const sight=JSON.stringify(['daguanlou']);
const updates={ledger,sights:sight,reading};
const previous=JSON.stringify(['qujingtongyou']);
const records={ledger:{solved:[id]},sights:['daguanlou'],reading:{readingProgress:26,spoilerLimit:26},main:emptyProgress()};
const file=()=>new File([JSON.stringify({format:'daguanyuan.progress',version:1,createdAt:new Date(0).toISOString(),records})],'本机进度.json');
const original=useGarden.getState();
const originalHistory=useHistoryPage.getState();
const signal=()=>new AbortController().signal;
let disk:Disk;
let saved:Map<string,string>;
let block:(name:string,value:string|null)=>boolean;
beforeEach(()=>{
  block=()=>false;
  saved=new Map([[keys.sights,previous],[ACCESS_KEY,'绝对不动'],[keys.original80+'.before-import','现有专用撤销']]);
  disk={
    getItem:key=>saved.get(key)??null,
    setItem(key,value){if(block(key,value))throw Error('QuotaExceeded');saved.set(key,value);},
    removeItem(key){if(block(key,null))throw Error('unavailable');saved.delete(key);},
  };
  vi.stubGlobal('localStorage',disk);
  vi.stubGlobal('Worker',undefined);
  useGarden.setState({data:{} as CanonData,readingProgress:40,spoilerLimit:null});
  useHistoryPage.setState(readThread(disk),true);
});
afterEach(()=>{vi.unstubAllGlobals();useGarden.setState(original);useHistoryPage.setState(originalHistory,true);});

describe('compare, apply, and undo local records',()=>{
  it('warns about a session-only reading limit until a successful save',()=>{
    block=k=>k===readingKey;
    useGarden.getState().setSpoiler(true,29);
    expect(useGarden.getState()).toMatchObject({readingProgress:29,spoilerLimit:29,readingTemporary:true});
    expect(readLimit().spoilerLimit).toBeNull();
    block=()=>false;
    useGarden.getState().setSpoiler(true,30);
    expect(useGarden.getState().readingTemporary).toBe(false);
    expect(readLimit()).toEqual({readingProgress:30,spoilerLimit:30});
  });
  it('reads only known keys and does not touch storage until selecting items and explicitly confirming',async()=>{
    const before=new Map(saved);
    const plan=await prepare({mode:'import',file:file()},signal());
    expect(saved).toEqual(before);
    expect(plan.rows.map(r=>r.action)).toEqual(['add','merge','add','add']);
    await expect(plan.confirm([])).rejects.toThrow('选择');
    await expect(plan.confirm(['original80'])).rejects.toThrow('变化');
    expect(saved).toEqual(before);
    await plan.confirm(['sights','ledger']);
    expect(saved.get(keys.sights)).toEqual('["qujingtongyou","daguanlou"]');
    expect(saved.has(readingKey)).toBe(false);
    expect(saved.get(keys.ledger)).toEqual(ledger);
    expect(saved.has(keys.main)).toBe(false);
    expect(saved.get(undoKey)).not.toContain('绝对不动');
    expect(recoveryState()).toEqual({pending:false,undo:true});
    await expect(plan.confirm(['ledger'])).rejects.toThrow('变化');
    const undo=await prepare({mode:'undo'},signal());
    await expect(undo.confirm(['sights'])).rejects.toThrow('完整撤销');
    await undo.confirm(['ledger','sights']);
    expect(saved).toEqual(before);
  });
  it('persists an explicit reading limit across a reload and defers a conflict to the reader',async()=>{
    useGarden.getState().setSpoiler(true,12);
    expect(readLimit()).toEqual({readingProgress:12,spoilerLimit:12});
    const plan=await prepare({mode:'import',file:file()},signal());
    expect(plan.rows.find(r=>r.slot==='reading')).toMatchObject({action:'replace',before:'第 12 回 · 防剧透开启'});
    await plan.confirm(['main']);
    expect(readLimit().spoilerLimit).toBe(12);
    const second=await prepare({mode:'import',file:file()},signal());
    await second.confirm(['reading']);
    expect(readLimit()).toEqual({readingProgress:26,spoilerLimit:26});
    useGarden.setState(readLimit()); // The restore UI reloads before undo becomes available.
    const undo=await prepare({mode:'undo'},signal());
    await undo.confirm(['reading']);
    expect(readLimit().spoilerLimit).toBe(12);
    saved.set(readingKey,'{"readingProgress":true}');
    expect(readLimit().spoilerLimit).toBeNull();
  });
  it('guards a cancelled dialog, changed limits, stale tabs and progress made after an import',async()=>{
    const task=new AbortController(),initial=new Map(saved);
    const first=await prepare({mode:'import',file:file()},task.signal);
    task.abort();
    await expect(first.confirm(['main'])).rejects.toMatchObject({name:'AbortError'});
    expect(saved).toEqual(initial);
    const second=await prepare({mode:'import',file:file()},signal());
    useGarden.setState({spoilerLimit:5});
    await expect(second.confirm(['main'])).rejects.toThrow('变化');
    expect(saved).toEqual(initial);
    useGarden.setState(readLimit());
    const stale=await prepare({mode:'import',file:file()},signal());
    saved.set(keys.sights,sight);
    await expect(stale.confirm(['ledger'])).rejects.toThrow('变化');
    expect(saved.has(undoKey)).toBe(false);
    const plan=await prepare({mode:'import',file:file()},signal());
    await plan.confirm(['ledger','main']);
    saved.set(keys.ledger,JSON.stringify({solved:[id],last:id}));
    await expect(prepare({mode:'undo'},signal())).rejects.toThrow('变化');
    expect(saved.has(keys.main)).toBe(true);
  });
  it.each([undoKey,pendingKey,keys.ledger,keys.sights,keys.reading])('rolls back all writes and preserves prior undo if %s cannot be stored',name=>{
    saved.set(undoKey,'先前的撤销记录');
    const before=new Map(saved);
    block=k=>k===name;
    expect(()=>commit(disk,keys,capture(disk,keys),updates)).toThrow('原进度');
    expect(saved).toEqual(before);
  });
  it('does not clear a previous recovery receipt if quota prevents writing an undo step',async()=>{
    commit(disk,keys,capture(disk,keys),updates);
    const before=new Map(saved),plan=await prepare({mode:'undo'},signal());
    block=(name,value)=>name===keys.sights&&value===previous;
    await expect(plan.confirm(['ledger','sights','reading'])).rejects.toThrow('原进度');
    expect(saved).toEqual(before);
  });
  it('detects a browser exit mid-import and restores the exact original, including absent keys',async()=>{
    const before=new Map(saved);
    commit(disk,keys,capture(disk,keys),updates);
    // Simulate a process exit before the last write and before marker removal.
    saved.delete(keys.reading);saved.set(pendingKey,'1');
    expect(recoveryState()).toEqual({pending:true,undo:true});
    await expect(prepare({mode:'import',file:file()},signal())).rejects.toThrow('中断');
    const undo=await prepare({mode:'undo'},signal());
    await undo.confirm(['ledger','sights','reading']);
    expect(saved).toEqual(before);
  });
  it('keeps a recoverable marker even when the storage fails during rollback',async()=>{
    const before=new Map(saved);
    block=(k,v)=>k===keys.reading||k===keys.ledger&&v===null;
    expect(()=>commit(disk,keys,capture(disk,keys),updates)).toThrow('恢复中断');
    expect(recoveryState()).toEqual({pending:true,undo:true});
    block=()=>false;
    const undo=await prepare({mode:'undo'},signal());
    await undo.confirm(['ledger','sights','reading']);
    expect(saved).toEqual(before);
  });
  it('rejects a damaged or forged receipt even when the page was interrupted',async()=>{
    saved.set(pendingKey,'1');
    for(const receipt of ['{',JSON.stringify({version:1,previous:{[ACCESS_KEY]:null},applied:{[ACCESS_KEY]:'绝对不动'}}),
      JSON.stringify({version:1,previous:{sights:'["x"]'},applied:{sights:previous}})]){
      saved.set(undoKey,receipt);
      await expect(prepare({mode:'undo'},signal())).rejects.toThrow('撤销记录');
      expect(saved.get(ACCESS_KEY)).toBe('绝对不动');
    }
  });
  it('can explicitly abandon a broken receipt without losing progress or deleting a concurrent replacement',()=>{
    const before=new Map(saved);
    saved.set(pendingKey,'1');saved.set(undoKey,'{');
    const review=reviewDiscard();
    expect(recoveryState().pending).toBe(true);
    saved.set(undoKey,'someone else changed this');
    expect(()=>review.confirm()).toThrow('变化');
    expect(saved.has(undoKey)).toBe(true);
    reviewDiscard().confirm();
    expect(saved).toEqual(before);
  });
});

describe('protect the active page before reloading',()=>{
  const choice=(key:string)=>advance({...emptyProgress(),seen:true},key);
  const exportPage=()=>prepare({mode:'export',stories:false},signal());
  it('saves tab B’s unsaved story to the file without touching tab A’s browser save',async()=>{
    const a=readThread(disk),b=readThread(disk);
    const stored=storeThread(a,choice('shut'),disk);
    const staleTab=storeThread(b,choice('open'),disk);
    expect(staleTab.warning).toContain('另一页面');
    useHistoryPage.setState(staleTab,true);
    const plan=await exportPage();
    expect(plan.notices.join('')).toContain('当前页面');
    expect(JSON.parse(await plan.blob!.text()).records.main).toEqual(staleTab.page);
    expect(saved.get(keys.main)).toEqual(stored.raw);
    await expect(prepare({mode:'import',file:file()},signal())).rejects.toThrow('本页主线');
    await expect(prepare({mode:'undo'},signal())).rejects.toThrow('本页主线');
    expect(saved.get(keys.main)).toEqual(stored.raw);
  });
  it('also rescues a played page when another tab changed the disk before a further save',async()=>{
    const current=storeThread(readThread(disk),choice('ask'),disk);
    useHistoryPage.setState(current,true);
    saved.set(keys.main,JSON.stringify(choice('open')));
    const plan=await exportPage();
    expect(JSON.parse(await plan.blob!.text()).records.main).toEqual(current.page);
    await expect(prepare({mode:'import',file:file()},signal())).rejects.toThrow('本页主线');
  });
  it('rechecks an unsaved main choice on confirm even if the disk has not changed',async()=>{
    const plan=await prepare({mode:'import',file:file()},signal());
    const before=new Map(saved);
    block=key=>key===keys.main;
    const current=storeThread(readThread(disk),choice('ask'),disk);
    expect(current.warning).toContain('未成功');
    useHistoryPage.setState(current,true);
    await expect(plan.confirm(['sights'])).rejects.toThrow('本页主线');
    expect(saved).toEqual(before);
    const rescue=await exportPage();
    expect(JSON.parse(await rescue.blob!.text()).records.main).toEqual(current.page);
  });
  it('keeps a damaged original, does not pass its empty fallback off as a save, and exports later play',async()=>{
    saved.set(keys.main,'{malformed');
    const broken=readThread(disk);
    useHistoryPage.setState(broken,true);
    const initial=await exportPage();
    expect(initial.rows.find(row=>row.slot==='main')?.action).toBe('skip');
    expect(JSON.parse(await initial.blob!.text()).records.main).toBeUndefined();
    const plan=await prepare({mode:'import',file:file()},signal());
    expect(plan.rows.find(row=>row.slot==='main')?.action).toBe('skip');
    const held=storeThread(broken,{...emptyProgress(),observed:['gate']},disk);
    useHistoryPage.setState(held,true);
    const current=await exportPage();
    expect(JSON.parse(await current.blob!.text()).records.main).toEqual(held.page);
    expect(saved.get(keys.main)).toBe('{malformed');
  });
  it('supports a rescue export when access to storage is denied altogether',async()=>{
    const denied={getItem(){throw Error('SecurityError');},setItem(){throw Error('SecurityError');}};
    vi.stubGlobal('localStorage',denied);
    const played=storeThread(readThread(denied),choice('ask'),denied);
    useHistoryPage.setState(played,true);
    const rescue=await exportPage();
    expect(JSON.parse(await rescue.blob!.text()).records).toEqual({main:played.page});
    expect(rescue.notices.join('')).toContain('无法读取');
    await expect(rescue.confirm(['main'])).rejects.toThrow('不能写入');
    await expect(prepare({mode:'import',file:file()},signal())).rejects.toThrow('存储');
  });
  it('preserves the stricter tab limit when local settings were overwritten or could not be saved',async()=>{
    useGarden.getState().setSpoiler(true,23);
    saved.set(readingKey,JSON.stringify({readingProgress:80,spoilerLimit:null}));
    saved.set(keys.main,JSON.stringify(choice('ask')));
    const rescue=await exportPage();
    expect(rescue.rows.find(r=>r.slot==='main')?.summary).toContain('隐藏');
    expect(JSON.parse(await rescue.blob!.text()).records.reading.spoilerLimit).toBe(23);
    await expect(prepare({mode:'import',file:file()},signal())).rejects.toThrow('防剧透');
    expect(readLimit().spoilerLimit).toBeNull();
    useGarden.getState().setSpoiler(true,23);
    expect((await prepare({mode:'import',file:file()},signal())).rows).toHaveLength(4);
  });
});
