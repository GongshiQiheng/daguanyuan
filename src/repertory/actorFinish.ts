import {Mesh,type Object3D} from 'three';
import {fitBolt} from './actorDoor';
import {fitPortrait} from './demoPortrait';
import {finishCostume} from './demoTailoring';
import {finishGrooming} from './actorGrooming';
import {finishDrape} from './actorDrape';
import {finishExpression} from './actorExpression';
import {finishMaidSilk} from './actorMaidSilk';

/**
 * Called on a private, prepared model, before the first draw. The costume
 * and portrait shaders carry actor-local uniforms. Never share them with
 * another simultaneous angle, even when the underlying GLB is cached.
 */
export function finishHead(model:Object3D,id:string,outfit=id){
  const face=fitPortrait(model,id,outfit);
  const expression=finishExpression(model,id,outfit);
  finishGrooming(model,id,face.rolls,!!expression);
  return {
    update(time:number,still:boolean,tear=0){
      face.update(time,still,tear);
      expression?.();
    },
    dispose:face.dispose,
  };
}

export function finishActor(model:Object3D,id:string,outfit=id){
  const base=finishHead(model,id,outfit);
  let active=base;
  // The inner bolt has its own opposing-thumb grip. Prepare the local
  // target before generating normals for the curled hand, once per rig.
  if(id==='qingwen'&&outfit===id)for(const side of ['left','right']){
    const hand=model.getObjectByName(id+'_'+side+'Hand');
    const anchor=model.getObjectByName(id+'_'+side+'Forearm')?.userData.handAnchorY;
    if(hand instanceof Mesh&&Number.isFinite(anchor))fitBolt(hand,anchor+.065,side);
  }
  finishMaidSilk(model,id,outfit);
  const releaseCostume=finishCostume(model,id,outfit);
  const drape=finishDrape(model,id,outfit);
  return {
    showHead(detail:typeof base){
      active=detail;
      return ()=>{if(active===detail)active=base};
    },
    update(time:number,still:boolean,tear=0){
      active.update(time,still,tear);
      drape?.();
    },
    dispose(){
      releaseCostume();
      base.dispose();
    },
  };
}
