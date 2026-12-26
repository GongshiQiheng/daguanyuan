import {decodeGardenZone} from './zoneGeometry';

const worker=globalThis as unknown as {
  onmessage:(event:MessageEvent<{packet:Uint8Array;expectedSHA:string}>)=>void;
  postMessage:(data:ArrayBuffer|null,transfer:Transferable[])=>void;
};
worker.onmessage=({data})=>{
  try{
    const glb=decodeGardenZone(data.packet,data.expectedSHA);
    worker.postMessage(glb,[glb]);
  }catch{
    worker.postMessage(null,[]);
  }
};
