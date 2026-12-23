import {abortReason,throwIfAborted} from './abort';
import {canonBundle} from '../providers/canonBundle';
import delivery from '../../config/runtime-delivery.json';

type Entry = {bytes:number;sha256:string};
export const assetRevision=delivery.revision;
const entries:Record<string,Entry>=canonBundle?{...delivery.entries,[canonBundle.path]:canonBundle}:delivery.entries;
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
let clearInterruptedModel:(path:string)=>void=()=>{};
/** The lazy scene registers the GLTF cache invalidator without importing Three in the boot bundle. */
export function onModelInterrupted(clear:(path:string)=>void){clearInterruptedModel=clear;}
export function prioritizeAsset(...paths:string[]){
 const old=[...priorities];
 priorities.clear();
 for(const path of paths)priorities.add(path.split('?')[0].replace(/^\.\//,''));
 for(const path of old){
  const controller=courtyardJobs.get(path);
  if(!controller||priorities.has(path))continue;
  courtyardJobs.delete(path);
  controller.abort(new DOMException('已切换院落','AbortError'));
  clearInterruptedModel(path);
 }
}
export function versionAsset(url:string){
 if(typeof location==='undefined')return url;
 const base=new URL(import.meta.env.BASE_URL,location.href),u=new URL(url,base);
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return url;
 const entry=entries[u.pathname.slice(base.pathname.length)];
 if(entry)u.searchParams.set('v',entry.sha256.slice(0,20));
 return u.href;
}
type Job={path:string;run:()=>Promise<Response>;resolve:(r:Response)=>void;reject:(e:unknown)=>void;signal?:AbortSignal;order:number;shared:boolean;leaving?:boolean};
const stageModel=/^models\/(?:characters-stream|playhouses)\/[\w-]+\.glb$/;
/** Prioritize the current view, with bounded network/body downloads. API calls are excluded. */
export class DownloadQueue{
 private jobs:Job[]=[];private active=0;private order=0;
 private running=new Set<Job>();
 private stageUsers=new Map<string,number>();
 constructor(private limit=3){}
 snapshot(){return {active:this.active,running:[...this.running].map(j=>j.path),pending:this.jobs.map(j=>j.path)};}
 reserveModel(path:string){
  if(!stageModel.test(path))return;
  this.stageUsers.set(path,(this.stageUsers.get(path)??0)+1);
  return ()=>{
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
   this.jobs.push(job);this.pump();
   // Serve a verified disk hit even when every network slot is busy. If this
   // job has since started, run() owns the same lookup and response stream.
   if(cached&&this.jobs.includes(job))void cached.then(hit=>{
    if(!hit||job.leaving)return;
    const i=this.jobs.indexOf(job);
    if(i<0)return;
    this.jobs.splice(i,1);
    job.resolve(hit);
   });
  });
 }
 private rank(path:string){return path.includes('-fast.glb')?0:priorities.has(path)||this.stageUsers.has(path)?1:path.startsWith('data/')||path==='scene-manifest.json'||path.startsWith('draco/')||path.startsWith('textures/characters-shared/')||path.startsWith('models/characters-stream/')&&path.endsWith('-low.glb')?2:path.startsWith('textures/')?3:4;}
 private pump(){
  this.jobs.sort((a,b)=>this.rank(a.path)-this.rank(b.path)||b.order-a.order);
  while(this.active<this.limit&&this.jobs.length){
   // A slot may open before the abandonment timer runs. Skip the stale
   // download without holding up other pending work.
   const i=this.jobs.findIndex(job=>!job.leaving||this.stageUsers.has(job.path));
   if(i<0)return;
   const [job]=this.jobs.splice(i,1);
   if(job.signal?.aborted){job.reject(abortReason(job.signal));continue;}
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
function publicCacheStorage(){
 // In restricted contexts the getter itself may throw before CacheStorage.open.
 try{return globalThis.caches;}catch{return undefined;}
}
/** A bounded cache of reviewed public resources. Never stores prompts, keys, API responses or saves. */
export class PublicAssetCache{
 private cache:Promise<Cache|null>|null=null;
 private indexed=false;
 private metadata=new Map<string,{bytes:number;used:number}>();private writes=Promise.resolve();
 constructor(private budget=80*1048576,private storage:CacheStorage|undefined=publicCacheStorage()){}
 private open(){return this.cache??= (async()=>{
  if(!this.storage)return null;
  try{
   const name=prefix+'v1',cache=await this.storage.open(name);
   // Only this application's obsolete public-asset caches are removed.
   for(const old of await this.storage.keys())if(old.startsWith(prefix)&&old!==name)await this.storage.delete(old);
   return cache;
  }catch{return null;}
 })();}
 // Do not enumerate a full disk cache on the hot path. On the first write,
 // the reviewed version index gives exact decoded sizes for current entries.
 // Older versions and custom stores fall back to saved response headers.
 private async indexForWrite(cache:Cache){
  if(this.indexed)return;
  for(const key of await cache.keys()){
   if(this.metadata.has(key.url))continue;
   const url=new URL(key.url);
   const entry=entries[url.pathname.slice(1)];
   const bytes=entry&&url.searchParams.get('v')===entry.sha256.slice(0,20)
    ?entry.bytes:Number((await cache.match(key))?.headers.get('x-garden-bytes')??0);
   if(!this.metadata.has(key.url))this.metadata.set(key.url,{bytes,used:0});
  }
  this.indexed=true;
 }
 async has(url:string){
  try{
   const cache=await this.open();
   // Match only this exact content revision, without opening the model body.
   return !!cache&&(await cache.keys(url)).some(key=>key.url===url);
  }catch{return false;}
 }
 async get(url:string){
  const cache=await this.open();
  try{
   const hit=await cache?.match(url);
   if(hit){
    this.metadata.set(url,{bytes:Number(hit.headers.get('x-garden-bytes')??0),used:Date.now()});
    return hit;
   }
  }catch{/* Private mode falls back to the network. */}
  return null;
 }
 async put(url:string,response:Response,bytes:number){
  const cache=await this.open();if(!cache||bytes>this.budget)return;
  this.writes=this.writes.then(async()=>{
   try{
    await this.indexForWrite(cache);
    this.metadata.delete(url);let total=[...this.metadata.values()].reduce((n,m)=>n+m.bytes,0);
    for(const [old,meta] of [...this.metadata].sort((a,b)=>a[1].used-b[1].used)){if(total+bytes<=this.budget)break;await cache.delete(old);this.metadata.delete(old);total-=meta.bytes;}
    const headers=new Headers(response.headers);headers.set('x-garden-bytes',String(bytes));
    await cache.put(url,new Response(response.body,{status:response.status,headers}));this.metadata.set(url,{bytes,used:Date.now()});
   }catch{/* Quota/storage failures must never prevent rendering. */}
  });await this.writes;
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
export async function readAsset(request:Request,entry:Entry,fetcher:typeof fetch,cache:PublicAssetCache,timeoutMs=90000,lookup?:Promise<Response|null>):Promise<Response>{
 const mark=(phase:string)=>{if(import.meta.env.MODE==='test'&&typeof window!=='undefined'){const w=window as any;w.__gardenFetchPhases??={};w.__gardenFetchPhases[new URL(request.url).pathname]={phase,at:performance.now()};}};
 mark('cache');
 throwIfAborted(request.signal);
 const cached=await (lookup??cache.get(request.url));
 throwIfAborted(request.signal);
 if(cached){mark('cached');return cached;}
 for(let attempt=0;attempt<3;attempt++){
  throwIfAborted(request.signal);const controller=new AbortController(),abort=()=>controller.abort(abortReason(request.signal));
  request.signal.addEventListener('abort',abort,{once:true});
  const timeout=()=>controller.abort(new DOMException('资源下载超时','TimeoutError'));
  let deadline=setTimeout(timeout,timeoutMs);
  const progress=()=>{clearTimeout(deadline);deadline=setTimeout(timeout,timeoutMs);};
  try{
   mark('headers');const response=await fetcher(new Request(request,{signal:controller.signal}));
   if(!response.ok){if(![408,429,500,502,503,504].includes(response.status))return response;throw Error('Temporary asset response '+response.status);}
   mark('body');const body=await readBody(response,entry.bytes,controller.signal,progress);
   clearTimeout(deadline);throwIfAborted(controller.signal);mark('hash');
   // Detect stale CDN bodies or HTML fallbacks before they poison the decoder/cache.
   if(body.byteLength!==entry.bytes)throw Error('Asset version/length mismatch');
   if(globalThis.crypto?.subtle){const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',body))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==entry.sha256)throw Error('Asset integrity mismatch');}
   throwIfAborted(controller.signal);
   const headers=new Headers(response.headers);headers.delete('Content-Encoding');headers.set('Content-Length',String(body.byteLength));
   const result=new Response(body,{status:200,headers});
   void cache.put(request.url,result.clone(),body.byteLength);
   mark('done');
   return result;
  }catch(error){if(import.meta.env.MODE==='test')console.warn('Asset retry',new URL(request.url).pathname,attempt,String(error));throwIfAborted(request.signal);if(attempt===2)throw error;}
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
export function reserveStageModel(url:string){
 if(!deliveryQueue||typeof location==='undefined')return;
 const base=new URL(import.meta.env.BASE_URL,location.href),model=new URL(url,location.href);
 if(model.origin===base.origin&&model.pathname.startsWith(base.pathname))
  return deliveryQueue.reserveModel(model.pathname.slice(base.pathname.length));
}
export function installAssetDelivery(){
 if(deliveryQueue||typeof window==='undefined')return;
 const raw=window.fetch.bind(window),base=new URL(import.meta.env.BASE_URL,location.href),cache=new PublicAssetCache();
 const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 const queue=new DownloadQueue(connection?.saveData||/2g|3g/.test(connection?.effectiveType??'')?2:3);
 deliveryQueue=queue;
 deliveryCache=cache;
 const enqueue=(path:string,request:Request,shared=false)=>{
  const lookup=cache.get(request.url);
  return queue.enqueue(path,()=>readAsset(request,entries[path],raw,cache,undefined,lookup),request.signal,shared,lookup);
 };
 const inFlight=new Map<string,Promise<Response>>();
 if(import.meta.env.MODE==='test')(window as any).__gardenDownloads=()=>queue.snapshot();
 window.fetch=(input,init)=>{
  const request=new Request(typeof input==='string'?new URL(input,location.href):input,init),url=new URL(request.url);
  const path=url.pathname.startsWith(base.pathname)?url.pathname.slice(base.pathname.length):'';
  if(request.method!=='GET'||url.origin!==base.origin||!entries[path]||request.headers.has('authorization'))return raw(request);
  const versioned=new Request(versionAsset(request.url),request);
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
    work=enqueue(path,job,true);
    inFlight.set(versioned.url,work);
    void work.finally(()=>{
     if(inFlight.get(versioned.url)===work)inFlight.delete(versioned.url);
     if(controller&&courtyardJobs.get(path)===controller)courtyardJobs.delete(path);
     request.signal.removeEventListener('abort',abort);
    }).catch(()=>{});
   }
   return work.then(response=>response.clone());
  }
  return enqueue(path,versioned);
 };
}
