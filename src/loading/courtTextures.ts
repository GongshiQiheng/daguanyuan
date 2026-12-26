import {restoreMaps,type SharedMap} from './firstDelivery';
import {joinTransfer,throwIfAborted} from './abort';
import {deliveryEntries as entries,installCourtDelivery,type PublicAssetCache,versionAsset} from './assetDelivery';

export type CourtPack={path:string;bytes:number;sha256:string;members:string[];courts:string[]};
declare const __GARDEN_COURT_TEXTURES__:CourtPack[];
const filename=(hash:string)=>'textures/shared/'+hash+'.jpg';
declare const __GARDEN_SHARED_MAPS__:SharedMap[];
if(typeof __GARDEN_SHARED_MAPS__!=='undefined')restoreMaps(entries,__GARDEN_SHARED_MAPS__);
// A direct story can request its courtyard before any GLB has been parsed.
// Wait for the loader's actual decision. A door or actor often arrives well
// before the building. WebKit's <img> path must never request both formats.
let useBitmap:boolean|undefined;
const pendingMode=new Set<()=>void>();
export function setCourtImageMode(enabled:boolean){
  useBitmap=enabled;
  for(const ready of pendingMode)ready();
}
function awaitParser(signal:AbortSignal){
  return new Promise<void>(resolve=>{
    const ready=()=>{
      pendingMode.delete(ready);
      signal.removeEventListener('abort',ready);
      resolve();
    };
    if(signal.aborted||useBitmap!==undefined)return resolve();
    pendingMode.add(ready);
    signal.addEventListener('abort',ready,{once:true});
  });
}

type Transfer={
  controller:AbortController;
  result:Promise<Blob|null>;
  readers:number;
  expiry?:ReturnType<typeof setTimeout>;
};

/** The cache owns the whole verified byte stream. The normal GLTF image
 * loader still owns each original JPG, sampler, abort handle and bitmap.
 * The old per-map cache remains usable without migrating or deleting it. */
export function registerCourtTextures(packs:CourtPack[]){
  const maps=new Map<string,{pack:CourtPack;start:number;end:number}>();
  const byCourt=new Map<string,CourtPack[]>();
  const active=new Map<string,Transfer>();
  for(const pack of packs){
    let offset=0;
    for(const hash of pack.members){
      const path=filename(hash),entry=entries[path];
      if(entry?.sha256!==hash||maps.has(path))throw Error('院落贴图清单不符');
      maps.set(path,{pack,start:offset,end:offset+entry.bytes});
      offset+=entry.bytes;
    }
    if(offset!==pack.bytes)throw Error('院落贴图长度不符');
    for(const court of pack.courts){
      const batch=byCourt.get(court)??[];
      batch.push(pack);
      byCourt.set(court,batch);
    }
  }

  async function load(pack:CourtPack,cache:PublicAssetCache,signal:AbortSignal){
    try{
      // All members belong to the same exact courts. A warm installation
      // generally has all or none. Prefer its individual verified files.
      if(await cache.has(versionAsset(filename(pack.members[0]))))return null;
      throwIfAborted(signal);
      const response=await window.fetch(versionAsset(pack.path),{signal});
      if(!response.ok)return null;
      const blob=await response.blob();
      if(blob.size===pack.bytes)return blob;
      void cache.remove(versionAsset(pack.path));
    }catch{/* A missing, interrupted or stale group falls back to single files. */}
    return null;
  }

  function acquire(pack:CourtPack,cache:PublicAssetCache,signal:AbortSignal,warm=false){
    const previous=active.get(pack.path);
    const start=():Transfer=>{
      const controller=new AbortController();
      const item={controller,readers:0,result:load(pack,cache,controller.signal)};
      active.set(pack.path,item);
      return item;
    };
    const transfer=previous??start();
    const release=()=>{if(active.get(pack.path)===transfer)active.delete(pack.path)};
    clearTimeout(transfer.expiry);
    transfer.readers++;
    return joinTransfer(transfer.result,signal).finally(()=>{
      if(--transfer.readers)return;
      if(signal.aborted){release();transfer.controller.abort();return;}
      // When the GLB is still arriving, keep just the requested packs for
      // its parser, even if CacheStorage is blocked. Drop them after use.
      transfer.expiry=setTimeout(release,warm?30000:0);
    });
  }

  installCourtDelivery(packs,{
    async warm(path,cache,signal){
      const batch=byCourt.get(path);
      if(!batch)return;
      if(useBitmap===undefined)await awaitParser(signal);
      if(!useBitmap||signal.aborted)return;
      await Promise.allSettled(batch.map(pack=>acquire(pack,cache,signal,true)));
    },
    read(path,request,cache,fallback){
      const map=maps.get(path);
      if(!map||request.signal.aborted)return;
      return acquire(map.pack,cache,request.signal).then(blob=>{
        throwIfAborted(request.signal);
        if(!blob)return fallback();
        const jpg=blob.slice(map.start,map.end,'image/jpeg');
        return new Response(jpg,{headers:{'Content-Length':String(jpg.size)}});
      });
    },
  });
}

if(typeof __GARDEN_COURT_TEXTURES__!=='undefined')registerCourtTextures(__GARDEN_COURT_TEXTURES__);
