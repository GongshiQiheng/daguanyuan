import {MoonTears} from './FestivalProps';
import {PulseProps} from './PulseProps';
import {isPulse} from './pulse';
import {viewResources} from './viewResources';
import {bangleAt,promise} from './household';
import {useLayoutEffect, useMemo, useRef, type RefObject} from 'react';
import {useGLTF} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {cloneActorRig,disposeActorRig} from './actorRig';
import type {RepertoryActor} from './data';
import {propState,type Performance} from './director';
import {useStageResource, actorURL} from './resources';
import {drapeSeated,foldedLegs,holdsVolume,seatDrop,sits} from './movement';
import {rigOf} from './rig';
import {costume} from './staging';
import {bedSeat,inSedan,lyingDown} from './blocking';
import {prepareRider} from './riding';
import {floorPose,kneeFrame,prepareFolds} from './floorPose';
import {BoundVolume,RoundFan} from './Props';
import {actorPhase,poseActor} from './poseActor';
import {actorShadow,shadowVertex,shadowFragment} from './actorShadow';
import {prepareFootwork} from './footwork';
import {waterLevel} from '../scene/waterGeometry';

// Measured against the folded robes. Keep the front edge behind the
// fingers hanging beside the knees, including during the banquet laugh.
export const actorStool={
  z:-.131,y:.429,
  seat:[.205,.192,.086,20] as const,
  spacing:.113,
  leg:[.029,.021,.4,8] as const,
  // Jia Lan's seated cuffs fall below the top of an adult stool.
  scale:(id:string)=>id==='jialan'?.655:1,
};

