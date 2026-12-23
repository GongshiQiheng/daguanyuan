import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {Vec3} from '../data/types';
import {applySeasonSurface} from './seasonMaterials';

/** Filigree additions to the two street-facing, three-cane windows. Dimensions
 * follow dress_hall/frame in blender/sunwen_architecture.py and the delivered
 * glass-paper faces. Keep the existing frames, stems and shallow relief. */
export function bambooCarving() {
 const points:number[]=[],colors:number[]=[];
 const jade=new THREE.Color('#376c5b'),sage=new THREE.Color('#6d875b'),dark=new THREE.Color('#263e39'),brass=new THREE.Color('#a48242');
 type Pair=[number,number];
 const vertex=([x,y]:Pair,z:number,c:THREE.Color,k:number)=>{
  points.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k);
 };
 function stroke(a:Pair,b:Pair,width:number,color:THREE.Color,z:number,leaf=false){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
  const at=(t:number,side:number):Pair=>{
   const w=leaf?width*Math.sin(Math.PI*t)*(.87+.38*t):width;
   const bend=leaf?.08*l*Math.sin(Math.PI*t):0;
   return [a[0]+dx*t-dy/l*(w*side+bend),a[1]+dy*t+dx/l*(w*side+bend)];
  };
  const segments=leaf?6:1;
  for(let j=0;j<segments;j++){
   const t=j/segments,u=(j+1)/segments;
   const a=at(t,-1),b=at(u,-1),c=at(u,1),d=at(t,1);
   if(!leaf||j<segments-1){
    vertex(a,z,color,.72);vertex(b,z,color,.87);vertex(c,z,color,1.18);
   }
   if(!leaf||j>0){
    vertex(c,z,color,1.18);vertex(d,z,color,1.05);vertex(a,z,color,.72);
   }
  }
 }
 let seed=2913;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const center of [-4.4,4.4]){
  const add=(x:number,y:number):Pair=>[center+x,2.425+y];
  for(const sign of [-1,1]){
   stroke(add(-1.27,sign*1.075),add(1.27,sign*1.075),.012,dark,-3.433);
   stroke(add(sign*1.27,-1.075),add(sign*1.27,1.075),.012,dark,-3.432);
   for(const top of [-1,1]){
    const key=[[.97,1.072],[.97,.958],[1.167,.958],[1.167,.835],[1.067,.835],[1.067,1.015],[1.267,1.015]];
    for(let j=1;j<key.length;j++){
     const a=key[j-1],b=key[j];
     stroke(add(sign*a[0],top*a[1]),add(sign*b[0],top*b[1]),.013,brass,-3.425);
    }
   }
  }
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const rootX=i*.712,rootY=j*.635;
   stroke(add(rootX-.083,rootY-.025),add(rootX+.071,rootY-.025),.007,brass,-3.348);
   const spray=(x:number,y:number,sign:number,spread:number)=>{
    const base=add(x,y);
    const incline=(rng()-.55)*.98,end=rng()<.51?1:2;
    for(let k=rng()<.6?-2:-1;k<=end;k++){
     const angle=incline+k*.52+(rng()-.5)*.26;
     const length=spread*(.69+.48*rng());
     const tip=add(THREE.MathUtils.clamp(x+sign*length*Math.cos(angle),-1.235,1.235),
      THREE.MathUtils.clamp(y+length*Math.sin(angle)-.053,-1.032,1.032));
     stroke(base,tip,.015+rng()*.012,rng()>.48?sage:jade,-3.358+.001*k,true);
    }
   };
   const rightLength=i===1?.29:.39;
   spray(rootX+rightLength,rootY+rightLength*.48,1,i===1?.21:.275);
   const x=rootX-.15-.14*rng(),y=rootY+.16+.21*rng();
   stroke(add(rootX+.06*j,rootY),add(x,y),.009,jade,-3.353);
   spray(x,y,-1,.20+rng()*.105);
   if(i!==1&&j!==1)spray(rootX+.16,rootY+.08,-1,.165);
  }
 }
 return {points:new Float32Array(points),colors:new Float32Array(colors)};
}

// Four shallow court beds in config/sunwen.landscape.json, converted from
// Blender XY to courtyard-local XZ. Keep the fifth (rear) bed on its hillside.
export const frontBeds=[
 [-7.5,7.5,3.8,3.2,.30],[-6.5,2.4,4,2.5,-.25],[8.3,3.1,3.8,3.5,-.25],[8.9,10.1,3.1,1.1,.1],
];
export function bambooSoil(){
 const positions:number[]=[],colors:number[]=[],faces:number[]=[];
 const count=48;
 for(const [x,z,w,d,yaw] of frontBeds){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const offset=positions.length/3;
  positions.push(x,.17,z);colors.push(.084,.097,.042);
  const rows=[.22,.42,.62,.78,.88,.94,1.06];
  for(const [i,r] of rows.entries())for(let j=0;j<count;j++){
   const a=j*Math.PI*2/count,seed=x+j*3.25+i*8.69;
   const radius=r+.017*Math.sin(seed);
   const u=radius*w*Math.cos(a),v=radius*d*Math.sin(a);
   // Original planting roots are 9 cm above the continuous court terrain.
   const height=(r>1?.063:r>=.94?.145:.17)+Math.sin(seed*18)*.009;
   positions.push(x+u*c-v*s,height,z-u*s-v*c);
   const value=.068+.032*Math.sin(seed*6.8)+.022*Math.cos(a*3);
   colors.push(value,value*(.92+r*.44),value*.48);
   const k=offset+1+i*count+j,next=offset+1+i*count+(j+1)%count;
   if(!i)faces.push(offset,k,next);
   else faces.push(k-count,k,next,k-count,next,next-count);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.setIndex(faces);geometry.computeVertexNormals();
 return geometry;
}

export default function BambooWindows({origin}:{origin:Vec3}) {
 const carving=useMemo(bambooCarving,[]);
 const soil=useMemo(bambooSoil,[]);
 useEffect(()=>()=>soil.dispose(),[soil]);
 return <group position={origin}>
 <mesh name="潇湘馆 · 竹节镶叶窗" receiveShadow castShadow>
  <bufferGeometry onUpdate={g=>g.computeVertexNormals()}>
   <bufferAttribute attach="attributes-position" args={[carving.points,3]}/>
   <bufferAttribute attach="attributes-color" args={[carving.colors,3]}/>
  </bufferGeometry>
  <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={.7} metalness={.08}/>
 </mesh>
 <mesh geometry={soil} name="潇湘馆 · 苔畦" receiveShadow>
  <meshStandardMaterial name="garden_moss" vertexColors roughness={.96} onUpdate={m=>{
   if(!m.userData.seasonFinished){applySeasonSurface(m);m.userData.seasonFinished=true;}
  }}/>
 </mesh>
 </group>;
}
