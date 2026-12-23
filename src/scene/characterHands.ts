import {MathUtils, type Object3D, type Mesh} from 'three';

/** Hands are authored palm-in at ±90°. Zero yaw is the asset's spread-hand
 * construction pose, not a suitable idle/talking/rest pose. */
export function handPose(pose: string, time: number, motion: boolean, rightSwing?: number) {
  // Story actions stay intact; unsupported physical enactments fall back to
  // a relaxed stance until gaze, grip and environmental contact are authored.
  const swing = motion ? rightSwing ?? (pose === 'move' ? Math.sin(time * 8) * .08 : 0) : 0;
  // The palm passes the widest pleats on its way back. Open the upper
  // arm slightly there and let the elbow flex, so the forearm trails the
  // shoulder. On the forward swing it straightens inside the cloak.
  return {
    leftArm: {x: -swing, z: -.10 + .32 * swing},
    rightArm: {x: swing, z: .10 + .32 * swing},
    leftForearm: {x: -.058 + .4 * swing},
    rightForearm: {x: -.058 - .4 * swing},
    leftHand: {y: -Math.PI / 2},
    rightHand: {y: Math.PI / 2},
    leftGrasp: .25,
    rightGrasp: .25,
  };
}

export function applyHandPose(rig: Record<string, Object3D>, pose: string, time: number, motion: boolean, delta: number, immediate = false, rightSwing?: number) {
  const target = handPose(pose, time, motion, rightSwing);
  for (const name of ['leftArm', 'rightArm', 'leftForearm', 'rightForearm', 'leftHand', 'rightHand'] as const) {
    const object = rig[name];
    for (const [axis, value] of Object.entries(target[name])) {
      const key = axis as 'x' | 'y' | 'z';
      object.rotation[key] = immediate || !motion ? value : MathUtils.damp(object.rotation[key], value, 10, delta);
    }
  }
  for (const side of ['left', 'right'] as const) {
    const mesh = rig[`${side}Hand`] as Mesh;
    const index = mesh.morphTargetDictionary?.grasp;
    if (index !== undefined && mesh.morphTargetInfluences) {
      const value = target[`${side}Grasp`];
      mesh.morphTargetInfluences[index] = immediate || !motion ? value : MathUtils.damp(mesh.morphTargetInfluences[index], value, 10, delta);
    }
  }
}
