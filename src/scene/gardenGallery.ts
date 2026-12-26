import {BufferAttribute,BufferGeometry} from 'three';
import {hillSteps} from './gardenSlope';

// World X/Z. The two approaches outside the waterside hall follow the six
// ouleft / ouright gallery edges. The hall already owns the central span.
// Dimensions from spatial_world.py and reference_world.covered_walk.
export const galleryApproaches=[
 [39,-57,50,-57],[50,-57,61,-63],[61,-63,71,-63],
 [87,-63,95,-63],[95,-63,103,-56],[103,-56,109,-56],
];
const restored=new WeakMap<BufferGeometry,BufferGeometry>();

// Only the position-only delivery tier lost the timber gallery between the
// remaining piles and roof tiles. Keep the authored GLB reusable and return a
// single indexed buffer so the scene retains the same number of draw calls.
export function completeGallery(source:BufferGeometry){
 const cached=restored.get(source);
 if(cached)return cached;
 const position=source.getAttribute('position'),index=source.index;
 if(!index||Object.keys(source.attributes).length!==1||position?.count!==31288||index.count!==43491)return source;
 const xyz:number[]=[],faces:number[]=[];
 const offset=position.count;
 for(const [x,z,x1,z1] of galleryApproaches){
  const length=Math.hypot(x1-x,z1-z),dx=(x1-x)/length,dz=(z1-z)/length;
  const at=(u:number,y:number,v:number)=>{
   xyz.push(x+dx*u-dz*v,y,z+dz*u+dx*v);
   return offset+xyz.length/3-1;
  };
  const quad=(a:number,b:number,c:number,d:number)=>faces.push(a,b,c,a,c,d);
  const beam=(a:number,b:number,y:number,h:number,v:number,w:number)=>{
   const i=at(a,y,v-w);
   at(b,y,v-w);at(b,y,v+w);at(a,y,v+w);
   at(a,h,v-w);at(b,h,v-w);at(b,h,v+w);at(a,h,v+w);
   quad(i,i+1,i+2,i+3);quad(i+4,i+7,i+6,i+5);
   for(let j=0;j<4;j++){
    const l=i+j,r=i+(j+1)%4;
    quad(l,l+4,r+4,r);
   }
  };
  const column=(u:number,v:number,r:number,n:number)=>{
   const start=offset+xyz.length/3;
   for(let i=0;i<n;i++){
    const t=2*Math.PI*i/n,d=u+r*Math.cos(t),q=v+r*Math.sin(t);
    const a=at(d,1.02,q);
    at(d,3.94,q);
    const b=i+1===n?start:a+2;
    quad(a,a+1,b+1,b);
   }
  };
  // The lower-resolution source retains the plinths and the pitched roofs
  // but loses all six walkable decks, most uprights and the two hand rails.
  beam(0,length,.91,1.09,0,1.075);
  beam(-.02,length,3.89,4.16,0,1.073);
  const bays=Math.max(2,Math.floor(length/3)),balusters=Math.max(2,Math.floor(length/.95));
  for(const side of [-1,1]){
   for(let j=0;j<=bays;j++)column(length*j/bays,.925*side,.11,7);
   const edge=1.075*side;
   for(const y of [1.23,1.8])beam(0,length,y-.052,y+.052,edge,.052);
   for(let i=0;i<=balusters;i++){
    const u=length*i/balusters;
    beam(u-.047,u+.047,1.06,1.82,edge,.047);
   }
  }
 }
 const retained=hillSteps(position,index,xyz,faces);
 const vertices=new Float32Array(position.array.length+xyz.length);
 vertices.set(position.array);vertices.set(xyz,position.array.length);
 const indices=new Uint16Array(retained.length+faces.length);
 indices.set(retained);indices.set(faces,retained.length);
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new BufferAttribute(vertices,3));
 geometry.setIndex(new BufferAttribute(indices,1));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 restored.set(source,geometry);
 return geometry;
}
