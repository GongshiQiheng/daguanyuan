import type {EarlyGarden,Packet} from './transfer';

declare const __GARDEN_OPEN__: {guide:Packet;shape:Packet;canopy:string};

// This is the only executable content inlined in the document. The site
// server permits its exact build-time hash. If blocked, the normal module
// still opens the site and owns both requests. No user data or URL is
// interpreted as a script source.
function start(){
  if(location.hash||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
  const canvas=document.createElement('canvas');
  let gl;
  try{gl=canvas.getContext('webgl2',{alpha:false,stencil:true,antialias:true})}catch{return}
  if(!gl)return;
  const state:EarlyGarden=window.gardenArrival??={};
  if(state.done||state.shape){gl.getExtension('WEBGL_lose_context')?.loseContext();return}
  state.canvas=canvas;
  const {guide,shape,canopy}=__GARDEN_OPEN__;
  const script=document.createElement('script');
  script.src=guide.url;script.integrity=guide.integrity;script.fetchPriority='high';
  state.dispose=()=>{gl.getExtension('WEBGL_lose_context')?.loseContext();state.canvas=state.dispose=state.canopy=undefined};
  script.onerror=()=>{script.onerror=null;state.dispose?.()};
  document.head.append(script);

  // Start the exact fetch before downloading its reader. Both application
  // and guide can consume this single promise, including on a cold tab.
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),90000);
  state.first=fetch(shape.url,{integrity:shape.integrity,priority:'high',signal:controller.signal})
    .then(response=>response.ok?response.arrayBuffer():Promise.reject(Error('Missing garden shape')))
    .finally(()=>clearTimeout(timer));
  void state.first.catch(()=>{});
  const image=new Image();
  image.crossOrigin='anonymous';image.fetchPriority='low';image.src=canopy;
  state.canopy=image;
  const leave=()=>{
    if(state.done||!location.hash)return;
    state.done=true;
    controller.abort();
    image.removeAttribute('src');
    state.dispose?.();
    if(window.gardenArrival===state)window.gardenArrival=undefined;
  };
  state.detach=()=>{window.removeEventListener('hashchange',leave);state.detach=undefined};
  window.addEventListener('hashchange',leave,{once:true});
}
start();
