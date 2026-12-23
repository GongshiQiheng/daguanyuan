import {Mesh,SkinnedMesh,Sphere,Vector3,type Object3D} from 'three';

// Only free-story actors use these bounds. The two sleeves are skinned in
// actor space, while hands and facial expressions move in their own local
// frames. Leave enough room for a full reach and simultaneous expressions.
// Three tests the instance's sphere separately in the camera and shadow
// passes. Never hide the group or edit the geometry shared with a playhouse.
export function prepareCharacterVisibility(model:Object3D) {
  model.traverse(object=>{
    if(!(object instanceof Mesh))return;
    object.receiveShadow=true;
    if(object instanceof SkinnedMesh && object.userData.continuousSleeve) {
      object.boundingSphere=new Sphere(new Vector3(0,1.2,0),1.4);
      object.frustumCulled=true;
    }else if(object.morphTargetInfluences && /_(face|brows|lashes|leftHand|rightHand)$/.test(object.name)){
      Object.assign(object,{boundingSphere:new Sphere(new Vector3(),.72)});
      object.frustumCulled=true;
    }
  });
}
