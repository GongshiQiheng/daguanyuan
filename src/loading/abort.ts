/** Older WebKit has AbortController but no AbortSignal.reason or throwIfAborted(). */
export function abortReason(signal: AbortSignal): unknown {
  return signal.reason === undefined ? new DOMException('资源载入已取消', 'AbortError') : signal.reason;
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortReason(signal);
}

/** Detach a single reader without cancelling the other owners of the work. */
export function joinTransfer<T>(work:Promise<T>,signal:AbortSignal) {
  return new Promise<T>((resolve,reject)=>{
    const leave=()=>reject(abortReason(signal));
    if(signal.aborted)leave();
    else signal.addEventListener('abort',leave,{once:true});
    work.then(value=>{signal.removeEventListener('abort',leave);resolve(value)},
      error=>{signal.removeEventListener('abort',leave);reject(error)});
  });
}
