import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ShapeGeometry,Vector3,PerspectiveCamera} from 'three';
import {sceneData} from '../scripts/fastArrival';
import {packGardenGeometry} from '../scripts/packGardenGeometry';
import {moveView,placeFrame,viewOf,welcome} from '../src/arrival/camera';
import {applyLens,courtyardFrame,gardenWelcomeFrame,lensFov} from '../src/scene/cameraFraming';
import {waterShape} from '../src/scene/waterGeometry';
import type {Manifest} from '../src/data/types';
import type {GardenPose,OverviewFiles} from '../src/arrival/transfer';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const data=sceneData(manifest,'canopy');
const gate=data.places.find(p=>p[0]==='daguanlou')!;
function sameCamera(a:GardenPose,b:GardenPose){
  for(const key of ['position','target'] as const)a[key].forEach((n,i)=>expect(n).toBeCloseTo(b[key][i],9));
}

describe('lightweight garden and full viewer share world coordinates',()=>{
 it.each([[1458,748],[375,712],[790,298],[320,429]])('matches the opening, 15 courts and label positions at %i × %i',(w,h)=>{
   const frame=welcome(gate,w,h);
   sameCamera(frame,gardenWelcomeFrame(manifest,w,h,lensFov(w,h)));
   const camera=new PerspectiveCamera();
   applyLens(camera,w,h);
   camera.position.set(...frame.position);camera.lookAt(...frame.target);
   camera.updateMatrixWorld(true);
   const view=viewOf(frame,w,h);
   expect(data.places.length).toBe(15);
   for(const p of data.places){
     const actual=manifest.places.find(m=>m.id===p[0])!;
     for(const close of [true,false])sameCamera(placeFrame(p,w,h,close),courtyardFrame(actual,w,h,camera.fov,close));
     const projected=new Vector3(...actual.position).project(camera);
     expect(view.project(actual.position).x).toBeCloseTo((projected.x+1)*w/2,7);
     expect(view.project(actual.position).y).toBeCloseTo((1-projected.y)*h/2,7);
   }
 });
 it('keeps the correct north bank and dry islands in the reflection mask',()=>{
   const lake=new ShapeGeometry(waterShape(manifest.lake)).rotateX(-Math.PI/2);
   const p=lake.getAttribute('position');
   expect(data.faces).toEqual([...lake.index!.array]);
   expect(data.shore).toHaveLength(p.count*2);
   for(let n=0;n<p.count;n++){
     expect(data.shore[2*n]).toBe(p.getX(n));
     expect(data.shore[2*n+1]).toBe(p.getZ(n));
   }
   lake.dispose();
 });
 it('can rotate, zoom and pan without distorting the previous pose',()=>{
   const a=welcome(gate,1200,700),copy=structuredClone(a);
   const turned=moveView(a,1200,700,210,24,1,false);
   expect(turned.position).not.toEqual(a.position);
   const zoomed=moveView(turned,1200,700,0,0,.5,false);
   const distance=(f:GardenPose)=>new Vector3(...f.position).distanceTo(new Vector3(...f.target));
   expect(distance(zoomed)).toBeCloseTo(.5*distance(a));
   const panned=moveView(zoomed,1200,700,-350,250,1,true);
   expect(panned.target).not.toEqual(zoomed.target);
   expect(panned.position[1]).toBeGreaterThan(0);
   expect(a).toEqual(copy);
 });
});

describe('entry transfer ownership',()=>{
 afterEach(()=>{vi.unstubAllGlobals();vi.resetModules()});
 const packet=(kind:string,bytes:number)=>({bytes,integrity:'sha256-example',url:'./'+kind+'.bin'});
 it('does not request a second copy or allocate a second decoded shape',async()=>{
   const {shape,finish}=await packGardenGeometry(readFileSync('public/models/overview-shell-fast.glb'));
   const files:OverviewFiles={shape:packet('shape',shape.length),finish:packet('finish',finish.length)};
   const fetcher=vi.fn(async()=>new Response(Uint8Array.from(finish)));
   const detach=vi.fn();
   vi.stubGlobal('window',{gardenArrival:{detach,first:Promise.resolve(Uint8Array.from(shape).buffer)}});
   vi.stubGlobal('fetch',fetcher);
   const {arrival,sharedShape,primeOverview}=await import('../src/arrival/transfer');
   const first=sharedShape(files),full=primeOverview(files);
   expect(primeOverview(files)).toBe(full);
   expect((await full)?.[0]).toBe(await first);
   expect(fetcher).toHaveBeenCalledTimes(1);
   expect(fetcher.mock.calls[0]).toContain(files.finish.url);
   expect(arrival().first).toBeUndefined();
   expect(detach).toHaveBeenCalled();
 });
 it('hands back control for GLB fallback if either packet is not valid',async()=>{
   vi.stubGlobal('window',{});
   vi.stubGlobal('fetch',async()=>new Response(new Uint8Array(3)));
   const {primeOverview}=await import('../src/arrival/transfer');
   expect(await primeOverview({shape:packet('shape',90),finish:packet('finish',5)})).toBeNull();
 });
});
