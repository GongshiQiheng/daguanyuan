import type {Texture,WebGLRenderer} from 'three';

// TextureLoader resolves at the image load event. On Chromium the pixels can
// still be compressed then. Decode off the drawing path and only ask WebGL for
// one full-size replacement per frame, keeping the preview bound throughout.
export function stageTextures(renderer:WebGLRenderer,textures:Texture[],ready:()=>void){
 let frame=0,cancelled=false;
 let pending:ImageBitmap|undefined;
 const release=()=>{pending?.close();pending=undefined};
 const next=async(index:number)=>{
  const texture=textures[index];
  const image=texture.image as HTMLImageElement|undefined;
  // With a bitmap WebGL ignores UNPACK_FLIP_Y and UNPACK_PREMULTIPLY_ALPHA.
  // Perform those operations in the decoder with the same flags as Three.
  if(image&&typeof createImageBitmap==='function')try{
   const decoded=await createImageBitmap(image,{
    imageOrientation:texture.flipY?'flipY':'none',
    premultiplyAlpha:texture.premultiplyAlpha?'premultiply':'none',
    colorSpaceConversion:'none',
   });
   if(cancelled){decoded.close();return}
   pending=decoded;
  }catch{/* Browsers without these bitmap options can upload the original. */}
  if(!pending)try{await image?.decode?.()}catch{/* The loader already succeeded. */}
  if(cancelled)return;
  frame=requestAnimationFrame(()=>{
   if(cancelled||renderer.getContext().isContextLost()){release();return}
   // The loader (and clones) must retain a usable source for context recovery.
   if(pending)texture.image=pending;
   try{renderer.initTexture(texture)}finally{texture.image=image;release()}
   if(index+1===textures.length)ready();
   else void next(index+1);
  });
 };
 if(textures.length)void next(0);
 else ready();
 return ()=>{cancelled=true;cancelAnimationFrame(frame);release()};
}
