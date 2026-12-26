import {useRef} from 'react';
import {ArrowDown,ArrowUp} from 'lucide-react';
import {gestures,type Gesture,type Control} from './gesture';

export function Handle({action,control,begin}:{action:Gesture;control:Control;begin:()=>void}){
  const grip=useRef<{x:number;y:number;t:number;hasMoved:boolean}|undefined>(undefined);
  const g=gestures[action],lift=g.direction===-1;
  const arrow=lift?<ArrowUp/>:<ArrowDown/>;
  return <button className={'handle '+(lift?'up':'down')} type="button"
    aria-label={g.name+'，拖动或按空格'} data-demo-action="gesture"
    onPointerDown={e=>{
      if(e.button!==0)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current={x:e.clientX,y:e.clientY,t:control.target,hasMoved:false};
    }}
    onPointerMove={e=>{
      const start=grip.current;
      if(!start||!e.currentTarget.hasPointerCapture(e.pointerId))return;
      const distance=(e.clientY-start.y)*g.direction;
      if(Math.abs(distance)>4||Math.abs(start.x-e.clientX)>4)start.hasMoved=true;
      if(!start.hasMoved)return;
      control.target=Math.max(control.target,Math.min(1,start.t+distance/Math.max(65,window.innerHeight*.146)));
      if(control.target>.992)begin();
    }}
    onClick={e=>{if(e.detail===0||!grip.current?.hasMoved)begin();grip.current=undefined;}}>
    <span className="track"><i>{arrow}</i></span>
    <strong>{g.name}</strong><small>{lift?'上拖':'下拖'} · 或按空格</small>
  </button>;
}
