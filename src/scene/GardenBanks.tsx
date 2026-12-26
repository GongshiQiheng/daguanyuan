import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {applySeasonSurface} from './seasonMaterials';
import {weatherRock} from './stonePatina';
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
 [32,1.8,-102,1.07,4],[39,4.39,-105,1.17,0],[40,1.9,-103,1.23,2],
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
   const h=height*(j===0?1:.26+.49*random()),w=h*((slope?.46:.39)+.21*random());
   const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d*.71;
   const base=slope?Math.min(y,Math.max(-.18,(-100-pz)*.77)):y;
   const rise=slope?.53+.115*Math.sin(a*.86):.7;
   stone.push({position:[px,base+h*rise*.46,pz],scale:[w,h*rise,w*(.68+random()*.48)],
    rotation:a,tone:new THREE.Color('#d0d8da').lerp(new THREE.Color('#fff4de'),random()*.85)});
   if(slope&&j>2)continue;
   const f=.42+random()*.59;
   shrubs.push({position:[px+Math.min(.54,w*.76),base+.1+(slope?h*.17:0),pz+.23],scale:[f,f*.83,f*.72],
    rotation:a,tone:new THREE.Color('#354f38').lerp(new THREE.Color('#99ae54'),random()*.72)});
  }
 }
 return {stone,shrubs};
}
const groups=scatter();
export const bankFeet=[...bankTrees,...groups.stone.map(({position:[x,y,z],scale})=>({
 position:[x,y-.48*scale[1],z] as Vec3,scale,
}))];

// Five unequal courses share their corners. The broad ledge and off-axis
// crown keep rain and snow continuous on the same 80 triangles per rock.
export function bankRock(){
 const xyz=[0,-1,0],tint=[.48,.49,.44],faces:number[]=[];
 const levels=[[-.68,.76],[-.21,1.06],[.13,.93],[.57,.91],[.84,.56]];
 for(const [row,[height,width]] of levels.entries()){
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4+.14*Math.sin(2.7*height);
   const swell=.115*Math.cos(3*a+.72*height)+.083*Math.sin(2*a+1.21)+.041*Math.sin(5*a+4.23*height);
   const r=width*(1+swell),x=r*Math.cos(a),z=r*Math.sin(a);
   const y=height+.116*x+.044*Math.cos(2*a-height);
   xyz.push(x+.18*height,y,z-.086*height);
   const shade=.83+.235*y+swell*.3;
   tint.push(shade,shade+.013,shade*.97);
   const l=1+row*8+i,next=1+row*8+(i+1)%8;
   if(row)faces.push(l-8,l,next-8,next-8,l,next);
   else faces.push(0,l,next);
   if(row===4)faces.push(l,41,next);
  }
 }
 xyz.push(.28,.99,-.12);tint.push(1.08,1.09,1.02);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
 g.setIndex(faces);g.computeVertexNormals();
 return g;
}

// Layer low sprays around the rock instead of drawing a solid green polyhedron.
// All shrubs still use one draw, with darker centres and gently drooping tips.
export function bankShrub(){
 const points:number[]=[],colors:number[]=[],faces:number[]=[];
 for(let j=0;j<16;j++){
  const turn=j*2.39996,dx=Math.cos(turn),dz=Math.sin(turn),level=j/15;
  const radius=(.98-.51*level)*(.92+.13*Math.cos(j*3.77));
  const h=.25+.62*level+.09*Math.sin(j*3.71),w=.34-.15*level;
  const offset=points.length/3;
  const point=(r:number,y:number,side:number,tone:number)=>{
   points.push(r*dx-side*dz,y,r*dz+side*dx);
   colors.push(tone*.95,tone,tone*.84);
  };
  point(0,-.22+.6*level,0,.23);
  point(radius*.59,h-.09,w,.57+.21*level);
  point(radius*.63,h,0,.74+.25*level);
  point(radius*.61,h-.14,-w,.49+.26*level);
  point(radius,h-.26+.2*level,0,.94+.16*level);
  for(const i of [0,1,2,0,2,3,1,4,2,2,4,3])faces.push(offset+i);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.setIndex(faces);geometry.computeVertexNormals();
 return geometry;
}

function cloud(points:Form[],rock:boolean){
 const geometry=rock?bankRock():bankShrub();
 const material=new THREE.MeshStandardMaterial({name:rock?'gardenstone':'garden_shrub',vertexColors:true,roughness:.92});
 if(rock)weatherRock(material);
 else material.side=THREE.DoubleSide;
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
