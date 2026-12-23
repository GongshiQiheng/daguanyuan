/** Older WebKit has AbortController but no AbortSignal.reason or throwIfAborted(). */
export function abortReason(signal: AbortSignal): unknown {
  return signal.reason === undefined ? new DOMException('资源载入已取消', 'AbortError') : signal.reason;
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortReason(signal);
}
