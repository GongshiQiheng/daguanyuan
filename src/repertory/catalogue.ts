import {abortReason,throwIfAborted} from '../loading/abort';
import {fetchJson} from '../providers/fetchJson';
import type {Repertory} from './data';

type Request = {controller:AbortController;result:Promise<Repertory>;readers:number};
let pending:Request|undefined;
let catalogue:Repertory|undefined;

async function read(signal:AbortSignal) {
  const result=await fetchJson<Repertory>(import.meta.env.BASE_URL+'data/repertory.json',signal);
  throwIfAborted(signal);
  if(result.version!==1||result.reviewStatus!=='source_checked'||result.sourceEdition!=='wikisource-collated')throw Error('剧目与校本不符');
  return catalogue=result;
}

// The court entry starts reading while the stage modules load. The panel
// and the reader can join that transfer and leave independently.
export async function fetchRepertory(signal?:AbortSignal):Promise<Repertory>{
  if(signal)throwIfAborted(signal);
  if(catalogue)return catalogue;
  if(!pending){
    const controller=new AbortController();
    pending={controller,readers:0,result:read(controller.signal).finally(()=>{
      if(pending?.controller===controller)pending=undefined;
    })};
  }
  const request=pending;
  request.readers++;
  let cancel:(()=>void)|undefined;
  try{
    if(!signal)return await request.result;
    return await new Promise<Repertory>((resolve,reject)=>{
      cancel=()=>reject(abortReason(signal));
      signal.addEventListener('abort',cancel,{once:true});
      request.result.then(resolve,reject);
    });
  }finally{
    if(cancel)signal?.removeEventListener('abort',cancel);
    if(--request.readers===0&&pending===request){
      pending=undefined;
      request.controller.abort();
    }
  }
}
