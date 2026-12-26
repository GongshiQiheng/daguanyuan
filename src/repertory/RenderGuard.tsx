import {Component, type ReactNode} from 'react';

type Props={children:ReactNode; fallback:ReactNode; onFailure?:()=>void};

/** Keep a failed optional renderer or chunk from interrupting the reader. */
export class RenderGuard extends Component<Props,{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){this.props.onFailure?.()}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}

let available:boolean|undefined;
// Controls rendered inside a book must not allocate a WebGL context to
// decide on a label. Only an actual visit or performance probes the device.
export const stageUnavailable=()=>available===false;
export function supportsStage(){
  if(available!==undefined)return available;
  if(typeof window!=='undefined'&&window.gardenArrival?.canvas)return available=true;
  try{
    const ctx=document.createElement('canvas').getContext('webgl2');
    ctx?.getExtension('WEBGL_lose_context')?.loseContext();
    return available=!!ctx;
  }catch{return available=false}
}
