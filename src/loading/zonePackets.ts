import {joinTransfer,throwIfAborted} from './abort';
import {
  deliveryEntries,installZoneDelivery,readAsset,verifyAssetBytes,versionAsset,
  type PublicAssetCache,
} from './assetDelivery';
import type {Entry} from './firstDelivery';

type Packet=Entry&{path:string};
type ZoneIndex=Record<string,Packet>;
declare const __GARDEN_ZONES__:ZoneIndex;
const zoneModel=/^models\/(?:places\/fast\/daguanlou|places-low\/fast\/daguanlou-finish|sunwen-fast\/[\w-]+|sunwen-(?:architecture|landscape)-fast|overview-fast-accents|urban-context)\.glb$/;

async function readPacket(request:Request,packet:Packet,raw:typeof fetch,cache:PublicAssetCache){
  const disk=cache.get(request.url);
  // The optional packet gets one attempt. The original GLB retains its
  // existing retry policy and progress-sensitive network deadline.
  const response=await readAsset(request,packet,raw,cache,undefined,disk,1);
  if(!response.ok){
    void response.body?.cancel().catch(()=>{});
    throw Error('Garden zone packet '+response.status);
  }
  const bytes=await response.arrayBuffer();
  throwIfAborted(request.signal);
  // A fresh transfer was verified by readAsset before the cache write.
  // Recheck a disk hit before handing it to a worker for expansion.
  if(await disk){
    try{await verifyAssetBytes(bytes,packet)}
    catch(error){void cache.remove(request.url);throw error}
  }
  return new Uint8Array(bytes);
}

async function serveZone(original:Request,entry:Entry,packet:Packet,raw:typeof fetch,
  cache:PublicAssetCache,lookup=cache.get(original.url)){
  const cached=await joinTransfer(lookup,original.signal);
  throwIfAborted(original.signal);
  if(cached)return cached;

  const controller=new AbortController(),stop=()=>controller.abort();
  original.signal.addEventListener('abort',stop,{once:true});
  let deadline:ReturnType<typeof setTimeout>|undefined;
  try{
    const request=new Request(new Request(versionAsset(packet.path),original),{signal:controller.signal});
    // Discover the worker module alongside the transfer. Never wait for a
    // stalled dynamic import after switching courts, or hold a slot forever
    // if a worker disappears without sending a message.
    const [bytes,{decodeZoneOffThread}]=await joinTransfer(Promise.all([
      readPacket(request,packet,raw,cache).then(data=>{
        if(!controller.signal.aborted)deadline=setTimeout(stop,30000);
        return data;
      }),
      import('../scene/zoneDelivery'),
    ]),controller.signal);
    throwIfAborted(controller.signal);
    const glb=await decodeZoneOffThread(bytes,entry.sha256,controller.signal);
    throwIfAborted(controller.signal);
    // This is an equivalent, expanded GLB. Only the checked packet belongs
    // on disk: the original URL is reserved for its own exact Draco bytes.
    return new Response(glb,{headers:{'Content-Type':'model/gltf-binary','Content-Length':String(glb.byteLength)}});
  }catch{
    stop();
    throwIfAborted(original.signal);
  }finally{
    clearTimeout(deadline);
    original.signal.removeEventListener('abort',stop);
  }
  return readAsset(original,entry,raw,cache,undefined,lookup);
}

export function registerZonePackets(index:ZoneIndex){
  const packets=new Map<string,Packet>();
  for(const [model,packet] of Object.entries(index)){
    if(!zoneModel.test(model)||!deliveryEntries[model]||!/^assets\/garden-zone-[\w-]+\.bin$/.test(packet.path))continue;
    deliveryEntries[packet.path]=packet;
    packets.set(model,packet);
  }
  installZoneDelivery((path,request,raw,cache,lookup)=>{
    const packet=packets.get(path);
    if(!packet||typeof Worker==='undefined'||!globalThis.crypto?.subtle||
       request.integrity||request.headers.has('range'))return;
    return serveZone(request,deliveryEntries[path],packet,raw,cache,lookup);
  });
}

if(typeof __GARDEN_ZONES__!=='undefined')registerZonePackets(__GARDEN_ZONES__);
