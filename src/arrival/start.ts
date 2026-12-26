import {arrival,packets,sharedShape,type GardenPose,type GuideData} from './transfer';
import {moveView,placeFrame,viewOf,welcome} from './camera';
import {painter} from './draw';

declare const __GARDEN_GUIDE__:GuideData;
const data=__GARDEN_GUIDE__;
const state=arrival();

async function guide(){
  // A fragment can open the novel, a volume, the map or a performance
  // independently. Never make WebGL a prerequisite for these entry points.
  if(!packets||location.hash||state.done||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
  const canvas=state.canvas??document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,stencil:true,antialias:true});
  if(!gl)return;
  const layer=document.createElement('section'),caption=document.createElement('span');
  const events=new AbortController(),options={signal:events.signal};
  let observer:ResizeObserver|undefined,frame=0;
  function dispose(){
    cancelAnimationFrame(frame);events.abort();observer?.disconnect();layer.remove();
    state.canvas=state.canopy=undefined;
    state.dragging=false;
    state.handOver?.();
    state.mount=state.sync=state.dispose=state.reset=undefined;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  state.dispose=dispose;
  canvas.addEventListener('webglcontextlost',dispose,options);
  try{
    const shape=sharedShape(packets);
    const crowns=state.canopy??new Image();
    if(!crowns.src){crowns.crossOrigin='anonymous';crowns.fetchPriority='low';crowns.src=data.canopy}
    const image=crowns.decode().then(()=>true,()=>false);
    const geometry=await shape;
    if(!document.body&&document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    if(events.signal.aborted||state.done||location.hash){dispose();return}
    const {paint,plant}=painter(gl,geometry,data);
    const {places}=data,main=places.find(p=>p[0]==='daguanlou')!;
    let w=1,h=1,custom=false,labels=true,close=true;
    let camera:GardenPose;
    function pointAt(id?:string){
      const place=places.find(p=>p[0]===id);
      return place?placeFrame(place,w,h,close):welcome(main,w,h);
    }
    function choose(id:string){
      state.selected=id;custom=false;close=true;
      camera=pointAt(id);schedule();
      state.choose?.(id);
    }
    layer.className='garden-guide';
    layer.setAttribute('aria-label','大观园全景');
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','拖动或按方向键旋转，滚轮或加减键缩放，按 Home 回到全园');
    caption.setAttribute('role','status');
    layer.append(canvas,caption);
    const signs=places.map(p=>{
      const button=document.createElement('button');
      button.textContent=p[1];button.setAttribute('aria-label','定位'+p[1]);
      button.onclick=()=>choose(p[0]);
      layer.append(button);
      return {button,place:p};
    });
    function project(){
      const view=viewOf(camera,w,h);
      const used:{x:number;y:number}[]=[];
      const rows=signs.map(row=>{
        const [,,x,,z,,max]=row.place;
        return {...row,...view.project([x,max[1]+2.5,z])};
      }).sort((a,b)=>a.depth-b.depth);
      for(const {x,y,depth,button,place} of rows){
        const show=labels&&(!state.selected||!close&&state.selected===place[0])&&
          depth>1&&depth<265&&x>54&&w-x>54&&y>Math.min(83,.21*h)&&y<h*.67&&
          !used.some(p=>Math.abs(x-p.x)<92&&Math.abs(y-p.y)<45);
        button.hidden=!show;
        if(show){
          button.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)';
          used.push({x,y});
        }
      }
      const name=places.find(p=>p[0]===state.selected)?.[1];
      const text=(name?name+' · ':'')+(state.choose?'正在添绘细节':'拖动旋转 · 点选院落');
      if(caption.textContent!==text)caption.textContent=text;
      return view;
    }
    function draw(){
      if(frame)cancelAnimationFrame(frame);frame=0;
      if(events.signal.aborted||!canvas.clientWidth)return;
      paint(project());
      layer.dataset.firstView='true';
    }
    function schedule(){
      state.pose=custom?camera:undefined;
      if(custom)state.paint?.(camera);
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function size(){
      if(!layer.clientWidth||!layer.clientHeight||events.signal.aborted)return;
      w=layer.clientWidth;h=layer.clientHeight;
      const scale=Math.min(window.devicePixelRatio||1,1.6,Math.sqrt(2300000/(w*h)));
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      if(!custom)camera=pointAt(state.selected);
      draw();
    }
    function move(dx:number,dy:number,k=1,pan=false){
      custom=true;camera=moveView(camera,w,h,dx,dy,k,pan);schedule();
    }
    type Finger={x:number;y:number};
    const fingers=new Map<number,Finger>();
    let tap:Finger|undefined;
    const pointer=(e:PointerEvent)=>({x:e.clientX,y:e.clientY});
    const dist=(a:Finger,b:Finger)=>Math.max(6,Math.hypot(b.x-a.x,b.y-a.y));
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==2)return;
      state.dragging=true;
      canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,pointer(e));
      tap=fingers.size===1&&!e.button?pointer(e):undefined;
    },options);
    canvas.addEventListener('pointermove',e=>{
      const p=fingers.get(e.pointerId);if(!p)return;
      const q=pointer(e);
      if(tap&&Math.hypot(tap.x-q.x,tap.y-q.y)<5)return;
      tap=undefined;
      const other=Array.from(fingers.values()).find(a=>a!==p);
      if(other)move((q.x-p.x)*.5,(q.y-p.y)*.5,dist(p,other)/dist(q,other),true);
      else move(q.x-p.x,q.y-p.y,1,!!(e.buttons&2)||e.shiftKey);
      fingers.set(e.pointerId,q);
    },options);
    canvas.addEventListener('pointerup',e=>{
      if(!fingers.delete(e.pointerId)||!tap)return;
      const box=canvas.getBoundingClientRect();tap=undefined;
      const x=Math.floor((e.clientX-box.left)*canvas.width/w);
      const y=canvas.height-1-Math.floor((e.clientY-box.top)*canvas.height/h);
      const id=paint(viewOf(camera,w,h),[x,y]);
      if(id)choose(id);
      draw();
    },options);
    const release=(e:PointerEvent)=>{
      fingers.delete(e.pointerId);tap=undefined;
      if(!fingers.size){state.dragging=false;state.handOver?.()}
    };
    canvas.addEventListener('lostpointercapture',release,options);
    canvas.addEventListener('pointercancel',release,options);
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),options);
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      move(0,0,Math.exp(Math.max(-.35,Math.min(.35,e.deltaY*(e.deltaMode?.03:.0016)))));
    },{...options,passive:false});
    canvas.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      const delta=h*.066;
      switch(e.key){
        case 'ArrowLeft':move(-delta,0);break;case 'ArrowRight':move(delta,0);break;
        case 'ArrowUp':move(0,delta);break;case 'ArrowDown':move(0,-delta);break;
        case '+':case '=':move(0,0,.85);break;case '-':move(0,0,1.17);break;
        case 'Home':state.selected=undefined;state.home?.();state.reset?.();break;
        default:return;
      }
      e.preventDefault();
    },options);
    state.reset=()=>{custom=false;camera=pointAt(state.selected);schedule()};
    state.sync=(id,visible,near)=>{
      labels=visible;
      if((id??undefined)!==state.selected||id&&close!==near){
        custom=false;state.selected=id??undefined;close=near;camera=pointAt(state.selected);
      }
      schedule();
    };
    observer=new ResizeObserver(size);
    state.mount=host=>{
      host.append(layer);
      for(const key of fingers.keys())if(!canvas.hasPointerCapture(key)){
        try{canvas.setPointerCapture(key)}catch{fingers.delete(key)}
      }
      observer!.observe(layer);size();
    };
    const host=document.getElementById('garden-arrival')??document.querySelector<HTMLElement>('.entry');
    if(!host||state.done){dispose();return}
    if(state.visitor)state.sync(state.visitor.id,state.visitor.labels,state.visitor.close);
    state.mount(host);
    if(await image&&!events.signal.aborted){plant(crowns);schedule()}
  }catch(error){dispose();if(!state.done)throw error}
}
// The full viewer has an independent, tested GLB path.
void guide().catch(error=>console.warn('首次园景未能预览',error));
