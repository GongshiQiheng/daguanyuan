import {Cache,type Object3D} from 'three';
import type {GLTFParser} from 'three-stdlib';
import {imageLeases,ImageLoads} from './sharedImages';

// Both tiers reference the same digest-named files two directories up.
// Packed courts and the landscape sectors use embedded, private images.
const maps=imageLeases(/^\.\.\/\.\.\/textures\/shared\/[a-f0-9]{64}\.jpg$/);
export const courtLoads=new ImageLoads(/(^|\/)models\/(?:places(?:-low)?(?:\/fast)?|sunwen-fast)\/[\w-]+\.glb(?:\?.*)?$/,releaseCourtImages);

// Only private ImageBitmap decodes, never global Three cache hits, HTML
// images, shared wardrobe sources or textures later added by the scene.
const owners=new WeakMap<Object3D,()=>void>();
export function courtImages(parser:GLTFParser){
  if(Cache.enabled||typeof ImageBitmap==='undefined'||!('isImageBitmapLoader' in parser.textureLoader))return;
  const {path}=parser.options;
  const leased=/(^|\/)models\/places(?:-low)?\/$/.test(path)
    ?maps.share(parser,path.replace(/places-low\/$/,'places/')):undefined;
  const images=new Set<ImageBitmap>();
  let closed=false;
  const close=()=>{
    closed=true;
    for(const image of images)image.close();
    images.clear();
  };
  const parse=parser.parse.bind(parser);
  parser.parse=(done,fail)=>parse(result=>{
    if(images.size)owners.set(result.scene,close);
    done(result);
  },error=>{close();fail?.(error)});
  return (image:unknown)=>{
    if(!(image instanceof ImageBitmap)||leased?.(image))return;
    if(closed)image.close();
    else images.add(image);
  };
}
export function releaseCourtImages(scene:Object3D){
  owners.get(scene)?.();
  owners.delete(scene);
  maps.release(scene);
}
