import * as THREE from 'three';

export type Rig = Record<string,THREE.Object3D>;
const parts = ['body','skirt','pendant','head','eyes','face','lashes','brows','leftEye','rightEye','leftLeg','rightLeg',
  ...['Arm','Forearm','Hand'].flatMap(s => ['left'+s,'right'+s]),
  ...['Arm','Forearm'].flatMap(s => ['cloth_left'+s,'cloth_right'+s])];

export function rigOf(model: THREE.Object3D, id: string, castShadow = true) {
  const rig: Rig = {};
  for (const name of parts) {
    const item = model.getObjectByName(id+'_'+name);
    if (item) rig[name] = item;
  }
  for (const name of ['book','brush']) {
    const prop = model.getObjectByName(id+'_'+name);
    if (prop) prop.visible=false;
  }
  model.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = castShadow;
    o.receiveShadow = false;
    if (o instanceof THREE.SkinnedMesh || o.morphTargetInfluences) o.frustumCulled = false;
  });
  return rig;
}
export function morph(item: THREE.Object3D, name: string, value: number) {
  const mesh = item as THREE.Mesh;
  const index=mesh?.morphTargetDictionary?.[name];
  if (index !== undefined && mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = value;
}

const down = new THREE.Vector3(0,-1,0);
type Side = 'left' | 'right';

/** Two-bone solve in the shoulder's parent frame. The cloth skeleton inherits
 * the solved rotation afterwards. A target outside the chain is never stretched. */
export function reach(rig: Rig, side: Side, world: THREE.Vector3, weight: number, finger = false) {
  const arm = rig[side+'Arm'], fore = rig[side+'Forearm'];
  if (!arm.parent || weight <= 0) return;
  const length = fore.position.length();
  const hand = Math.abs(fore.userData.handAnchorY || length*1.18) * (finger ? 1.28 : 1);
  const ray = arm.parent.worldToLocal(world.clone()).sub(arm.position);
  const d = Math.min(length + hand - .0001, Math.max(Math.abs(length-hand)+.001, ray.length()));
  const unit = ray.normalize();
  const elbowAxis = new THREE.Vector3(side === 'left' ? -.288 : .288, -1,-.22);
  elbowAxis.addScaledVector(unit,-elbowAxis.dot(unit)).normalize();
  const along = (length*length-hand*hand+d*d)/(2*d);
  const elbow = unit.clone().multiplyScalar(along).addScaledVector(elbowAxis,Math.sqrt(Math.max(0,length*length-along*along)));
  const upperQ = new THREE.Quaternion().setFromUnitVectors(down,elbow.clone().normalize());
  const lowerQ = new THREE.Quaternion().setFromUnitVectors(down,unit.multiplyScalar(d).sub(elbow).normalize());
  arm.quaternion.slerp(upperQ,weight);
  fore.quaternion.slerp(upperQ.invert().multiply(lowerQ),weight);
  morph(rig[side+'Hand'],'grasp',finger ? .41 : .63);
}
