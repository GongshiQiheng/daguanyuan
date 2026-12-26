import {useLayoutEffect,useState,useMemo} from 'react';
import {useThree,useFrame} from '@react-three/fiber';
import {Group,Light,CubeUVReflectionMapping,DataTexture,type Camera,type Object3D,type Scene,type WebGLRenderer,type WebGLRenderTarget} from 'three';

// Keep the standard materials on the same environment shader when the real
// forest probe arrives. CubeUV only uses the height to derive its mip layout.
// The local equirectangular source is 256x128, so its PMREM height is 256.
// All texels are black until the loader supplies the actual lighting.
export function openingSky(){
 const sky=new DataTexture(new Uint8Array(4*256),1,256);
 sky.mapping=CubeUVReflectionMapping;
 sky.needsUpdate=true;
 return sky;
}

// A courtyard added after the pond needs both encodings too. Scope the
// target to its renderer so a reset or another canvas cannot reuse it.
const reflections=new WeakMap<WebGLRenderer,WebGLRenderTarget>();

// Submit the whole batch together. Measuring readiness via the extension
// avoids a blocking driver query per shader on the first visible draw.
// Reflection and screen passes use different output encoding. Track the
// linked programs themselves so a screen render can't complete a mirror job.
function linkSurface(renderer:WebGLRenderer,part:Object3D,camera:Camera,world:Scene,mirror?:WebGLRenderTarget){
 const previous=renderer.getRenderTarget();
 const target=mirror??reflections.get(renderer);
 if(!mirror)renderer.compile(part,camera,world);
 if(target)try{
  renderer.setRenderTarget(target);
  renderer.compile(part,camera,world);
 }finally{
  renderer.setRenderTarget(previous);
 }
}
export function prepareSurface(renderer:WebGLRenderer,part:Object3D,camera:Camera,world:Scene,ready:()=>void,mirror?:WebGLRenderTarget){
 const gl=renderer.getContext();
 const extension=gl.getExtension('KHR_parallel_shader_compile');
 const existing=new Set(renderer.info.programs);
 linkSurface(renderer,part,camera,world,mirror);
 const pending=(renderer.info.programs??[]).filter(p=>!existing.has(p));
 let frame=0;
 const start=performance.now();
 function check(){
  if(gl.isContextLost())return;
  // Dispose and context recovery can remove an unfinished program.
  if(extension&&performance.now()-start<1800&&pending.some(p=>
   p.program&&renderer.info.programs?.includes(p)&&!gl.getProgramParameter(p.program,extension.COMPLETION_STATUS_KHR))){
   frame=requestAnimationFrame(check);
  }else ready();
 }
 check();
 return ()=>cancelAnimationFrame(frame);
}

// Keep the last committed model until its successor can be drawn. Both use
// the same materials as the final scene. This does not create a second GPU copy.
export function usePrepared<T extends Object3D>(part:T,mirror?:WebGLRenderTarget){
 const gl=useThree(s=>s.gl),camera=useThree(s=>s.camera),world=useThree(s=>s.scene);
 const [shown,show]=useState<T>();
 useLayoutEffect(()=>{
  if(!mirror)return;
  reflections.set(gl,mirror);
  return ()=>{if(reflections.get(gl)===mirror)reflections.delete(gl)};
 },[gl,mirror]);
 useLayoutEffect(()=>prepareSurface(gl,mirror?world:part,camera,world,()=>show(part),mirror),[gl,part,camera,world,mirror]);
 return shown;
}

// Small groups (flowers, gates, room furnishings, actors) can arrive after
// the reflection is visible. Link their variants in one batch, before Three
// needs to synchronously query them one by one. Only inspect new subtrees.
export function useSurfaceAdditions(){
 const scene=useThree(s=>s.scene);
 const queue=useMemo(()=>new Set<Object3D>(),[scene]);
 useLayoutEffect(()=>{
  const add=({child}:{child:Object3D})=>{if(!(child instanceof Light))queue.add(child)};
  scene.addEventListener('childadded',add);
  return ()=>{scene.removeEventListener('childadded',add);queue.clear()};
 },[scene,queue]);
 useFrame(({gl,camera})=>{
  if(!queue.size)return;
  const additions=new Group();
  // A read-only view: do not reparent objects or change their transforms.
  for(const item of queue)if(item.parent===scene&&item.visible)additions.children.push(item);
  queue.clear();
  if(additions.children.length)linkSurface(gl,additions,camera,scene);
 },-2);
}
