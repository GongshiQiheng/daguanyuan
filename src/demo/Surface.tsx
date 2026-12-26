import {Component,useEffect,useLayoutEffect,useRef,type PointerEvent,type ReactNode} from 'react';

/** A single click restores a clean view. Dragging to frame a shot must not do so. */
export function useReveal(reveal:(()=>void)|undefined){
  const start=useRef<[number,number]|null>(null);
  return {
    onPointerDownCapture:(e:PointerEvent)=>{
      start.current=reveal&&e.button===0&&e.isPrimary?[e.clientX,e.clientY]:null;
    },
    onPointerMoveCapture:(e:PointerEvent)=>{
      const p=start.current;
      if(p&&Math.hypot(e.clientX-p[0],e.clientY-p[1])>5)start.current=null;
    },
    onPointerUpCapture:(e:PointerEvent)=>{
      if(e.isPrimary&&start.current)reveal?.();
      start.current=null;
    },
    onPointerCancel:()=>{start.current=null;},
  };
}

/** Context creation can fail before Canvas has a renderer to report it.
 * A slow first frame also gets a non-destructive manual way to retry. */
export function useSurface(failed:(lost:boolean)=>void){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const host=root.current;
    const onError=(e:Event)=>{
      if(e.type==='webglcontextlost')e.preventDefault();
      if(e.target instanceof HTMLCanvasElement&&host?.contains(e.target))failed(true);
    };
    host?.addEventListener('webglcontextcreationerror',onError,true);
    host?.addEventListener('webglcontextlost',onError,true);
    return ()=>{
      host?.removeEventListener('webglcontextcreationerror',onError,true);
      host?.removeEventListener('webglcontextlost',onError,true);
    };
  },[failed]);
  return root;
}

export function SlowStart({retry}:{retry:()=>void}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const id=window.setTimeout(()=>{if(ref.current)ref.current.hidden=false;},18000);
    return ()=>window.clearTimeout(id);
  },[]);
  return <div className="slow-start" hidden ref={ref} role="status">仍在准备三维画面。若等候过久，可在设置里切换流畅画质。
    <button onClick={retry}>重新载入</button></div>;
}

export class GameError extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(!this.state.failed)return this.props.children;
    return <main className="front"><div className="brand" role="alert">
      <h2>本次演出中断</h2><p>请重新载入并从上次存档继续。若仍有问题，请检查安装文件。</p>
      <nav><button className="start" onClick={()=>location.reload()}>重新载入</button>
        {window.gardenDesktop&&<button onClick={()=>window.gardenDesktop?.quit()}>退出游戏</button>}</nav>
    </div></main>;
  }
}
