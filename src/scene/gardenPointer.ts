import {events} from '@react-three/fiber';

// The garden only has click actions on 3D models. CameraControls owns the
// native drag, pinch and wheel listeners independently of R3F. Do not ask
// Three to hit-test the entire world for an operation that cannot pick it.
export function gardenTap(){
 let start:{x:number;y:number;id:number}|undefined;
 function motion(x:number,y:number){
  if(start&&Math.hypot(x-start.x,y-start.y)>5)start=undefined;
 }
 return {
  down(e:PointerEvent){
   start=e.isPrimary!==false&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:undefined;
  },
  move(e:PointerEvent){motion(e.clientX,e.clientY);},
  cancel(){start=undefined;},
  commit(e:MouseEvent){
   motion(e.clientX,e.clientY);
   const id='pointerId' in e?e.pointerId:undefined;
   const accept=!!start&&(id===undefined||id===start.id||typeof id==='number'&&id<=0);
   start=undefined;
   return accept;
  },
 };
}

export const gardenEvents:typeof events=store=>{
 const manager=events(store);
 const h=manager.handlers!;
 const tap=gardenTap();
 const {onClick,onPointerDown,onPointerMove,onPointerCancel,onPointerLeave}=h;
 h.onPointerDown=e=>tap.down(e as PointerEvent);
 h.onPointerMove=e=>{
  const p=e as PointerEvent;
  tap.move(p);
  if(!p.buttons&&p.pointerType!=='touch')onPointerMove(e);
 };
 h.onPointerUp=e=>tap.move(e as PointerEvent);
 h.onPointerCancel=e=>{tap.cancel();onPointerCancel(e);};
 // Touch implicitly leaves the element between pointerup and click.
 h.onPointerLeave=e=>{if((e as PointerEvent).buttons)tap.cancel();onPointerLeave(e);};
 h.onClick=e=>{
  if(!tap.commit(e as MouseEvent))return;
  // R3F requires a matching initial hit. Resolve it only for real taps,
  // at the same camera pose as the final raycast.
  onPointerDown(e);
  onClick(e);
 };
 h.onWheel=h.onDoubleClick=h.onContextMenu=()=>{};
 return manager;
};
