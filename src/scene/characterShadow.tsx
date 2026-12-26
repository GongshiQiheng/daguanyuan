import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Matrix4,Vector3,type Mesh,type Object3D} from 'three';
import {actorShadow,shadowVertex,shadowFragment} from '../repertory/actorShadow';
import type {Rig} from '../repertory/rig';
import {useGarden} from '../state/store';
import {skySlope} from './gardenShelter';

/** The path can turn, rise and cross the entrance landing. Only the
 * joints rotate with the actor. Keep both the light and the receiving
 * plane in the garden frame, even below a nested, scaled visual group. */
export function walkingShadow(rig:Rig,night:boolean,deck=false){
  const frame=new Matrix4().makeRotationX(-Math.PI/2);
  const {uniforms,middle,update}=actorShadow(frame,night,false);
  const light=skySlope(night);
  const legs=[rig.leftLeg,rig.rightLeg];
  const soles=legs.map(leg=>leg.position.y);
  const feet=legs.map(()=>new Vector3());
  uniforms.slope.value.set(light.x,light.y);
  uniforms.density.value=night?.19:.325;
  if(deck){
    // A raised gallery has water on either side. Keep only the short
    // diffuse shadow gathered beneath the shoes and the hem.
    uniforms.slope.value.set(0,0);
    uniforms.density.value=0;
  }
  const matrix=new Matrix4();
  return {
    uniforms:{...uniforms,feet:{value:feet}},
    update(holder:Object3D){
      update(rig,holder,true);
      for(let i=0;i<2;i++){
        const shoe=legs[i].localToWorld(feet[i].set(0,-soles[i],.046)).sub(middle);
        shoe.y=Math.max(0,shoe.y);
      }
      frame.setPosition(middle);
      return matrix.copy(holder.matrixWorld).invert().multiply(frame);
    },
  };
}

const noPick=()=>undefined;
const defines={PLANTED_SHOES:1};

export function CharacterShadow({rig,deck=false}:{rig:Rig;deck?:boolean}){
  const night=useGarden(s=>s.timeOfDay==='night');
  const projection=useMemo(()=>walkingShadow(rig,night,deck),[rig,night,deck]);
  const mesh=useRef<Mesh>(null);
  // Run after the path and the hands have been evaluated for this frame.
  useFrame(()=>{
    const plane=mesh.current;
    if(!plane?.parent)return;
    plane.matrix.copy(projection.update(plane.parent));
    plane.matrixWorldNeedsUpdate=true;
  },-2);
  return <mesh ref={mesh} matrixAutoUpdate={false} raycast={noPick} renderOrder={-1} name="walking-shadow">
    <planeGeometry args={deck?[1.2,1.2]:[4.6,3.4]}/>
    <shaderMaterial key={String(night)+String(deck)} defines={defines} uniforms={projection.uniforms}
      transparent depthWrite={false} vertexShader={shadowVertex} fragmentShader={shadowFragment}/>
  </mesh>;
}
