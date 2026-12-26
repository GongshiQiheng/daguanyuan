import {Archive} from 'lucide-react';
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {retryChunk} from '../loading/retryChunk';
import {pendingKey} from './transaction';

const Panel=retryChunk(()=>import('./ProgressPanel'));
function interrupted(){
  try{return localStorage.getItem(pendingKey)!==null;}catch{return false;}
}
function Sheet({close}:{close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [attempt,retry]=useState(0);
  useLayoutEffect(()=>{dialog.current?.showModal();},[]);
  return createPortal(<dialog className="progress-sheet" aria-label="本机进度备份与恢复" ref={dialog}
    onClose={close} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
    <Panel key={attempt} args={{close:()=>dialog.current?.close()}}
      loading={<button type="button" onClick={close}>正在打开备份工具 · 取消</button>}
      fallback={<div role="alert">备份工具暂未载入。
        <button type="button" onClick={()=>retry(n=>n+1)}>重试</button>
        <button type="button" onClick={close}>返回</button>
      </div>}/>
  </dialog>,document.body);
}
export default function ProgressEntry(){
  const [active,show]=useState(interrupted);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={()=>show(true)}><Archive size={17}/>备份与恢复</button>
    {active&&<Sheet close={()=>show(false)}/>}
  </>;
}
