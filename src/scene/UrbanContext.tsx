import GardenHorizon from './GardenHorizon';
import {useEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {placements,model} from '../../config/urban-instances-fast.json';
import {cityCulling,urbanBlock} from './urbanVisibility';

/** Keep every authored placement. Submit just the instances that can
 * contribute to this view, and to a pending shadow-map update. */
export default function UrbanContext(){
  const gltf=useGLTF(import.meta.env.BASE_URL+model);
  const {scene,refresh}=useMemo(()=>{
    const group=new THREE.Group();group.name='宁荣府邸与京城街坊';
    const transforms:Record<string,number[][]>=placements;
    const types=new Map<string,Parameters<typeof urbanBlock>[0]>();
    gltf.scene.updateMatrixWorld(true);
    const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),position=new THREE.Vector3(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    const leafMatrix=new THREE.Matrix4().makeScale(.57,.57,.57).setPosition(0,2.13,0);
    const leafColor=new THREE.Color(.56,.69,.59);
    gltf.scene.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||Array.isArray(object.material))return;
      const kind=object.userData.urbanPrototype,rows=transforms[kind];if(!rows?.length)return;
      const mesh=new THREE.InstancedMesh(object.geometry,object.material,rows.length);
      mesh.name=object.name;mesh.userData.urbanContext=true;mesh.userData.urbanRole=object.material.userData.urbanRole;
      mesh.userData.urbanPrototype=kind;
      const foliage=kind==='tree'&&['leaf','lightleaf'].includes(mesh.userData.urbanRole);
      const basis=foliage?leafMatrix.clone().multiply(object.matrixWorld):object.matrixWorld;
      const parts=types.get(kind)??[];
      const shared=parts.find(p=>p.basis.equals(basis));
      if(shared)mesh.instanceMatrix=shared.mesh.instanceMatrix;
      else rows.forEach((row,i)=>{
        position.fromArray(row);scale.fromArray(row,4);rotation.setFromAxisAngle(up,row[3]);
        matrix.compose(position,rotation,scale).multiply(basis);mesh.setMatrixAt(i,matrix);
      });
      if(foliage){
        if(shared?.mesh.instanceColor)mesh.instanceColor=shared.mesh.instanceColor;
        else for(let i=0;i<rows.length;i++)mesh.setColorAt(i,leafColor);
      }
      mesh.castShadow=!['paving','courtstone','water'].includes(mesh.userData.urbanRole);mesh.receiveShadow=true;
      // Broad-phase bounds stay valid when an orbit changes the active prefix.
      mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
      parts.push({mesh,basis});types.set(kind,parts);
    });
    const blocks=Array.from(types,([kind,parts])=>urbanBlock(parts,transforms[kind]));
    return {scene:group,refresh:cityCulling(blocks)};
  },[gltf]);
  useFrame(({camera,gl,scene:world})=>{
    const shadows=gl.shadowMap.enabled&&(gl.shadowMap.autoUpdate||gl.shadowMap.needsUpdate);
    refresh(camera,shadows?world.getObjectByName('garden-sun'):undefined);
  });
  useEffect(()=>()=>{scene.traverse(object=>{if(object instanceof THREE.InstancedMesh)object.dispose()})},[scene]);
  return <><GardenHorizon/><primitive object={scene}/></>;
}
