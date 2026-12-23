import {createElement,lazy,Suspense,useState,type ComponentType,type ReactNode} from 'react';
import {RenderGuard} from '../repertory/RenderGuard';

// React.lazy remembers a rejected import. A new attempt gets a new lazy
// identity but ordinary repaints keep the same component and playback time.
export function retryChunk<P extends object>(load:()=>Promise<{default:ComponentType<P>}>) {
  return function Attempt({args,loading=null,fallback=null,onFailure}:{
    args:P;loading?:ReactNode;fallback?:ReactNode;onFailure?:()=>void;
  }){
    const [View]=useState(()=>lazy(load));
    return <RenderGuard fallback={fallback} onFailure={onFailure}>
      <Suspense fallback={loading}>{createElement(View as ComponentType<P>,args)}</Suspense>
    </RenderGuard>;
  };
}