export function ArticulatedActor({score,actor,phase,still,anchor}: {
  score: Performance;actor: RepertoryActor;phase: RefObject<number>;still: boolean;anchor?:THREE.Matrix4;
}) {
  const url = actorURL(costume(score.scene,score.beat.id,actor.id),score.detail);
  const src = useGLTF(url, import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,src,'actor');
  const handles=useMemo(viewResources,[src]);
  useLayoutEffect(()=>handles.dispose,[handles]);
  const seated=sits(score,actor);
  const stoolScale=actorStool.scale(actor.id);
  const drop=foldedLegs(score,actor);
  const mode=floorPose(score,actor.id);
  const rider=score.set==='crossing'&&actor.id==='xuepan';
  const {model,dispose,folds} = useMemo(()=>{
    const model=cloneActorRig(src);
    handles.prepare(model);
    const folds=mode?prepareFolds(model,actor.id,mode):undefined;
    const dispose=rider?prepareRider(model):folds?.dispose??(drop?drapeSeated(model,actor.id,drop):undefined);
    return {model,dispose,folds};
  },[src,drop,actor.id,mode,rider,handles,anchor]);
  useLayoutEffect(()=>()=>{dispose?.();disposeActorRig(model)},[model,dispose]);
  // A courtyard keeps a static shadow atlas for the architecture. Never
  // bake a moving actor's first pose into a later frame.
  const rig = useMemo(()=>rigOf(model,actor.id,!anchor),[model,actor.id,anchor]);
  useLayoutEffect(()=>prepareFootwork(rig,score,actor),[rig,score,actor]);
  const holder = useRef<THREE.Group>(null);
  const book = useRef<THREE.Group>(null), fan = useRef<THREE.Group>(null);
  const bangle=useRef<THREE.Group>(null);
  const variation = actorPhase(actor.id);
  const shadow=useRef<THREE.Mesh>(null);
  const local=useMemo(()=>anchor?actorShadow(anchor,score.night,score.set==='gate'):null,[anchor,score]);
  const update = () => {
    const t=phase.current;
    folds?.update(score.beat.id,t);
    if(shadow.current&&mode&&!local)shadow.current.position.y=kneeFrame(mode,score.beat.id,t).drop+.013;
    if (holder.current) poseActor(rig,holder.current,score,actor,t,still,variation,book.current,fan.current,
      anchor?waterLevel-anchor.elements[13]:undefined);
    // poseActor resets the complete root transform on every seek. Solve
    // hands, gaze, cloth and feet locally before translating the whole rig.
    if(anchor&&holder.current&&local){
      holder.current.applyMatrix4(anchor);
      local.update(rig,holder.current);
      if(shadow.current){
        shadow.current.position.copy(local.middle);
        shadow.current.visible=holder.current.visible;
      }
    }
    if(bangle.current&&holder.current){
      const {center,angle}=bangleAt(rig.rightForearm,score.beat.id,t);
      bangle.current.position.copy(holder.current.worldToLocal(center));
      bangle.current.quaternion.copy(holder.current.quaternion).invert().multiply(angle);
    }
  };
  useLayoutEffect(update);
  useFrame(update,-2);
  const reading=holdsVolume(score,actor);
  return <><group ref={holder} name={'player-'+actor.id}>
    <primitive object={model} dispose={null}/>
    {score.id==='original80.076.flute/tears'&&actor.id==='jiamu'&&<MoonTears head={rig.head} phase={phase}/>}
    {isPulse(score.id)&&actor.id==='qingwen'&&<PulseProps hand={rig.rightHand} phase={phase}/> }
    {score.scene.id===promise&&actor.id==='wangxifeng'&&<group ref={bangle} name="golden-bangle">
      <mesh castShadow><torusGeometry args={[.049,.0068,9,40]}/><meshStandardMaterial color="#edac47" emissive="#714809" roughness={.266} metalness={.33}/></mesh>
      {[-1,1].map(side=><mesh key={side} position-z={side*.0053}><torusGeometry args={[.049,.0026,6,38]}/><meshStandardMaterial color="#ffdc85" emissive="#8e4e18" roughness={.326}/></mesh>)}
      <mesh position-y={.049} scale={[1.62,1.07,1]}><octahedronGeometry args={[.011,1]}/><meshStandardMaterial color="#ffd56c" roughness={.356}/></mesh>
    </group>}
    {seated&&!bedSeat(score,actor.id)&&!inSedan(score)&&!['wall','peach','bamboo'].includes(score.set)&&<group position={[0,seatDrop,actorStool.z*stoolScale]} scale={stoolScale} name="seat">
      <mesh position-y={actorStool.y}><cylinderGeometry args={actorStool.seat}/><meshStandardMaterial color="#783f2b"/></mesh>
      {[-1,1].map(x=>[-1,1].map(z=><mesh key={x+'-'+z} position={[x*actorStool.spacing,actorStool.leg[2]/2,z*actorStool.spacing]}><cylinderGeometry args={actorStool.leg}/><meshStandardMaterial color="#562d21"/></mesh>))}
    </group>}
    {reading && <group ref={book}><BoundVolume phase={phase} painted={score.id==='garden.morning/leaf'}/></group>}
    {actor.id === 'baochai' && propState(score,0).fan && <group ref={fan}><RoundFan/></group>}
    {!local&&<mesh ref={shadow} visible={!rider&&!lyingDown(score,actor.id)&&!inSedan(score)} rotation={[-Math.PI/2,0,0]} position={[0,drop+.013,0]} scale={[.52,.36,1]}>
      <circleGeometry args={[1,32]}/>
      <shaderMaterial transparent depthWrite={false} vertexShader={'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'}
        fragmentShader={'varying vec2 p; void main(){gl_FragColor=vec4(.052,.035,.025,.57*pow(1.-smoothstep(.08,1.,length(p)),1.8));}'}/>
    </mesh>}
  </group>
    {local&&<mesh ref={shadow} rotation-x={-Math.PI/2} renderOrder={-1} name={'shadow-'+actor.id}>
      <planeGeometry args={[3.9,3.21]}/>
      <shaderMaterial transparent depthWrite={false} uniforms={local.uniforms}
        vertexShader={shadowVertex} fragmentShader={shadowFragment}/>
    </mesh>}
  </>;
}
