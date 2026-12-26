import {readFileSync} from 'node:fs';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Camera,CubeUVReflectionMapping,Group,Scene,Texture,WebGLRenderTarget,type WebGLRenderer} from 'three';
import {openingSky,prepareSurface} from '../src/scene/warmSurface';
import {stageTextures} from '../src/scene/textureUpload';

let tick:()=>void;
beforeEach(()=>{
 vi.stubGlobal('requestAnimationFrame',(fn:()=>void)=>{tick=fn;return 5});
 vi.stubGlobal('cancelAnimationFrame',vi.fn());
});
afterEach(()=>vi.unstubAllGlobals());

function driver(){
 const present={program:{id:1}},linking={program:{id:2}};
 const programs=[present],target=new WebGLRenderTarget();
 const gl={getExtension:vi.fn(()=>({COMPLETION_STATUS_KHR:37297} as object|null)),
  isContextLost:vi.fn(()=>false),getProgramParameter:vi.fn(()=>false)};
 const renderer={getContext:()=>gl,info:{programs},getRenderTarget:()=>target,
  setRenderTarget:vi.fn(),compile:vi.fn(()=>{programs.push(linking)}),initTexture:vi.fn()};
 const ready=vi.fn(),part=new Group(),camera=new Camera(),world=new Scene();
 const r=renderer as unknown as WebGLRenderer;
 return {gl,renderer,programs,target,ready,linking,r,
  start:(mirror?:WebGLRenderTarget)=>prepareSurface(r,part,camera,world,ready,mirror)};
}

describe('garden graphics transitions',()=>{
 it('matches the PMREM mip layout of the checked-in light probe',()=>{
  const header=readFileSync('public/textures/forest_grove.hdr').subarray(0,88).toString('ascii');
  const w=Number(header.match(/\+X (\d+)/)?.[1]);
  const sky=openingSky();
  expect(sky.mapping).toBe(CubeUVReflectionMapping);
  expect(sky.image.height).toBe(4*2**Math.floor(Math.log2(w/4)));
  expect(new Uint8Array(sky.image.data.buffer).every(b=>b===0)).toBe(true);
  sky.dispose();
 });
 it('checks only new programs and restores the screen target before waiting',()=>{
  const {ready,start,gl,linking,renderer,target}=driver();
  const mirror=new WebGLRenderTarget();
  start(mirror);
  expect(renderer.setRenderTarget.mock.calls).toEqual([[mirror],[target]]);
  expect(ready).not.toHaveBeenCalled();
  expect(gl.getProgramParameter.mock.calls).toEqual([[linking.program,37297]]);
  gl.getProgramParameter.mockReturnValue(true);tick();
  expect(ready).toHaveBeenCalledTimes(1);
 });
 it('restores the active target on failure and cancels a stale link check',()=>{
  const {ready,start,renderer,target}=driver();
  renderer.compile.mockImplementationOnce(()=>{throw Error('lost')});
  expect(()=>start(new WebGLRenderTarget())).toThrow('lost');
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(target);
  const cancel=start();cancel();
  expect(cancelAnimationFrame).toHaveBeenCalledWith(5);
  expect(ready).not.toHaveBeenCalled();
 });
 it('handles missing extensions, retired programs and lost contexts',()=>{
  const a=driver();a.gl.getExtension.mockReturnValue(null);a.start();
  expect(a.ready).toHaveBeenCalledOnce();
  const b=driver();b.start();b.programs.pop();tick();expect(b.ready).toHaveBeenCalledOnce();
  const c=driver();c.start();c.gl.isContextLost.mockReturnValue(true);tick();
  expect(c.ready).not.toHaveBeenCalled();
 });
 it('uploads one map per frame and preserves the loader source for context restoration',async()=>{
  const {r,ready,renderer}=driver();
  const first=new Texture(),second=new Texture();
  const source={width:5,height:4};first.image=source;second.image=source;
  const close=vi.fn(),bitmap={close};
  const create=vi.fn(async()=>bitmap);
  vi.stubGlobal('createImageBitmap',create);
  renderer.initTexture.mockImplementation((map:Texture)=>expect(map.image).toBe(bitmap));
  stageTextures(r,[first,second],ready);
  await Promise.resolve();
  expect(create).toHaveBeenCalledWith(source,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  tick();expect(renderer.initTexture).toHaveBeenCalledTimes(1);
  expect(ready).not.toHaveBeenCalled();expect(first.image).toBe(source);
  await Promise.resolve();tick();
  expect(second.image).toBe(source);expect(ready).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledTimes(2);
 });
 it('releases pending bitmaps if the visitor leaves during or after decode',async()=>{
  const {r,ready,renderer}=driver();
  const first=new Texture();first.image={};
  const close=vi.fn();
  vi.stubGlobal('createImageBitmap',async()=>({close}));
  stageTextures(r,[first],ready)();
  await Promise.resolve();
  const cancel=stageTextures(r,[first],ready);await Promise.resolve();cancel();
  expect(close).toHaveBeenCalledTimes(2);
  expect(renderer.initTexture).not.toHaveBeenCalled();expect(ready).not.toHaveBeenCalled();
 });
});
