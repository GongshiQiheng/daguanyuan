import {SkinnedMesh, type Object3D, type Skeleton} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';

// SkeletonUtils remaps the bones correctly, but creates a separate Skeleton
// per mesh. Both continuous sleeves in a costume use one glTF skin. Restore
// that relationship within this clone so Three updates one bone texture.
export function cloneActorRig(source:Object3D) {
  const model=clone(source);
  const skins=new Map<Skeleton,SkinnedMesh>();
  function visit(original:Object3D,copy:Object3D) {
    if(original instanceof SkinnedMesh && copy instanceof SkinnedMesh){
      const first=skins.get(original.skeleton);
      if(!first)skins.set(original.skeleton,copy);
      else if(first.bindMode===copy.bindMode && first.bindMatrix.equals(copy.bindMatrix) &&
        first.bindMatrixInverse.equals(copy.bindMatrixInverse) &&
        first.skeleton.boneInverses===copy.skeleton.boneInverses &&
        first.skeleton.bones.length===copy.skeleton.bones.length &&
        copy.skeleton.bones.every((bone,i)=>bone && bone===first.skeleton.bones[i])){
        copy.skeleton=first.skeleton;
      }
    }
    original.children.forEach((child,i)=>visit(child,copy.children[i]));
  }
  visit(source,model);
  return model;
}

export function disposeActorRig(model:Object3D) {
  const skins=new Set<Skeleton>();
  model.traverse(object=>{if(object instanceof SkinnedMesh)skins.add(object.skeleton)});
  for(const skin of skins)skin.dispose();
}
