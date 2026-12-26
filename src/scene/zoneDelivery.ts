import ZoneWorker from './zoneWorker?worker&inline';

/** Give each pending sector its own cancellable decode. A rapid change of
 * courtyard must stop the old work rather than queue behind it. The caller
 * owns the original GLB fallback and verifies the transferred packet first. */
export function decodeZoneOffThread(bytes:Uint8Array,expectedSHA:string,signal?:AbortSignal):Promise<ArrayBuffer>{
  return new Promise((resolve,reject)=>{
    signal?.throwIfAborted();
    if(typeof Worker==='undefined')throw Error('Garden worker unavailable');
    const worker=new ZoneWorker();
    const close=()=>{
      signal?.removeEventListener('abort',cancel);
      worker.terminate();
    };
    const cancel=()=>{close();reject(signal?.reason)};
    const failed=()=>{close();reject(Error('Garden sector decoding failed'))};
    worker.onerror=event=>{event.preventDefault();failed()};
    worker.onmessageerror=failed;
    worker.onmessage=({data})=>{
      if(!(data instanceof ArrayBuffer)||!data.byteLength){failed();return}
      close();
      resolve(data);
    };
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      // Never transfer an unrelated byte range or a shared backing store.
      const packet=bytes.buffer instanceof ArrayBuffer&&bytes.byteLength===bytes.buffer.byteLength
        ?bytes:Uint8Array.from(bytes);
      worker.postMessage({packet,expectedSHA},[packet.buffer]);
    }catch(error){close();reject(error)}
  });
}
