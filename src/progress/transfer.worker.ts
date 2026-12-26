import {processBackup,type Request} from './backup';
import type {Repertory} from '../repertory/data';
import {TransferError} from './transaction';

// One job per worker. Only the public catalogue may be requested from the
// page, without a filename, query or any part of a user's save.
let supply:((book:Repertory)=>void)|undefined;
onmessage=(event:MessageEvent<{request:Request}|{book:Repertory}>)=>{
  if('book' in event.data){supply?.(event.data.book);return;}
  let catalogue:Promise<Repertory>|undefined;
  const book=()=>catalogue??=new Promise(resolve=>{supply=resolve;postMessage({catalogue:true});});
  processBackup(event.data.request,book).then(result=>postMessage({result})).catch(error=>
    postMessage({error:error instanceof TransferError?error.message:'核验未完成，请检查文件和可用内存后重试。'}));
};
