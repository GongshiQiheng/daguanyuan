import {abortReason,joinTransfer,throwIfAborted} from './abort';
import {canonBundle} from '../providers/canonBundle';
import full from '../../config/runtime-delivery.json';
import {deferredIndex,deliveryScope,fullIndexPath,type Delivery,type Entry,type AssetIndex} from './firstDelivery';

// Use a literal flag so the bundler can remove the full development index.
declare const __GARDEN_SPLIT__:boolean;
declare const __GARDEN_OPENING_INDEX__:Delivery;
const delivery=typeof __GARDEN_SPLIT__!=='undefined'&&__GARDEN_SPLIT__?__GARDEN_OPENING_INDEX__:full;
export const assetRevision=delivery.revision;
export const deliveryEntries:AssetIndex={...delivery.entries};
const entries=deliveryEntries;
if(canonBundle)entries[canonBundle.path]=canonBundle;
/** Only route to a packed court when this delivery revision contains it. */
export function detailModel(path:string) {
 const packed=path.replace(/^(models\/places(?:-low)?\/)(xiaoxiangguan|daguanlou)\.glb$/, '$1fast/$2.glb');
 return entries[packed]?packed:path;
}
/** The second GLB is disjoint. It is never another copy of the building. */
export function finishModel(core:string){
 const path=core.replace(/^(models\/places(?:-low)?\/fast\/(?:xiaoxiangguan|daguanlou))\.glb$/, '$1-finish.glb');
 return path!==core&&entries[path]?path:null;
}
const priorities=new Set<string>();
const courtyardJobs=new Map<string,AbortController>();
const warmingCourts=new Map<string,AbortController>();
const leavingCourts=new Map<string,ReturnType<typeof setTimeout>>();
let clearInterruptedModel:(path:string)=>void=()=>{};
/** The lazy scene registers the GLTF cache invalidator without importing Three in the boot bundle. */
export function onModelInterrupted(clear:(path:string)=>void){clearInterruptedModel=clear;}
export function prioritizeAsset(...paths:string[]){
 const old=[...priorities];
 priorities.clear();
 for(const url of paths){
  const path=url.split('?')[0].replace(/^\.\//,'');
  priorities.add(path);
  clearTimeout(leavingCourts.get(path));
  leavingCourts.delete(path);
 }
 for(const path of old){
  if(priorities.has(path))continue;
  const controller=courtyardJobs.get(path),warm=warmingCourts.get(path);
  if(!controller&&!warm)continue;
  // Three keeps callbacks by URL until its fetch rejection is processed.
  // A→B→A in one React turn must rejoin A, not inherit that rejection.
  // Park unstarted jobs immediately and cancel only the generation we left.
  leavingCourts.set(path,setTimeout(()=>{
   leavingCourts.delete(path);
   if(warm&&warmingCourts.get(path)===warm){
    // An actual material parser may still be reading this same pack.
    warm.abort();
    warmingCourts.delete(path);
   }
   if(controller&&courtyardJobs.get(path)===controller){
    courtyardJobs.delete(path);
    controller.abort(new DOMException('已切换院落','AbortError'));
    clearInterruptedModel(path);
   }
   deliveryQueue?.refreshCourts();
  },0));
 }
 deliveryQueue?.refreshCourts();
}
export function versionAsset(url:string){
 if(typeof location==='undefined')return url;
 const base=new URL(import.meta.env.BASE_URL,location.href),u=new URL(url,base);
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return url;
 const path=u.pathname.slice(base.pathname.length);
 if(Object.hasOwn(entries,path))u.searchParams.set('v',entries[path].sha256.slice(0,20));
 return u.href;
}
type Job={path:string;run:()=>Promise<Response>;resolve:(r:Response)=>void;reject:(e:unknown)=>void;signal?:AbortSignal;order:number;shared:boolean;leaving?:boolean;preview?:boolean};
const stageModel=/^(?:models\/(?:characters-stream|playhouses(?:\/court)?)\/[\w-]+\.glb|assets\/actor-head-[a-z]+-[a-f0-9]{20}\.bin)$/;
const finishLayer=/^models\/places(?:-low)?\/fast\/[\w-]+-finish\.glb$/;
const courtDetail=(path:string)=>path.startsWith('models/sunwen-fast/')||finishLayer.test(path);
// Supplemental models mount together the moment the first shell is ready.
// Keep a slot for the next click, even if the visitor is still on a slow link.
const scenery=/^(?:assets\/garden-beds-[\w-]+\.json|textures\/forest_grove\.hdr|models\/(?:overview-fast-accents|urban-context|sunwen-(?:landscape|architecture)-fast|vegetation\/[\w-]+)\.glb)$/;
const bootstrap=/^(?:models\/overview(?:-shell)?-fast\.glb|draco\/|data\/|scene-manifest\.json$)/;
type GardenDemand={covered?:boolean;walking?:string;performing?:boolean;conserve?:boolean};
const trailLayers=new Set(['models/overview-fast-accents.glb','models/sunwen-architecture-fast.glb','models/sunwen-landscape-fast.glb']);
/** Prioritize the current view, with bounded network/body downloads. API calls are excluded. */
export class DownloadQueue{
 private jobs:Job[]=[];private active=0;private order=0;
 private running=new Set<Job>();
 private stageUsers=new Map<string,number>();
 private prefetchUsers=new Map<string,number>();
 private demand:GardenDemand={};
 private opening?:Set<string>;
 constructor(private limit=3){}
 prepareOpening(paths:string[]){
  if(this.limit===2&&paths.length===3)this.opening=new Set(paths);
 }
 snapshot(){return {active:this.active,running:[...this.running].map(j=>j.path),pending:this.jobs.map(j=>j.path)};}
 setGardenDemand(next:GardenDemand){
  this.demand=next;
  this.pump();
 }
 refreshCourts(){this.pump();}
 reserveModel(path:string,prefetch=false){
  if(!stageModel.test(path))return;
  this.stageUsers.set(path,(this.stageUsers.get(path)??0)+1);
  if(prefetch)this.prefetchUsers.set(path,(this.prefetchUsers.get(path)??0)+1);
  // FileLoader shares the existing promise. A real cut joining a queued
  // preview will not call enqueue again to take the reserved slot.
  else if(this.jobs.some(j=>j.path===path))this.pump();
  let released=false;
  return ()=>{
   if(released)return;
   released=true;
   if(prefetch){
    const next=this.prefetchUsers.get(path)!-1;
    if(next)this.prefetchUsers.set(path,next);
    else this.prefetchUsers.delete(path);
   }
   const users=this.stageUsers.get(path)!-1;
   if(users){this.stageUsers.set(path,users);return}
   this.stageUsers.delete(path);
   const job=this.jobs.find(j=>j.shared&&j.path===path);
   if(!job||job.leaving)return;
   job.leaving=true;
   // Let React reacquire a coalesced FileLoader URL and Drei clear its
   // abandoned Suspense key first. Never cancel a running or replacement job.
   setTimeout(()=>{
    const i=this.jobs.indexOf(job);
    if(i<0)return;
    if(this.stageUsers.has(path)){job.leaving=false;this.pump();return}
    this.jobs.splice(i,1);
    job.reject(new DOMException('已切换演出','AbortError'));
   },0);
  };
 }
 enqueue(path:string,run:()=>Promise<Response>,signal?:AbortSignal,shared=false,cached?:Promise<Response|null>){
  return new Promise<Response>((resolve,reject)=>{
   if(signal?.aborted){reject(abortReason(signal));return;}
   // FileLoader coalesces callbacks by URL until the first promise settles.
   // Drop a cancelled callback now, even if all network slots are busy.
   const cancel=()=>{
    const i=this.jobs.indexOf(job);
    if(i>=0)this.jobs.splice(i,1);
    reject(abortReason(signal!));
   };
   const cleanup=()=>signal?.removeEventListener('abort',cancel);
   const job:Job={path,run,order:++this.order,signal,shared,
    resolve:response=>{cleanup();resolve(response);},
    reject:error=>{cleanup();reject(error);},
   };
   signal?.addEventListener('abort',cancel,{once:true});
   this.jobs.push(job);
   // React may request the bamboo or roof before mounting the cast in
   // the same commit. Give its foreground requests the first choice.
   if(courtDetail(path)&&!this.trail(path))queueMicrotask(()=>this.pump());
   else this.pump();
   // Serve a verified disk hit even when every network slot is busy. If this
   // job has since started, run() owns the same lookup and response stream.
   if(cached&&this.jobs.includes(job))void cached.then(hit=>{
    if(!hit||job.leaving||(shared&&leavingCourts.has(path))||this.deferLookup(path))return;
    const i=this.jobs.indexOf(job);
    if(i<0)return;
    this.jobs.splice(i,1);
    job.resolve(hit);
   });
  });
 }
 private preview(path:string){
  return this.prefetchUsers.has(path)&&this.prefetchUsers.get(path)===this.stageUsers.get(path);
 }
 // The walking camera requires both the near sector and its continuous
 // surrounding surfaces. Only the entrance route crosses the street.
 private trail(path:string){
  const {walking}=this.demand;
  return !!walking&&(trailLayers.has(path)||path==='models/sunwen-fast/'+walking+'.glb'||
    (finishLayer.test(path)&&path.endsWith('/'+walking+'-finish.glb'))||
    (walking==='daguanyuan_gate'&&path==='models/urban-context.glb'));
 }
 private paused(path:string){
  return !!this.demand.covered&&(scenery.test(path)||courtDetail(path));
 }
 background(path:string){
  return this.preview(path)||this.paused(path)||((scenery.test(path)||courtDetail(path))&&!this.trail(path));
 }
 deferLookup(path:string){
  // Returning to a courtyard can reuse its verified finish or sector
  // immediately even when an unrelated network transfer is slow.
  return this.background(path)&&(!courtDetail(path)||!!this.demand.covered||!!this.demand.performing);
 }
 private rank(path:string){
  if(bootstrap.test(path))return 0;
  if(this.preview(path))return 7;
  if(this.stageUsers.has(path)||priorities.has(path)&&!courtDetail(path))return 1;
  if(path.startsWith('textures/characters-shared/')||path.startsWith('models/characters-stream/')&&path.endsWith('-low.glb'))return 2;
  if(finishLayer.test(path))return this.trail(path)?1:4;
  if(this.trail(path))return 3;
  if(scenery.test(path))return path==='models/overview-fast-accents.glb'?5:6;
  if(path.startsWith('textures/')||path.startsWith('assets/court-'))return 3;
  return 4;
 }
 // On a slow connection the garden cannot appear until both halves of
 // Draco and the overview arrive. Allow exactly this trio, not a third
 // arbitrary transfer. A direct performance or save-data never opts in.
 private missingPart(){
  if(!this.opening||this.active!==2)return;
  const pending=new Set(this.opening);
  for(const job of this.running)if(!pending.delete(job.path))return;
  if(pending.size===1)return pending.values().next().value;
 }
 private pump(){
  if(!this.jobs.length||(this.active>=this.limit&&!this.opening))return;
  this.jobs.sort((a,b)=>this.rank(a.path)-this.rank(b.path)||b.order-a.order);
  while(this.jobs.length){
   const extra=this.active>=this.limit?this.missingPart():undefined;
   if(this.active>=this.limit&&!extra)return;
   // A slot may open before the abandonment timer runs. Skip the stale
   // download without holding up other pending work.
   // Never interrupt a loader already consuming a response. Pause only
   // queued garden extras, independently of scripts, images or actors that
   // a foreground scene may need. The idle deadline starts in run().
   const room=this.limit===1||this.active<this.limit-1;
   // A speculative transfer still occupies bandwidth after a cut changes.
   // Remember how it started, even after its last reservation is gone.
   const running=[...this.running],pendingPreview=running.some(j=>j.preview);
   const castLoading=running.some(j=>!j.preview&&(stageModel.test(j.path)||j.path.startsWith('textures/characters-shared/')));
   const busy=castLoading||(this.demand.conserve||this.demand.performing)&&(pendingPreview||running.some(j=>this.background(j.path)));
   const i=this.jobs.findIndex(({path,leaving,shared})=>{
    if((extra&&path!==extra)||(leaving&&!this.stageUsers.has(path))||(shared&&leavingCourts.has(path))||this.paused(path))return false;
    if(!this.background(path))return true;
    if(!room||busy)return false;
    return !pendingPreview||!this.preview(path);
   });
   if(i<0)return;
   const [job]=this.jobs.splice(i,1);
   if(job.signal?.aborted){job.reject(abortReason(job.signal));continue;}
   if(extra)this.opening=undefined;
   job.preview=this.preview(job.path);
   this.active++;this.running.add(job);
   void this.run(job);
  }
 }
 private async run(job:Job){
  try{job.resolve(await job.run());}
  catch(error){job.reject(error);}
  finally{this.active--;this.running.delete(job);this.pump();}
 }
}
const prefix='daguanyuan.assets.';
// CacheStorage has no cancellation signal. In some private tabs the getter
// succeeds but the first open or read never settles. Do not let that strand
// the initial GLB choice, a network slot or an explicit retry.
function diskLookup<T>(read:()=>Promise<T>,miss:T){
 return new Promise<T>(resolve=>{
  const timer=setTimeout(()=>resolve(miss),250);
  const finish=(value:T)=>{clearTimeout(timer);resolve(value)};
  void read().then(finish,()=>finish(miss));
 });
}
function publicCacheStorage(){
 // In restricted contexts the getter itself may throw before CacheStorage.open.
 try{return globalThis.caches;}catch{return undefined;}
}
/** A bounded cache of reviewed public resources. Never stores prompts, keys, API responses or saves. */
export class PublicAssetCache{
 private cache:Promise<Cache|null>|null=null;
 private indexed=false;
 private metadata=new Map<string,{bytes:number;used:number}>();private writes=Promise.resolve();
 private pending=new Map<string,{write:Promise<void>;replay?:()=>Response}>();
 private queuedBytes=0;
 constructor(private budget=80*1048576,private storage:CacheStorage|undefined=publicCacheStorage()){}
 private open(){return this.cache??= diskLookup(async()=>{
  if(!this.storage)return null;
  try{
   const name=prefix+'v1',cache=await this.storage.open(name);
   // Only this application's obsolete public-asset caches are removed.
   const storage=this.storage;
   void storage.keys().then(async names=>{
    for(const old of names)if(old.startsWith(prefix)&&old!==name)await storage.delete(old);
   }).catch(()=>{});
   return cache;
  }catch{return null;}
 },null);}
 // Do not enumerate a full disk cache on the hot path. On the first write,
 // use the reviewed index or the byte count on our local cache key. Older
 // stores may only have the size in the response. Bound those disk reads
 // and keep key order as the tiebreaker when evicting untouched items.
 private async indexForWrite(cache:Cache){
  if(this.indexed)return;
  const keys=await cache.keys();
  for(let start=0;start<keys.length;start+=4){
   const batch=keys.slice(start,start+4).filter(key=>!this.metadata.has(key.url));
   const sizes=await Promise.all(batch.map(async key=>{
    const url=new URL(key.url),entry=entries[url.pathname.slice(1)];
    if(entry&&url.searchParams.get('v')===entry.sha256.slice(0,20))return entry.bytes;
    const saved=Number(key.headers.get('x-garden-bytes'));
    if(Number.isSafeInteger(saved)&&saved>0)return saved;
    return Number((await cache.match(key))?.headers.get('x-garden-bytes')??0);
   }));
   batch.forEach((key,i)=>{
    if(!this.metadata.has(key.url))this.metadata.set(key.url,{bytes:sizes[i],used:0});
   });
  }
  this.indexed=true;
 }
 has(url:string){
  if(this.pending.get(url)?.replay)return Promise.resolve(true);
  return diskLookup(async()=>{
   const cache=await this.open();
   // Match only this exact content revision, without opening the model body.
   return !!cache&&(await cache.keys(url)).some(key=>key.url===url);
  },false);
 }
 get(url:string){
  const writing=this.pending.get(url);
  if(writing?.replay)return Promise.resolve(writing.replay());
  return diskLookup(async()=>{
   if(writing)await writing.write;
   const cache=await this.open();
   const hit=await cache?.match(url);
   if(hit){
    const bytes=Number(hit.headers.get('x-garden-bytes')??0);
    const source=new URL(url),expected=entries[source.pathname.slice(1)];
    if(!hit.ok||expected&&source.searchParams.get('v')===expected.sha256.slice(0,20)&&
       hit.headers.has('x-garden-bytes')&&bytes!==expected.bytes){
      await this.remove(url);
      return null;
    }
    this.metadata.set(url,{bytes,used:Date.now()});
    return hit;
   }
   return null;
  },null);
 }
 async put(url:string,response:Response,bytes:number,verified?:Blob){
  // A congested or suspended disk must not strand a stream for every GLB.
  // A second consumer can join this write instead of downloading it again.
  if(!this.storage||bytes>this.budget||this.queuedBytes+bytes>8*1048576||this.pending.has(url))return;
  this.queuedBytes+=bytes;
  this.writes=this.writes.then(async()=>{
   try{
    const cache=await this.open();
    if(!cache)return;
    await this.indexForWrite(cache);
    this.metadata.delete(url);let total=[...this.metadata.values()].reduce((n,m)=>n+m.bytes,0);
    // Do not sort the entire cache on each texture write unless eviction
    // is actually necessary.
    if(total+bytes>this.budget)for(const [old,meta] of [...this.metadata].sort((a,b)=>a[1].used-b[1].used)){
     if(total+bytes<=this.budget)break;
     await cache.delete(old);this.metadata.delete(old);total-=meta.bytes;
    }
    const headers=new Headers(response.headers);headers.set('x-garden-bytes',String(bytes));
    // In split builds a returning visitor can write before actor or court
    // modules register. This key never leaves CacheStorage. URL hits from
    // previous releases remain valid, including the headerless ones.
    const key=entries[fullIndexPath]?new Request(url,{headers:{'x-garden-bytes':String(bytes)}}):url;
    await cache.put(key,new Response(response.body,{status:response.status,headers}));this.metadata.set(url,{bytes,used:Date.now()});
   }catch{/* Quota/storage failures must never prevent rendering. */}
   finally{this.pending.delete(url);this.queuedBytes-=bytes;}
  });
  // Until the disk takes ownership, serve readers from the same verified,
  // bounded bytes. Even a suspended CacheStorage.put can't force a re-fetch.
  const replay=verified?.size===bytes&&response.ok
    ?()=>new Response(verified,{headers:response.headers}):undefined;
  this.pending.set(url,{write:this.writes,replay});
  await this.writes;
 }
 async remove(url:string){try{await (await this.open())?.delete(url);this.metadata.delete(url);}catch{/* Best effort. */}}
}
/** The reviewed size is for decoded bytes, unlike the compressed Content-Length.
 * Keep one bounded buffer and allow a slow connection to finish while it makes progress. */
async function readBody(response:Response,bytes:number,signal:AbortSignal,progress:()=>void){
 throwIfAborted(signal);
 progress();
 if(!response.body?.getReader)return response.arrayBuffer();
 const buffer=new Uint8Array(bytes);
 const reader=response.body.getReader();
 const cancel=()=>{void reader.cancel(abortReason(signal)).catch(()=>{});};
 signal.addEventListener('abort',cancel,{once:true});
 try{
  let offset=0;
  while(true){
   const {done,value}=await reader.read();
   throwIfAborted(signal);
   if(done)break;
   if(!value.byteLength)continue;
   if(value.byteLength>bytes-offset){
    void reader.cancel().catch(()=>{});
    throw Error('Asset version/length mismatch');
   }
   buffer.set(value,offset);
   offset+=value.byteLength;
   progress();
  }
  if(offset!==bytes)throw Error('Asset version/length mismatch');
  return buffer.buffer;
 }finally{
  signal.removeEventListener('abort',cancel);
  reader.releaseLock();
 }
}
/** Reject stale CDN bodies or HTML fallbacks before they reach a decoder. */
export async function verifyAssetBytes(body:ArrayBuffer,entry:Entry){
 if(body.byteLength!==entry.bytes)throw Error('Asset version/length mismatch');
 if(globalThis.crypto?.subtle){
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',body));
  const hash=[...digest].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw Error('Asset integrity mismatch');
 }
}
export async function readAsset(request:Request,entry:Entry,fetcher:typeof fetch,cache:PublicAssetCache,timeoutMs=90000,lookup?:Promise<Response|null>,attempts=3):Promise<Response>{
 const mark=(phase:string)=>{if(import.meta.env.MODE==='test'&&typeof window!=='undefined'){const w=window as any;w.__gardenFetchPhases??={};w.__gardenFetchPhases[new URL(request.url).pathname]={phase,at:performance.now()};}};
 mark('cache');
 throwIfAborted(request.signal);
 const cached=await (lookup??cache.get(request.url));
 throwIfAborted(request.signal);
 if(cached){mark('cached');return cached;}
 for(let attempt=0;attempt<attempts;attempt++){
  throwIfAborted(request.signal);const controller=new AbortController(),abort=()=>controller.abort(abortReason(request.signal));
  request.signal.addEventListener('abort',abort,{once:true});
  const timeout=()=>controller.abort(new DOMException('资源下载超时','TimeoutError'));
  let deadline=setTimeout(timeout,timeoutMs);
  const progress=()=>{clearTimeout(deadline);deadline=setTimeout(timeout,timeoutMs);};
  try{
   mark('headers');const response=await fetcher(new Request(request,{signal:controller.signal}));
   if(!response.ok){
    if(![408,429,500,502,503,504].includes(response.status))return response;
    void response.body?.cancel().catch(()=>{});
    throw Error('Temporary asset response '+response.status);
   }
   mark('body');const body=await readBody(response,entry.bytes,controller.signal,progress);
   clearTimeout(deadline);throwIfAborted(controller.signal);mark('hash');
   await verifyAssetBytes(body,entry);
   throwIfAborted(controller.signal);
   const headers=new Headers(response.headers);headers.delete('Content-Encoding');headers.set('Content-Length',String(body.byteLength));
   // Both streams reference the same immutable bytes. Cloning a streamed
   // Response tees and buffers the slower branch while the disk catches up.
   const blob=new Blob([body]);
   const result=new Response(blob,{status:200,headers});
   void cache.put(request.url,new Response(blob,{headers}),body.byteLength,blob);
   mark('done');
   return result;
  }catch(error){if(import.meta.env.MODE==='test')console.warn('Asset retry',new URL(request.url).pathname,attempt,String(error));throwIfAborted(request.signal);if(attempt+1===attempts)throw error;}
  finally{clearTimeout(deadline);request.signal.removeEventListener('abort',abort);}
  await new Promise<void>((resolve,reject)=>{
   const cancel=()=>{clearTimeout(timer);reject(abortReason(request.signal));};
   const timer=setTimeout(()=>{
    request.signal.removeEventListener('abort',cancel);
    resolve();
   },500*(attempt+1));
   request.signal.addEventListener('abort',cancel,{once:true});
  });
 }
 throw Error('资源未载入');
}
let deliveryQueue:DownloadQueue|undefined;
let deliveryCache:PublicAssetCache|undefined;
/** Published by the mounted garden only. The book and theatre can also
 * start independently, without importing the renderer to configure a queue. */
export function setGardenDemand(next:GardenDemand){deliveryQueue?.setGardenDemand(next);}
type CourtDelivery={
 read:(path:string,request:Request,cache:PublicAssetCache,fallback:()=>Promise<Response>)=>Promise<Response>|undefined;
 warm:(path:string,cache:PublicAssetCache,signal:AbortSignal)=>Promise<void>|void;
};
let courtDelivery:CourtDelivery|undefined;
type ZoneDelivery=(path:string,request:Request,raw:typeof fetch,cache:PublicAssetCache,lookup?:Promise<Response|null>)=>Promise<Response>|undefined;
let zoneDelivery:ZoneDelivery|undefined;
/** Only the lazy garden imports the zone index and decoder entry point. */
export function installZoneDelivery(read:ZoneDelivery){zoneDelivery=read;}
/** The lazy garden chunk supplies only the checked public texture groups. */
export function installCourtDelivery(packs:Array<Entry&{path:string}>,handler:CourtDelivery){
 for(const pack of packs)entries[pack.path]=pack;
 courtDelivery=handler;
}
async function warmCourt(path:string,cache:PublicAssetCache,signal:AbortSignal){
 if(!courtDelivery||signal.aborted||!priorities.has(path)||warmingCourts.has(path))return;
 const owner=new AbortController(),cancel=()=>owner.abort();
 warmingCourts.set(path,owner);
 signal.addEventListener('abort',cancel,{once:true});
 try{await courtDelivery.warm(path,cache,owner.signal);}
 catch{/* A later material request can still load its individual image. */}
 finally{
  signal.removeEventListener('abort',cancel);
  if(warmingCourts.get(path)===owner)warmingCourts.delete(path);
 }
}
type Opening={response:Promise<Response>;timer?:ReturnType<typeof setTimeout>};
const opening=new Map<string,Opening>();
export function savesData(){
 const profile=globalThis.navigator as Navigator&{connection?:{saveData?:boolean}};
 return !!profile?.connection?.saveData;
}
/** Start only the assets that the garden renderer will immediately request.
 * A direct book/shot link never invokes this. One response survives until the
 * real loader arrives, including in browsers without a persistent cache. */
export function primeGarden(model:string){
 if(!deliveryQueue||typeof window==='undefined'||typeof navigator==='undefined')return;
 if(savesData())return;
 const decoder=typeof WebAssembly==='object'?['draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js']:['draco/draco_decoder.js'];
 const paths=[model,...decoder];
 deliveryQueue.prepareOpening(paths);
 for(const path of paths){
  if(!entries[path]||!bootstrap.test(path))continue;
  const url=versionAsset(path);
  if(opening.has(url))continue;
  const entry:Opening={response:window.fetch(url)};
  opening.set(url,entry);
  const drop=()=>{if(opening.get(url)===entry)opening.delete(url)};
  void entry.response.then(response=>{
   if(!response.ok){drop();return;}
   if(opening.get(url)===entry)entry.timer=setTimeout(drop,30000);
  },drop);
 }
}
/** The queue already owns retries and the network idle timer for these GETs. */
export function isManagedAsset(url:string){
 if(!deliveryQueue||typeof location==='undefined')return false;
 const base=new URL(import.meta.env.BASE_URL,location.href),u=new URL(url,location.href);
 return u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&Object.hasOwn(entries,u.pathname.slice(base.pathname.length));
}
export async function cachedAssetAvailable(path:string){
 try{
  if(!deliveryCache||!isManagedAsset(path))return false;
  return await deliveryCache.has(versionAsset(path));
 }catch{return false;}
}
export function reserveStageModel(url:string,prefetch=false){
 if(!deliveryQueue||typeof location==='undefined')return;
 const base=new URL(import.meta.env.BASE_URL,location.href),model=new URL(url,location.href);
 if(model.origin===base.origin&&model.pathname.startsWith(base.pathname))
  return deliveryQueue.reserveModel(model.pathname.slice(base.pathname.length),prefetch);
}
export function installAssetDelivery(){
 if(deliveryQueue||typeof window==='undefined')return;
 const raw=window.fetch.bind(window),base=new URL(import.meta.env.BASE_URL,location.href),cache=new PublicAssetCache();
 const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 const queue=new DownloadQueue(connection?.saveData||/2g|3g/.test(connection?.effectiveType??'')?2:3);
 deliveryQueue=queue;
 deliveryCache=cache;
 const enqueue=(path:string,request:Request,shared=false)=>{
  // HTML already started this exact, versioned GET. Consume its preload
  // before any pending model or decoder, even without Cache Storage. Keep
  // the same body, SHA-256, retry and cancellation checks as other assets.
  if(canonBundle&&path===canonBundle.path)return readAsset(request,canonBundle,raw,cache);
  // Limit background cache reads too. A burst of cache hits can otherwise
  // dispatch every queued GLB to a parser in the same animation frame.
  const lookup=queue.deferLookup(path)?undefined:cache.get(request.url);
  return queue.enqueue(path,()=>{
   // Packs are optional. On failure, immediately fall back to the original
   // JPGs with the usual idle deadline and retry policy.
   const pack=path.startsWith('assets/court-');
   const job=queue.background(path)?new Request(request,{priority:'low'}):request;
   // Keep the original model URL as the sole queue job, cancellation key
   // and FileLoader owner. Neither packet nor fallback enqueues a second job.
   if(zoneDelivery&&path.startsWith('models/')){
    const zone=zoneDelivery(path,job,raw,cache,lookup);
    if(zone)return zone;
   }
   const result=readAsset(job,entries[path],raw,cache,pack?8000:undefined,lookup,pack?1:3);
   if(lookup&&priorities.has(path)&&!connection?.saveData&&path.startsWith('models/places')){
    void lookup.then(hit=>{if(!hit)return warmCourt(path,cache,request.signal)});
   }
   return result;
  },request.signal,shared,lookup);
 };
 const inFlight=new Map<string,{result:Promise<Response>;readers:number}>();
 if(import.meta.env.MODE==='test')(window as any).__gardenDownloads=()=>queue.snapshot();
 const managed=(path:string,request:Request,init?:RequestInit)=>{
  if(request.signal.aborted)return Promise.reject(abortReason(request.signal));
  const versioned=new Request(versionAsset(request.url),request);
  const preview=opening.get(versioned.url);
  if(preview){
   opening.delete(versioned.url);clearTimeout(preview.timer);
   return joinTransfer(preview.response,request.signal);
  }
  if(courtDelivery&&path.startsWith('textures/shared/')&&versioned.url===versionAsset(path)){
   const image=courtDelivery.read(path,versioned,cache,()=>enqueue(path,versioned));
   if(image)return image;
  }
  // Several GLTF parsers ask for the same shared image at once. Return an
  // independent response stream to each, while downloading it only once.
  const share=!init?.signal&&!path.startsWith('data/')&&path!=='scene-manifest.json';
  if(share){
   let work=inFlight.get(versioned.url);
   if(!work){
    const cancellable=/^models\/(places(?:-low)?|sunwen-fast)\//.test(path);
    const controller=cancellable?new AbortController():null;
    const abort=()=>controller?.abort(abortReason(request.signal));
    if(controller){
     courtyardJobs.set(path,controller);
     if(request.signal.aborted)abort();
     else request.signal.addEventListener('abort',abort,{once:true});
     controller.signal.addEventListener('abort',()=>inFlight.delete(versioned.url),{once:true});
    }
    const job=controller?new Request(versioned,{signal:controller.signal}):versioned;
    work={result:enqueue(path,job,true),readers:0};
    inFlight.set(versioned.url,work);
    void work.result.finally(()=>{
     if(inFlight.get(versioned.url)===work)inFlight.delete(versioned.url);
     if(controller&&courtyardJobs.get(path)===controller)courtyardJobs.delete(path);
     request.signal.removeEventListener('abort',abort);
    }).catch(()=>{});
   }
   work.readers++;
   return work.result.then(response=>--work.readers?response.clone():response);
  }
  return enqueue(path,versioned);
 };
 // This GET has its own pinned SHA-256 and goes through the same cache, idle
 // timeout and retry path as the models. A cancelled reader detaches alone.
 const resolveDeferred=deferredIndex(assetRevision,entries,()=>window.fetch(versionAsset(fullIndexPath)));
 window.fetch=(input,init)=>{
  const request=new Request(typeof input==='string'?new URL(input,location.href):input,init),url=new URL(request.url);
  const path=url.pathname.startsWith(base.pathname)?url.pathname.slice(base.pathname.length):'';
  if(request.method!=='GET'||url.origin!==base.origin||request.headers.has('authorization'))return raw(request);
  if(Object.hasOwn(entries,path))return managed(path,request,init);
  if(!entries[fullIndexPath]||deliveryScope(path)==='entry')return raw(request);
  if(request.signal.aborted)return Promise.reject(abortReason(request.signal));
  return joinTransfer(resolveDeferred(path),request.signal).then(found=>found?managed(path,request,init):raw(request));
 };
}
