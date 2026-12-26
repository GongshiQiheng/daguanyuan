import {useEffect,useRef,useState} from 'react';
import {Download,FileUp,RotateCcw,X} from 'lucide-react';
import {editionIds} from '../data/editions';
import type {Slot} from './records';
import type {Row} from './backup';
import {prepare,recoveryState,reviewDiscard,type Preview} from './prepare';
import {TransferError} from './transaction';
import './progress.css';

type Job=Parameters<typeof prepare>[0];
const caption:Record<Row['action'],string>={
  add:'新增',merge:'合并后',same:'保持原样',replace:'替换为',skip:'跳过',export:'备份',undo:'恢复为',
};
function SavedFile({blob,date}:{blob:Blob;date:string}){
  const [url,set]=useState('');
  useEffect(()=>{
    const path=URL.createObjectURL(blob);
    set(path);
    return ()=>URL.revokeObjectURL(path);
  },[blob]);
  return url?<a href={url} download={'大观园-本机进度-'+date.slice(0,10)+'.json'} className="progress-primary">
    <Download size={16}/>保存备份文件</a>:null;
}
function status(){
  try{return {...recoveryState(),blocked:false};}
  catch{return {pending:false,undo:false,blocked:true};}
}

export default function ProgressPanel({close}:{close:()=>void}){
  const [stories,include]=useState(true);
  const [pending,busy]=useState(false);
  const [message,report]=useState('');
  const [selection,select]=useState<Slot[]>([]);
  const [view,show]=useState<{job:Job['mode'];result:Preview}>();
  const [recovery,sync]=useState(status);
  const [discard,askDiscard]=useState<ReturnType<typeof reviewDiscard>>();
  const request=useRef<AbortController|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{(view?heading:title).current?.focus();},[view]);
  const cancel=()=>{
    request.current?.abort();request.current=null;
    busy(false);report('');show(undefined);askDiscard(undefined);sync(status());
  };
  const failed=(error:unknown)=>{
    report(error instanceof TransferError?error.message:'操作未完成，请检查本机存储与文件后重试。');
    sync(status());
  };
  const start=async(job:Job)=>{
    cancel();
    const controller=request.current=new AbortController();
    busy(true);
    try{
      const result=await prepare(job,controller.signal);
      if(controller.signal.aborted)return;
      select(result.rows.filter(r=>['add','merge','undo'].includes(r.action)).map(r=>r.slot));
      show({job:job.mode,result});
    }catch(error){if(!controller.signal.aborted)failed(error);}
    finally{if(!controller.signal.aborted)busy(false);}
  };
  const confirm=async()=>{
    if(!view||pending||!selection.length)return;
    const controller=request.current;
    busy(true);report('');
    try{
      await view.result.confirm(selection);
      // Re-read all journals, scene and tab caches from one consistent state.
      window.location.reload();
    }catch(error){
      if(controller?.signal.aborted)return;
      show(undefined);busy(false);failed(error);
    }
  };
  const {blocked,undo}=recovery;
  return <div className="progress-body">
    <header><h2 ref={title} tabIndex={-1}>本机进度</h2>
      <button type="button" onClick={close} aria-label="关闭备份工具"><X size={18}/></button>
    </header>
    <div className="progress-content">
      {recovery.pending&&<p role="alert">上次恢复中断。请先撤销，以免进度混用。</p>}
      {blocked&&<p role="alert">浏览器未开放本机存储。可以尝试备份本页进度，恢复前请检查隐私设置。</p>}
      {pending&&<p role="status">正在本机核验，请稍候…</p>}
      {message&&<p role="alert">{message}</p>}
      {discard&&<section>
        <h3>放弃上次撤销记录？</h3>
        <p>将保留眼下的进度，不再恢复旧记录。若恢复曾中断，部分项目可能仍是原来的进度。建议先导出本机进度。</p>
        <div className="progress-actions">
          <button type="button" onClick={cancel}>取消</button>
          <button type="button" onClick={()=>{
            try{discard.confirm();cancel();report('撤销记录已删除。当前进度未改动。');}
            catch(error){cancel();failed(error);}
          }}>保留当前进度，删除撤销记录</button>
        </div>
      </section>}
      {!view&&!pending&&!discard&&<>
        <section>
          <h3>带走游园进度</h3>
          <p>备份本浏览器已保存的主线与结局、行笺、景册、原著书签和防剧透设置。文件只保存在你的设备上。</p>
          <label><input type="checkbox" checked={stories} onChange={e=>include(e.target.checked)}/>包含三版推演、IF 分支、历史线和对话</label>
          {stories&&<p>含自选私人前情的版本会跳过。如需完整保留，请在该版推演设置里单独导出。</p>}
          <p>不含口令、画册身份、图片和私人原文。JSON 文件未加密，请妥善保管。</p>
          <button className="progress-primary" type="button"
            onClick={()=>void start({mode:'export',stories})}><Download size={16}/>预览备份</button>
        </section>
        <section>
          <h3>从备份恢复</h3>
          <p>只选自己导出的本机进度文件。选好后先核验和预览，确认前不会改动进度。</p>
          <input hidden type="file" ref={input} accept=".json,application/json" aria-label="选择本机进度文件"
            onChange={event=>{
              const file=event.target.files?.[0];
              event.target.value='';
              if(file)void start({mode:'import',file});
            }}/>
          <div className="progress-actions">
            <button type="button" disabled={blocked||recovery.pending} onClick={()=>input.current?.click()}>
              <FileUp size={16}/>选择 JSON 文件</button>
            {undo&&<button type="button" onClick={()=>void start({mode:'undo'})}>
              <RotateCcw size={16}/>撤销上次恢复</button>}
            {(undo||recovery.pending)&&<button type="button" onClick={()=>{
              try{askDiscard(reviewDiscard());report('');}catch(error){failed(error);}
            }}>清理撤销记录</button>}
          </div>
        </section>
      </>}
      {view&&<>
        <h3 ref={heading} tabIndex={-1}>{view.job==='export'?'核对备份内容':view.job==='undo'?'核对撤销内容':'选择要恢复的进度'}</h3>
        {view.result.notices.map(note=><p role="status" key={note}>{note}</p>)}
        {view.job==='import'&&<>
          <p>备份时间 · {new Date(view.result.date!).toLocaleString('zh-CN')}</p>
          <p>印记和题景合并，保留本机阅读位置。新设备可带入阅读上限。已有记录冲突时默认保留本机进度，勾选才会替换。</p>
          {view.result.rows.some(r=>editionIds.some(id=>id===r.slot))&&<p>推演按版本分别恢复，不会自动切换故事版本。</p>}
        </>}
        {view.job==='undo'&&<p>撤销上次恢复会移除当时新增的记录，并恢复替换前的内容。</p>}
        {!view.result.rows.length&&<p>尚无已保存的进度。</p>}
        <ul>{view.result.rows.map(row=>{
          const checked=selection.includes(row.slot),change=view.job==='import'&&['merge','replace','add'].includes(row.action);
          return <li key={row.slot}>
            <label>
              {change&&<input type="checkbox" checked={checked} disabled={pending}
                onChange={()=>select(checked?selection.filter(s=>s!==row.slot):[...selection,row.slot])}/>}
              <span><strong>{row.label}</strong>
                {row.before&&row.action!=='same'&&<small>本机 · {row.before}</small>}
                <small>{caption[row.action]} · {row.summary}</small>
                {row.slot==='reading'&&row.action==='replace'&&checked&&<small>会改动本机防剧透设置，请核对回目。</small>}
              </span>
            </label>
          </li>;
        })}</ul>
        {view.job==='export'&&!view.result.blob&&view.result.rows.length>0&&<p>没有可导出的项目。</p>}
        {view.job!=='export'&&selection.length>0&&<>
          {view.job==='import'&&<p>本机将保留一份可撤销记录。{view.result.prior?'这会替换上次的撤销记录。':''}继续游玩后可能无法撤销。</p>}
          <p>确认后会重新载入页面。请先保存未提交的内容并关闭其他游园页面。</p>
        </>}
      </>}
    </div>
    {(view||pending)&&<footer className="progress-actions">
      <button type="button" onClick={cancel}>{pending?'取消':'返回'}</button>
      {view?.result.blob&&<SavedFile blob={view.result.blob} date={view.result.date!}/>}
      {view&&view.job!=='export'&&<button className="progress-primary" type="button" disabled={!selection.length||pending}
        onClick={()=>void confirm()}>{view.job==='undo'?'确认撤销并重载':'确认恢复并重载'}</button>}
    </footer>}
  </div>;
}
