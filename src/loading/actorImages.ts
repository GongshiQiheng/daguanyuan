import type {GLTFParser} from 'three-stdlib';
import {imageLeases,ImageLoads} from './sharedImages';

const images=imageLeases(/^\.\.\/\.\.\/textures\/characters-shared\/[a-f0-9]{64}\.(png|webp)$/);
export const releaseActorImages=images.release;

export function shareActorImages(parser:GLTFParser){
  if(/(^|\/)models\/characters-stream\/$/.test(parser.options.path))images.share(parser);
}

export class ActorLoads extends ImageLoads{
  constructor(){super(/(^|\/)models\/characters-stream\/[\w-]+\.glb(?:\?.*)?$/,releaseActorImages)}
}
