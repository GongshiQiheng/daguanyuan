import {useEffect,useMemo} from 'react';
import {DoubleSide} from 'three';
import type {Manifest} from '../data/types';
import {useGarden} from '../state/store';
import {gateGeometry} from './gateGeometry';

export default function GateDetails({manifest,low}:{manifest:Manifest;low:boolean}){
  const autumn=useGarden(s=>s.season==='autumn');
  const {geometry,evergreen}=useMemo(()=>gateGeometry(low),[low]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  const gate=manifest.places.find(p=>p.id==='daguanyuan_gate');
  if(!gate)return null;
  return <mesh name="entrance-screen-stone" position={gate.position} receiveShadow>
    <primitive object={geometry} attach="geometry" drawRange-count={autumn?Infinity:evergreen}/>
    <meshStandardMaterial vertexColors roughness={.88} side={DoubleSide}/>
  </mesh>;
}
