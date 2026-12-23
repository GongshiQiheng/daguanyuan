import {createContext,useContext,useLayoutEffect,useRef,useSyncExternalStore} from 'react';

type Failure={label:string;message:string;retry:(together:boolean)=>void};

/** Each garden owns one queue, including across the Canvas's React root.
 * A failure remains actionable only while its boundary remains mounted. */
export function recoveryQueue(){
  const listeners=new Set<()=>void>();
  let snapshot:Failure[]=[];
  function update(next:Failure[]){
    snapshot=next;
    for(const fn of listeners)fn();
  }
  return {
    snapshot:()=>snapshot,
    subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}},
    add(item:Failure){
      update([...snapshot,item]);
      return ()=>update(snapshot.filter(f=>f!==item));
    },
    retry(){
      const current=snapshot;
      for(const f of current)if(snapshot.includes(f))f.retry(current.length>1);
    },
  };
}
type Queue=ReturnType<typeof recoveryQueue>;
export const RecoveryContext=createContext<Queue|null>(null);
export function ReportFailure({label,message,retry}:Failure) {
  const queue=useContext(RecoveryContext);
  const latest=useRef(retry);
  useLayoutEffect(()=>{latest.current=retry});
  useLayoutEffect(()=>queue?.add({label,message,retry:all=>latest.current(all)}),[queue,label,message]);
  return null;
}
export function GardenRecovery({queue}:{queue:Queue}){
  const failures=useSyncExternalStore(queue.subscribe,queue.snapshot);
  if(!failures.length)return null;
  const labels=[...new Set(failures.map(f=>f.label))];
  const mismatch=failures.some(f=>/version|integrity|404/.test(f.message));
  return <div className="scene-error garden-recovery" role="alert">
    <strong>{labels.length===1?labels[0]+'细节暂不可用':'部分园景暂未载入'}</strong>
    {labels.length>1&&<small>{labels.join('、')}</small>}
    <p>{mismatch?'资源版本可能已更新。重试后仍无法加载时，请刷新页面。':'可以继续阅读和推演，联网后再补载园景。'}</p>
    <button type="button" onClick={queue.retry}>{failures.length>1?'一起重试':'重试此处'}</button>
  </div>;
}
