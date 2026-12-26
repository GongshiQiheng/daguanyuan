import {decodeShape,type GardenShape} from './geometry';

export type Packet={url:string;integrity:string;bytes:number};
export type OverviewFiles={shape:Packet;finish:Packet};
export type GardenPoint=[number,number,number];
export type GardenPose={position:GardenPoint;target:GardenPoint};
export type GuideData={
  places:[id:string,name:string,x:number,y:number,z:number,min:GardenPoint,max:GardenPoint][];
  trees:number[];
  shore:number[];
  faces:number[];
  canopy:string;
};
export type EarlyGarden={
  canvas?:HTMLCanvasElement;
  first?:Promise<ArrayBuffer>;
  detach?:()=>void;
  canopy?:HTMLImageElement;
  shape?:Promise<GardenShape>;
  dragging?:boolean;
  handOver?:()=>void;
  home?:()=>void;
  visitor?:{id:string|null;labels:boolean;close:boolean};
  pose?:GardenPose;
  selected?:string;
  reset?:()=>void;
  mount?:(host:HTMLElement)=>void;
  choose?:(id:string)=>void;
  sync?:(id:string|null,labels:boolean,close:boolean)=>void;
  paint?:(pose:GardenPose)=>void;
  dispose?:()=>void;
  done?:boolean;
};
declare global{interface Window{gardenArrival?:EarlyGarden}}
declare const __GARDEN_PACKETS__:OverviewFiles;

export const packets:OverviewFiles|undefined=typeof __GARDEN_PACKETS__==='undefined'?undefined:__GARDEN_PACKETS__;

export function arrival(){
  return window.gardenArrival??={};
}

// The site pins these immutable packets by content in both the opening
// script and the main module. Reject a failed transfer before parsing it.
async function request(packet:Packet,priority:RequestPriority){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),90000);
  try{
    const response=await fetch(packet.url,{signal:controller.signal,integrity:packet.integrity,priority});
    if(!response.ok)throw Error('Garden packet '+response.status);
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(bytes.length!==packet.bytes)throw Error('Incomplete garden packet');
    return bytes;
  }finally{clearTimeout(timer)}
}

// Whichever script runs first owns the single in-flight shape. The optional
// guide may be blocked, e.g. a user coming back from a direct reading link.
export function sharedShape(files:OverviewFiles){
  const state=arrival();
  return state.shape??=(state.first?state.first.then(buffer=>new Uint8Array(buffer)):request(files.shape,'high')).then(bytes=>{
    if(bytes.byteLength!==files.shape.bytes)throw Error('Incomplete garden geometry');
    return decodeShape(bytes);
  }).finally(()=>{state.first=undefined});
}

let overview:Promise<[GardenShape,Uint8Array]|null>|undefined;
export function primeOverview(files:OverviewFiles){
  arrival().detach?.();
  return overview??=Promise.all([sharedShape(files),request(files.finish,'auto')]).catch(()=>null);
}
