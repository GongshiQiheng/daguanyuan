import {useLayoutEffect,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {cageAt} from './stageActions';
import type {StageShot as Shot} from './stagePhase';

const brass='#d3a35c',wood='#91472b',red='#9f382e',feather='#777264';
function Bars({w,d,n,front=false}:{w:number;d:number;n:number;front?:boolean}){
  const bars=useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(()=>{
    if(!bars.current)return;
    const matrix=new THREE.Matrix4();
    for(let i=0;i<n;i++){
      const a=(i/(n-1)-.5);
      matrix.makeTranslation(w*a,front?.079:.133,d*a);
      bars.current.setMatrixAt(i,matrix);
    }
    bars.current.instanceMatrix.needsUpdate=true;
    bars.current.computeBoundingSphere();
  },[w,d,n,front]);
  return <instancedMesh ref={bars} args={[undefined,undefined,n]}>
    <cylinderGeometry args={[.0026,.0023,front?.157:.267,6]}/><meshStandardMaterial color={brass}/>
  </instancedMesh>;
}

function Finch({bird}:{bird:RefObject<THREE.Group|null>}){
  return <group ref={bird} name="freed-finch">
    <mesh scale={[.054,.042,.039]} rotation-z={.331}><sphereGeometry args={[1,15,10]}/><meshStandardMaterial color="#e1c595"/></mesh>
    <mesh position={[.041,.038,0]}><sphereGeometry args={[.032,14,11]}/><meshStandardMaterial color="#7b6b58"/></mesh>
    <mesh position={[.043,.057,0]} scale={[.023,.017,.023]}><sphereGeometry args={[1,9,8]}/><meshStandardMaterial color="#fdf2d8"/></mesh>
    <mesh position={[.076,.035,0]} rotation-z={-Math.PI/2}><coneGeometry args={[.01,.023,6]}/><meshStandardMaterial color="#be7738"/></mesh>
    <mesh position={[-.067,-.003,0]} rotation-z={1.413} scale={[1,1,1.7]}><coneGeometry args={[.013,.093,5]}/><meshStandardMaterial color="#534537"/></mesh>
    {[-1,1].map(s=><group key={s}>
      <mesh position={[.057,.042,s*.022]}><sphereGeometry args={[.006,8,7]}/><meshStandardMaterial color="#221d1a"/></mesh>
      <group name={s===1?'near-wing':'far-wing'} position={[-.004,.011,.019*s]}>
        <mesh scale={[.033,.012,.066]} position={[-.012,0,.055*s]} rotation-y={-.325*s}><sphereGeometry args={[1,14,10]}/><meshStandardMaterial color={feather}/></mesh>
        <mesh scale={[.019,.008,.05]} position={[-.042,.001,.094*s]} rotation-y={-.526*s}><sphereGeometry args={[1,11,7]}/><meshStandardMaterial color="#4e483d"/></mesh>
      </group>
    </group>)}
  </group>;
}

/** A small portable stage. Only the caption and paragraph index are textual
 * evidence. Lattice, roof profile and opening mechanism are stage design. */
export function BirdCage({score,phase}:Shot){
  const cage=useRef<THREE.Group>(null),bird=useRef<THREE.Group>(null);
  const gate=useRef<THREE.Group>(null),roof=useRef<THREE.Group>(null),side=useRef<THREE.Group>(null);
  const floor=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!cage.current||!bird.current||!gate.current||!roof.current||!floor.current||!side.current)return;
    const t=phase.current;
    const {center,bird:pos,open,flight,dismantle:k}=cageAt(score,t);
    cage.current.position.fromArray(center);
    gate.current.position.y=.011+.154*open;
    side.current.scale.y=1-.679*k;
    roof.current.position.y=.269-.147*k;
    floor.current.rotation.z=.282*k;
    floor.current.position.x=-.028*k;
    bird.current.position.fromArray(pos);
    bird.current.visible=flight<1;
    bird.current.rotation.y=flight>0?-.967*(1-flight):.224;
    bird.current.rotation.z=flight>0?.121+.299*flight:.043*Math.sin(45*t);
    for(const s of [-1,1]){
      const w=bird.current.getObjectByName(s===1?'near-wing':'far-wing')!;
      w.rotation.x=s*(flight>0?.97*Math.sin(flight*67):.494);
      w.rotation.y=s*(flight>0?-.052:-1.09);
    }
  });
  return <>
    <group name="finch-stage" ref={cage}>
      <group ref={floor}>
        <mesh castShadow><boxGeometry args={[.376,.034,.265]}/><meshStandardMaterial color={wood}/></mesh>
        <mesh position-y={.019}><boxGeometry args={[.357,.012,.25]}/><meshStandardMaterial color={brass}/></mesh>
        <mesh position={[0,.057,.023]} rotation-z={Math.PI/2}><cylinderGeometry args={[.008,.008,.327,7]}/><meshStandardMaterial color={wood}/></mesh>
      </group>
      <group ref={side}>
        <group position-z={-.118}><Bars w={.321} d={0} n={11}/></group>
        {[-1,1].map(s=><group key={s} position-x={.168*s}>
          <Bars w={0} d={.233} n={8}/>
          {[-1,1].map(d=><mesh key={d} position={[0,.133,.118*d]}><cylinderGeometry args={[.008,.009,.267,8]}/><meshStandardMaterial color={red}/></mesh>)}
        </group>)}
        <group position-z={.117} ref={gate}>
          <Bars w={.31} d={0} n={10} front/>
          { [0,.146].map(y=><mesh key={y} position-y={y}><boxGeometry args={[.328,.01,.008]}/><meshStandardMaterial color={wood}/></mesh>)}
          <mesh position={[-.104,.059,.005]}><torusGeometry args={[.016,.003,5,13]}/><meshStandardMaterial color={brass}/></mesh>
        </group>
      </group>
      <group ref={roof}>
        <mesh><boxGeometry args={[.379,.023,.287]}/><meshStandardMaterial color={red}/></mesh>
        <mesh position-y={.018}><boxGeometry args={[.416,.013,.305]}/><meshStandardMaterial color={brass}/></mesh>
        <mesh position-y={.052} rotation-y={Math.PI*.25} scale={[1,1,.73]}><cylinderGeometry args={[.131,.288,.063,4]}/><meshStandardMaterial color="#356658"/></mesh>
        <mesh position-y={.09}><boxGeometry args={[.199,.016,.139]}/><meshStandardMaterial color={red}/></mesh>
        <mesh position-y={.125}><torusGeometry args={[.045,.006,6,24]}/><meshStandardMaterial color={brass} metalness={.19}/></mesh>
        {[-1,1].map(s=><group position={[s*.191,0,.141]} key={s}>
          <mesh position-y={-.025}><sphereGeometry args={[.017,9,6]}/><meshStandardMaterial color={brass}/></mesh>
          <mesh position-y={-.053}><cylinderGeometry args={[.006,.014,.049,8]}/><meshStandardMaterial color={red}/></mesh>
        </group>)}
      </group>
    </group>
    <Finch bird={bird}/>
  </>;
}
