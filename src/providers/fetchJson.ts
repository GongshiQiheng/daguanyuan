import {abortReason, throwIfAborted} from '../loading/abort';
import {isManagedAsset} from '../loading/assetDelivery';

/** Avoid timing out in the asset queue or retrying its three attempts three more times. */
export async function fetchJson<T>(url:string, signal?:AbortSignal, timeoutMs?:number):Promise<T>{
 const managed=isManagedAsset(url);
 const attempts=managed?1:3;
 const limit=timeoutMs??(managed?undefined:15000);
 for(let attempt=0;attempt<attempts;attempt++){
  throwIfAborted(signal);
  const controller=new AbortController();
  const abort=()=>controller.abort(signal?.reason);
  signal?.addEventListener('abort',abort,{once:true});
  const timer=limit===undefined?undefined:setTimeout(()=>controller.abort(),limit);
  let retryable=true;
  try{
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok){retryable=response.status===408||response.status===429||response.status>=500;throw Error(`资料暂未载入（${response.status}）`)}
   return await response.json() as T;
  }catch(error){
   throwIfAborted(signal);
   if(!retryable||attempt===attempts-1)throw new Error('资料暂未载入，请重试，或先打开轻量阅读。',{cause:error});
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
  await new Promise<void>((resolve,reject)=>{
   const stop=()=>{clearTimeout(delay);reject(signal && abortReason(signal))};
   const delay=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},500*(attempt+1));
   signal?.addEventListener('abort',stop,{once:true});
   if(signal?.aborted)stop();
  });
 }
 throw Error('资料暂未载入');
}
