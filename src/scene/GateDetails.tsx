import {useEffect,useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {DoubleSide,MeshStandardMaterial} from 'three';
import type {Manifest} from '../data/types';
import {useGarden} from '../state/store';
import {gateGeometry,processionGeometry} from './gateGeometry';
import {liveShot,useCourt} from '../repertory/court';
import {arrivalLights,arrivalSide,grottoLantern,processionLight} from './arrivalLights';
import {Glow} from './Lamplight';
import {gatePots} from './gateSurfaces';
import {gardenSeason} from './seasonMaterials';

const halos=arrivalLights.flatMap(z=>[-arrivalSide,arrivalSide].map(x=>[x,1.747,z-137,.95]));
halos.push([grottoLantern[0],grottoLantern[1],grottoLantern[2]-137,.84]);

// The celadon bowls, branches and carved screen share a single batch.
// Keep the bowl glaze separate from the dry bark and the folded leaves.
function entranceMaterial(){
  const m=new MeshStandardMaterial({vertexColors:true,roughness:.88,side:DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.entranceSeason=gardenSeason;
    shader.vertexShader='varying vec3 vEntrance;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'vEntrance=transformed;\n#include <project_vertex>');
    shader.fragmentShader='varying vec3 vEntrance;\nuniform float entranceSeason;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
float high=vEntrance.y+.15;
vec2 localPot=vec2(abs(vEntrance.x)-4.65,vEntrance.z-13.2);
float micro=1.-smoothstep(.011,.059,length(fwidth(vEntrance)));
float grain=sin(dot(vEntrance,vec3(58.,22.,34.)))*sin(dot(vEntrance,vec3(31.,58.,-65.)));
if(vEntrance.z<17.){
 if(high<1.05){
  float kiln=sin(dot(vEntrance,vec3(2.,11.,5.))+.72*grain);
  float glaze=smoothstep(.23,.27,high);
  roughnessFactor=mix(.86,.34+.07*kiln,glaze);
  float flute=cos(12.*atan(localPot.y,localPot.x));
  float lip=1.-smoothstep(.01,.088,abs(high-.908));
  diffuseColor.rgb*=.63+.28*glaze+.09*micro*grain+.1*kiln+.088*flute-.33*lip;
 }else if(high<1.83){
  float bark=sin(localPot.x*87.+3.2*high+localPot.y*33.)+.39*grain;
  diffuseColor.rgb*=.74+.18*micro*bark;
 }else{
  diffuseColor.rgb*=.87+.13*micro*grain;
  if(entranceSeason>.5&&entranceSeason<1.5)diffuseColor.rgb*=vec3(1.08,1.1,.93);
 }
}else{
 float veins=sin(vEntrance.x*4.17+vEntrance.y*.79+.48*grain);
 diffuseColor.rgb*=.84+.08*veins+.15*grain*micro;
}
`).replace('#include <normal_fragment_begin>',`
#include <normal_fragment_begin>
if(entranceSeason>2.5){
 float upward=max(0.,inverseTransformDirection(normal,viewMatrix).y);
 float snow=smoothstep(.49,.98,upward+.14*grain);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.71,.78),snow*.71);
}
`);
  };
  m.customProgramCacheKey=()=>'entrance-celadon';
  return m;
}

export default function GateDetails({manifest,low}:{manifest:Manifest;low:boolean}){
  const autumn=useGarden(s=>s.season==='autumn');
  const arrival=useCourt(s=>liveShot(s)?.sceneId==='original80.018.guide');
  const lanterns=useMemo(()=>arrival?processionGeometry(low):null,[arrival,low]);
  const gl=useThree(s=>s.gl);
  const invalidate=useThree(s=>s.invalidate);
  const material=useMemo(entranceMaterial,[]);
  const {geometry,evergreen}=useMemo(()=>gateGeometry(low),[low]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>()=>material.dispose(),[material]);
  const gate=manifest.places.find(p=>p.id==='daguanyuan_gate');
  useLayoutEffect(()=>{
    if(!lanterns||!gate)return;
    processionLight.value=1;invalidate();
    return ()=>{processionLight.value=0;lanterns.dispose();invalidate()};
  },[lanterns,gate,invalidate]);
  useLayoutEffect(()=>{
    if(!gate)return;
    gatePots.value=1;
    gl.shadowMap.needsUpdate=true;invalidate();
    return ()=>{gatePots.value=0;gl.shadowMap.needsUpdate=true;invalidate()};
  },[gate,gl,geometry,invalidate]);
  if(!gate)return null;
  return <group position={gate.position}>
   <mesh name="entrance-screen-stone" material={material} castShadow receiveShadow>
    <primitive object={geometry} attach="geometry" drawRange-count={autumn?Infinity:evergreen}/>
   </mesh>
   {lanterns&&<mesh name="第十八回 · 演绎迎驾灯" geometry={lanterns}>
    <meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide}/>
   </mesh>}
   {lanterns&&<Glow places={halos} ground={0} local/>}
  </group>;
}
