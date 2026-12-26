import {BufferGeometry,Float32BufferAttribute,type Mesh} from 'three';

// Parameters of farm(), reeds_house() and the thatched hall in
// blender/refined_modules.py, in local garden coordinates. The two overview
// exports preserve thin bundles and reeds but lose the broad roof triangles.
// Reuse the positions from the detailed halls in the original draw batch.
type Hall=[x:number,z:number,width:number,depth:number,height:number];
const farm:Hall[]=[[0,-7,13,6,2.8],[-10,-10,5.5,4,2.1],[10,-10,5.5,4,2.1]];
const lodge:Hall[]=[[0,-5,17,7,2.8]];
const fitted=new WeakSet<BufferGeometry>();

// The reused tall window modules break through the two shorter side roofs.
// Scale just the tops of the timber and paper panels below their own roof
// plane. The feet, thresholds and passage through each doorway stay fixed.
export function fitRusticWindows(mesh:Mesh){
 const halls=mesh.name.includes('daoxiangcun')?farm:mesh.name.includes('luxuean')?lodge:null;
 const g=mesh.geometry;
 if(!halls||fitted.has(g))return;
 fitted.add(g);
 const p=g.getAttribute('position');
 if(!p)return;
 let changed=false;
 for(const [cx,cz,width,depth,height] of halls){
  const run=depth*.5+1.325,front=cz+depth*.5;
  const ceiling=height+.94+2.25*(1.-(depth*.5+.24)/run)-.045;
  const top=halls===farm?4.58:4.31;
  const scale=(ceiling-2.7)/(top-2.7);
  for(let i=0;i<p.count;i++){
   const y=p.getY(i);
   if(y<=2.7||Math.abs(p.getZ(i)-front)>.24||Math.abs(p.getX(i)-cx)>width*.5+.1)continue;
   p.setY(i,2.7+(y-2.7)*scale);
   changed=true;
  }
 }
 if(changed){
  p.needsUpdate=true;
  if(g.boundingBox)g.computeBoundingBox();
  if(g.boundingSphere)g.computeBoundingSphere();
 }
}

export function completeThatch(mesh:Mesh):BufferGeometry{
 const original=mesh.geometry;
 const halls=mesh.name.includes('daoxiangcun')?farm:mesh.name.includes('luxuean')?lodge:null;
 const position=original.getAttribute('position'),index=original.index;
 if(!halls||!index||!position||Object.keys(original.attributes).length!==1)return original;
 // If a subsequent export already contains full sheets, retain it untouched.
 for(let i=0;i+2<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  const x=position.getX(a),z=position.getZ(a);
  const area=(position.getX(b)-x)*(position.getZ(c)-z)-(position.getZ(b)-z)*(position.getX(c)-x);
  if(Math.abs(area)>2)return original;
 }
 const points=Array.from(position.array),faces=Array.from(index.array);
 for(const [x,z,width,depth,height] of halls){
  const i=points.length/3,half=width*.5+.15,run=depth*.5+1.325,eave=height+.94,peak=eave+2.25;
  points.push(x-half-1,eave,z+run,x+half+1,eave,z+run,x+half,peak,z,x-half,peak,z,
   x-half-1,eave,z-run,x+half+1,eave,z-run);
  faces.push(i,i+1,i+2,i,i+2,i+3,i+3,i+2,i+5,i+3,i+5,i+4);
 }
 const result=new BufferGeometry();
 result.setAttribute('position',new Float32BufferAttribute(points,3));
 result.setIndex(faces);
 return result;
}
