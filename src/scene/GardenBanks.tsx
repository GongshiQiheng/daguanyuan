import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {applySeasonSurface} from './seasonMaterials';
import type {Vec3} from '../data/types';

// Staged beds on the two grass courts, the river edges and below Tubi hill.
// Base heights sampled against the delivered ground. Leave the ceremonial
// axis, paving, sightline through the archway and route graph untouched.
export const bankTrees: {position:Vec3;scale:Vec3;rotation:number;species:number}[]=[
 // x, y, z, width, species
 [-32,.075,12,1.42,4],[-27,.075,10,1.02,2],[-20.5,.075,21.7,1.08,5],
 [-31,.075,23,1.02,1],[-34.5,.075,19,1.23,0],
 [32.5,.075,18.8,1.20,5],[29,.075,11,1.03,2],[21.5,.075,21.2,1.03,0],
 [42,.25,7,1.45,4],[42,.19,15,1.08,0],[-43,.09,4,1.51,4],
 [-43,.12,17,1.32,0],[-40,.42,25,1.65,4],
 [13,4.70,-105,1.15,2],[20,3.70,-104,1.07,0],[28,3.77,-104,1.20,2],
 [32,1.99,-102,1.07,4],[39,4.56,-105,1.17,0],[45,3.52,-104,1.23,2],
].map(([x,y,z,r,species],i)=>({position:[x,y,z],scale:[r,r*1.11,r],rotation:i*2.39996,species}));

type Form={position:Vec3;scale:Vec3;rotation:number;tone:THREE.Color};
const beds=[
 // Raised, clustered rocks under trees with low spreading outliers.
 [-31,.08,12,2.6],[-25,.08,15,1.9],[-21,.08,21.8,1.7],[-32,.08,21,2.25],
 [21,.08,20,2.26],[25,.08,18,1.05],[31,.08,16,2.1],[32,.08,21,1.82],
 [28,.08,11,1.4],[33,.08,9,1.25],
 // Smaller wet stones along the planted edges.
 [-43,.10,14,1.3],[-44,.05,7,1.65],[-43,.09,2,1.19],[-44,.03,-3,1.33],
 [44,.06,12,1.32],[44,.06,8,1.38],[44,.06,3,1.7],[44,.06,-2,1.35],
 [44,.06,-5,1.24],[44,.06,-10,1.46],[44,.06,-18,1.74],
 // Hide the sharp section between the coarse hill and water meshes.
 [10,.08,-104,4.55],[15,.04,-103.2,4.8],[19,.02,-102.6,4.25],[23,.02,-102,4.6],
 [26.4,.02,-101.8,3.92],[31,1,-101.6,3.23],[36,1,-101.6,2.4],[40,1,-101.4,2.6],
];
function scatter(){
 const stone:Form[]=[],shrubs:Form[]=[];
 let seed=821734;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const [x,y,z,height] of beds){
  const slope=z< -90,spread=slope?3.1:2.1;
  for(let j=0;j<7;j++){
   const a=j*2.39996+x,d=j===0?0:spread*(.55+.48*random());
   const h=height*(j===0?1:.26+.49*random()),w=h*(.37+.19*random());
   const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d*.71;
   stone.push({position:[px,y+h*.32,pz],scale:[w,h*.67,w*(.72+random()*.42)],
    rotation:a,tone:new THREE.Color('#7c8980').lerp(new THREE.Color('#bebaa3'),random()*.85)});
   if(slope&&j>2)continue;
   const f=.42+random()*.59;
   shrubs.push({position:[px+.54,y+.11+(slope?h*.35:0),pz+.3],scale:[f,f*.83,f*.72],
    rotation:a,tone:new THREE.Color('#354f38').lerp(new THREE.Color('#99ae54'),random()*.72)});
  }
 }
 return {stone,shrubs};
}
const groups=scatter();

function cloud(points:Form[],rock:boolean){
 const geometry=new THREE.IcosahedronGeometry(1,rock?1:0),xyz=geometry.attributes.position;
 const tint=[];
 for(let i=0;i<xyz.count;i++){
  const x=xyz.getX(i),y=xyz.getY(i),z=xyz.getZ(i);
  const ripple=Math.sin(x*6.3+y*4.9+z*9.3)*.17+Math.sin(z*4.3-y*6.9)*.14;
  const bulge=1+ripple+(rock?.18*Math.sin(7*y):0);
  xyz.setXYZ(i,x*bulge+y*.26,y+ripple*.17,z*bulge);
  const v=.74+.25*y+ripple*.27;
  tint.push(v,rock?v+.026:v,v*.96);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
 geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({name:rock?'gardenstone':'garden_shrub',vertexColors:true,roughness:.92});
 applySeasonSurface(material);
 const mesh=new THREE.InstancedMesh(geometry,material,points.length);
 mesh.name=rock?'岸石与叠石':'石畔灌丛';
 const pose=new THREE.Object3D();
 for(const [i,p] of points.entries()){
  pose.position.fromArray(p.position);pose.scale.fromArray(p.scale);pose.rotation.y=p.rotation;
  pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,p.tone);
 }
 mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.computeBoundingSphere();
 return mesh;
}

export default function GardenBanks(){
 const meshes=useMemo(()=>[cloud(groups.stone,true),cloud(groups.shrubs,false)],[]);
 useEffect(()=>()=>{for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}},[meshes]);
 return <>{meshes.map(mesh=><primitive key={mesh.uuid} object={mesh}/>)}</>;
}
