import type {Object3D} from 'three';
import {fitPortrait} from './demoPortrait';
import {finishCostume} from './demoTailoring';
import {finishGrooming} from './actorGrooming';
import {finishDrape} from './actorDrape';
import {finishExpression} from './actorExpression';

/**
 * Called on a private, prepared model, before the first draw. The costume
 * and portrait shaders carry actor-local uniforms. Never share them with
 * another simultaneous angle, even when the underlying GLB is cached.
 */
export function finishActor(model:Object3D,id:string,outfit=id){
  const face=fitPortrait(model,id,outfit);
  const expression=finishExpression(model,id,outfit);
  finishGrooming(model,id,face.rolls,!!expression);
  const releaseCostume=finishCostume(model,id,outfit);
  finishDrape(model,id,outfit);
  return {
    update(time:number,still:boolean,tear=0){
      face.update(time,still,tear);
      expression?.();
    },
    dispose(){
      releaseCostume();
      face.dispose();
    },
  };
}
