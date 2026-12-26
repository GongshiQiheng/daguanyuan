import {TextureLoader} from 'three';
import {firstCanopy,groundResources} from './groundResources';

declare const __GARDEN_ARRIVAL_MAPS__:string[];
const maps=typeof __GARDEN_ARRIVAL_MAPS__!=='undefined'?__GARDEN_ARRIVAL_MAPS__:undefined;
export const hasArrivalMaps=!!maps;
export const firstGround=maps?.slice(0,3)??groundResources(true);
export const openingTrees=maps?.[3]??firstCanopy;

// If only the compact, build-generated canopy is unavailable, retry the
// original public atlas without interrupting the rest of the garden.
export class CanopyLoader extends TextureLoader{
 override load(...args:Parameters<TextureLoader['load']>){
  const [url,loaded,progress,failed]=args;
  if(url!==openingTrees||url===firstCanopy)return super.load(...args);
  return super.load(url,loaded,progress,()=>super.load(firstCanopy,loaded,progress,failed));
 }
}
