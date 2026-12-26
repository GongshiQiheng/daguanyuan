import type {GardenSeason} from './seasonMaterials';
import {useEffect,useMemo,useRef} from 'react';
import {useGLTF} from '@react-three/drei';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {Manifest} from '../data/types';
import {useGarden} from '../state/store';
import {useCourt} from '../repertory/court';
import {gateBeds} from './gateBeds';
import {curvedPetals} from './courtPetals';
import {finishLeafMaterial} from './leafMaterial';
const gardenFlowers={summer:['iris','peony','lotus','chrysanthemum','orchid'],spring:['iris','peony','orchid'],autumn:['chrysanthemum']};

/** Local 3D perennial groups use the same transforms as the editable master. */
export default function SunwenPlanting({manifest,season='summer'}:{manifest:Manifest;season?:GardenSeason}){
 if(season==='winter')return null;
 return <FlowerBeds manifest={manifest} kinds={gardenFlowers[season]}/>;
}
function FlowerBeds({manifest,kinds}:{manifest:Manifest;kinds:string[]}){
 const quality=useGarden(s=>s.qualityLevel),selected=useGarden(s=>s.selectedPlaceId);
 const gate=useCourt(s=>s.cast?.score.set==='gate'&&s.cast.shot.placeId==='yihongyuan');
 const beds=useMemo(()=>gateBeds(manifest,gate),[manifest,gate]);
 const {invalidate,gl}=useThree();
 const loaded=useGLTF(gardenFlowers.summer.map(name=>import.meta.env.BASE_URL+`models/vegetation/${name}.glb`));
 const dummy=useMemo(()=>new THREE.Object3D(),[]),projected=useMemo(()=>new THREE.Vector3(),[]),last=useRef(new THREE.Matrix4());
 const meshes=useMemo(()=>manifest.sunwenPlanting?.length?loaded.flatMap((model,index)=>{
  model.scene.updateMatrixWorld(true);const result:THREE.InstancedMesh[]=[];
  model.scene.traverse(object=>{
   if(!(object instanceof THREE.Mesh))return;
   const geometry=object.geometry.clone().applyMatrix4(object.matrixWorld);
   const source=Array.isArray(object.material)?object.material:[object.material];
   const materials=source.map(material=>{const m=material.clone();m.side=THREE.DoubleSide;return m});
   const material=materials.length===1?materials[0]:materials;
   const petals=material instanceof THREE.MeshStandardMaterial&&/^sunwen_(white|iris|lotus|pink|pink_light)$/.test(material.name)?curvedPetals(geometry):null;
   if(material instanceof THREE.MeshStandardMaterial&&/^sunwen_leaf/.test(material.name)){
    material.color.multiply(new THREE.Color(.52,.67,.39));finishLeafMaterial(material,.24);
   }
   function add(g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],close?:boolean){
    const mesh=new THREE.InstancedMesh(g,m,380);
    mesh.userData.kind=gardenFlowers.summer[index];mesh.userData.close=close;
    mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=true;
    result.push(mesh);
   }
   add(geometry,material,petals?false:undefined);
   if(petals&&material instanceof THREE.MeshStandardMaterial){
    const close=material.clone();close.vertexColors=true;close.roughness=.89;
    add(petals,close,true);
   }
  });return result;
 }):[],[loaded,manifest]);
 useEffect(()=>{last.current.elements.fill(0);gl.shadowMap.needsUpdate=true;invalidate()},[meshes,selected,quality,beds,invalidate,kinds,gl]);
 useEffect(()=>()=>{for(const mesh of meshes){mesh.geometry.dispose();for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.dispose();mesh.dispose()}},[meshes]);
 useFrame(({camera})=>{
  if(last.current.equals(camera.matrixWorld))return;last.current.copy(camera.matrixWorld);
  const plants=beds.map(p=>{
   dummy.position.fromArray(p.position);projected.copy(dummy.position).project(camera);
   return {p,d:camera.position.distanceTo(dummy.position),visible:projected.z>-1&&projected.z<1&&Math.abs(projected.x)<1.2&&Math.abs(projected.y)<1.2};
  }).filter(({p,d,visible})=>kinds.includes(p.kind)&&visible&&d<420).sort((a,b)=>Number(b.p.placeId===selected)-Number(a.p.placeId===selected)||a.d-b.d).slice(0,quality==='high'?380:180);
  for(const mesh of meshes){
   let count=0;
   for(const {p,d} of plants){
    if(p.kind!==mesh.userData.kind)continue;
    if(mesh.userData.close!==undefined&&mesh.userData.close!==(d<(quality==='high'?22:14)))continue;
    dummy.position.fromArray(p.position);dummy.rotation.set(0,p.rotation,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();
    mesh.setMatrixAt(count++,dummy.matrix);
   }
   mesh.visible=count>0;mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
  }
 });
 return <group>{meshes.map(mesh=><primitive key={mesh.uuid} object={mesh}/>)}</group>;
}
