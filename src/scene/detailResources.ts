import * as THREE from 'three';
import {courtLoads,releaseCourtImages} from '../loading/courtImages';

type Entry={url:string;users:number;retired:boolean;keepIdle:boolean};
type ResourcePolicy={
 keepIdle?:(url:string)=>boolean;
 onRetain?:(url:string,scene:THREE.Object3D)=>void;
 onDispose?:(scene:THREE.Object3D)=>void;
};

function disposeDetail(scene:THREE.Object3D){
 const resources=new Set<THREE.BufferGeometry|THREE.Material|THREE.Texture>();
 scene.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  resources.add(o.geometry);
  for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   resources.add(mat);
   for(const value of Object.values(mat))if(value instanceof THREE.Texture)resources.add(value);
  }
 });
 for(const resource of resources)resource.dispose();
 releaseCourtImages(scene);
}

/** A retry can replace the decoded scene under a URL before all consumers of
 * its previous generation unmount. Dispose by identity, clear a URL only if
 * it still refers to the evicted generation. */
export class DetailResources{
 private entries=new Map<THREE.Object3D,Entry>();
 private pending=new Map<string,number>();
 private limit=3;
 constructor(private clearLoader:(url:string)=>void,private policy:ResourcePolicy={}){}
 private clear(url:string){
  courtLoads.clear(url);
  this.clearLoader(url);
 }
 resize(limit:number){
  this.limit=limit;
  this.trim();
 }
 snapshot(){
  const entries=[...this.entries.values()];
  return {size:entries.length,active:entries.filter(e=>e.users>0).length,
   pending:this.pending.size,urls:entries.map(e=>e.url)};
 }
 reserve(url:string){
  this.pending.set(url,(this.pending.get(url)??0)+1);
  return ()=>queueMicrotask(()=>{
   const count=(this.pending.get(url)??1)-1;
   if(count){this.pending.set(url,count);return;}
   this.pending.delete(url);
   // Suspended loads may finish parsing without ever committing a scene.
   if(![...this.entries.values()].some(e=>e.url===url&&!e.retired))this.clear(url);
   this.trim();
  });
 }
 retain(url:string,scene:THREE.Object3D,limit=this.limit){
  this.limit=limit;
  courtLoads.claim(url,scene);
  this.policy.onRetain?.(url,scene);
  const item=this.entries.get(scene)??{url,users:0,retired:false,keepIdle:this.policy.keepIdle?.(url)??true};
  if(!item.retired)for(const entry of this.entries.values())if(entry.url===url&&entry!==item)entry.retired=true;
  item.users++;
  this.entries.delete(scene);this.entries.set(scene,item);
  this.trim();
  return ()=>{item.users--;queueMicrotask(()=>this.trim());};
 }
 invalidate(url:string){
  this.clear(url);
  for(const entry of this.entries.values())if(entry.url===url)entry.retired=true;
  this.trim();
 }
 private trim(){
  let resident=[...this.entries.values()].filter(e=>!e.retired&&e.keepIdle).length;
  for(const [scene,entry] of this.entries){
   if(entry.users)continue;
   if(!entry.retired){
    if((entry.keepIdle&&resident<=this.limit)||this.pending.has(entry.url))continue;
    this.clear(entry.url);
    if(entry.keepIdle)resident--;
   }
   this.entries.delete(scene);disposeDetail(scene);
   this.policy.onDispose?.(scene);
  }
 }
}

/** R3F names the failed input in its loader error. A local sector is shared by
 * both layers. Never invalidate working global meshes for a sector failure. */
export function zoneRetryKey(error:Error,base:string,id?:string){
 const source=error.message;
 if(/landscape-light|garden-ground/.test(source))return 'ground';
 for(const layer of ['landscape','architecture']){
  const path='models/sunwen-'+layer+'-fast.glb';
  if(source.includes(path))return base+path;
 }
 const path=source.match(/models\/sunwen-fast\/[\w-]+\.glb/)?.[0];
 return path?base+path:id?base+'models/sunwen-fast/'+id+'.glb':null;
}
