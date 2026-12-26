import {DoubleSide,Group,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {fallHands} from '../repertory/demoFall';
import type {flowerFold} from '../repertory/poetryActions';
import {orchardFinish} from './gateBlossom';
import {weatherStones} from './gardenFloor';
import {slopeBanks,slopeGround} from './flowerSlopeHill';
import {slopeTrees} from './flowerSlopeTrees';
import {fallenBlossoms,slopeSeconds,windblown} from './flowerSlopePetals';
import {lastLanding,openHem} from './flowerSlopeSpill';

// One model per visit. The garden sun already lights this part of the
// grounds, so no additional shadow pass, texture or light is required.
export function flowerSlope(compact:boolean){
  const root=new Group(),path=slopeGround(compact);
  root.name='flower-slope';
  const bank=new Mesh(slopeBanks(compact),new MeshStandardMaterial({
    name:'gardenstone',vertexColors:true,side:DoubleSide,roughness:.924,
  }));
  bank.name='flower-slope-bank';
  weatherStones(bank.material);
  const trees=new Mesh(slopeTrees(compact),new MeshStandardMaterial({
    vertexColors:true,side:DoubleSide,roughness:.913,
  }));
  trees.name='flower-slope-boughs';
  trees.material.onBeforeCompile=orchardFinish;
  bank.receiveShadow=trees.receiveShadow=true;
  const flowers=fallenBlossoms(compact),{still,shade}=flowers,{drift,update}=windblown(compact);
  let spill:ReturnType<typeof openHem>|undefined;
  const axis=new Vector3(0,1,0),offset=new Vector3(),initial=fallHands(0);
  const objects=[path,bank,trees,still,shade,drift];
  root.add(...objects);
  return {root,objects,
    pose(beat:string,t:number,motion=true,hem?:Group|null,fold?:ReturnType<typeof flowerFold>){
      const before=beat==='carry'||beat==='stop'||beat==='verse'||beat==='mourn';
      if(motion)update(slopeSeconds(beat,t));
      drift.visible=motion;
      // Use the same corollas from the first close-up to the moment they
      // land. While walking they move as one rigid bundle in the robe.
      if(before&&fold&&hem){
        spill??=openHem(flowers);
        spill.seek(0,false);
        hem.visible=still.visible=true;shade.visible=false;
        hem.position.fromArray(fold.center);hem.rotation.set(0,fold.yaw,0);hem.scale.setScalar(1);
        still.rotation.y=fold.yaw-initial.yaw;
        still.position.copy(hem.position).sub(offset.fromArray(initial.center).applyAxisAngle(axis,still.rotation.y));
        return;
      }
      still.rotation.y=0;still.position.set(0,0,0);
      if(beat==='fall'&&t<lastLanding){
        spill??=openHem(flowers);
        spill.seek(t,motion,hem);
      }else{
        if(spill){spill.restore();spill=undefined}
        still.visible=shade.visible=!before;
        if(hem)hem.visible=false;
      }
    },
    dispose(){
      drift.dispose();
      for(const mesh of objects){mesh.geometry.dispose();mesh.material.dispose()}
    },
  };
}
