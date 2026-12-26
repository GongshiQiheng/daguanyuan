import type {Texture} from 'three';

// THREE binds sampler uniforms on compilation. Preserve those handles
// across lighting changes, rebatching and the asynchronous texture upgrade.
type Uniform={value:Texture};
const groundUniforms=new WeakMap<Texture,Uniform>();
export function groundSampler(texture?:Texture){
  if(!texture)return {value:null};
  let sampler=groundUniforms.get(texture);
  if(!sampler)groundUniforms.set(texture,sampler={value:texture});
  return sampler;
}
export function refineGround(preview:Texture[],full:Texture[]){
  if(preview.length!==full.length)throw Error('地表贴图组不完整。');
  for(const [i,old] of preview.entries()){
    const sampler=groundSampler(old);
    if(old===full[i]||sampler.value===full[i])continue;
    sampler.value=full[i];
    // Only the temporary GPU copy belongs to this transition. A context
    // reset can rebind the final maps from the same uniform handles.
    old.dispose();
  }
}
