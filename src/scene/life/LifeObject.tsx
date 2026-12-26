import {useLayoutEffect} from 'react';
import type {Mesh,MeshStandardMaterial,BufferGeometry} from 'three';

export function LifeObject({model}:{model:Mesh<BufferGeometry,MeshStandardMaterial>}){
  useLayoutEffect(()=>()=>{model.geometry.dispose();model.material.dispose();},[model]);
  return <primitive object={model} dispose={null} receiveShadow/>;
}
