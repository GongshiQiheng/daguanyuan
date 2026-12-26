import {applySeasonSurface} from './seasonMaterials.ts';
import {gardenInk,type GardenInk} from './gardenInk.ts';
import {weatherRock} from './stonePatina.ts';
import {walk} from './trailFloor.ts';
import {
  BatchedMesh, BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Group, MeshStandardMaterial,
  DoubleSide, Vector3, type Object3D,
} from 'three';

export type RockLayer='overview'|'detail'|'arrival';
export const screenOrigin=[0,0,111] as const;

// The eleven ridges in spatial_world.py form a screen behind the gate.
// Work in metres relative to qujingtongyou, with +Z towards the visitor.
// A lobe specifies centre, radii, optional lateral and depth lean per metre.
// These are an interpretation of chapter 17, not a surveyed rock garden.
type Lobe=[number,number,number,number,number,number,number?,number?];
type Bank={stone:Lobe[];carve:Lobe[];pitch:number};
const mouth:Bank={
 pitch:.119,
 stone:[
  // West jamb, uneven lintel, east jamb and the crease behind it.
  [-5.27,1.23,-.62,1.29,1.62,1.74,.26],[-4.68,2.11,-.68,.69,1.25,1.11,.13],
  [-4.39,2.68,-.65,.77,.52,1.12,.23],[-3.42,2.81,-1.03,1.24,.63,1.08,.38],
  [-3.78,3.27,-1.34,.68,.48,.71,.12],[-2.7,2.4,-1.17,.94,.57,.98,.14],
  [-1.76,1.31,-1.71,1.13,1.87,1.45,.04],[-1.17,2.73,-1.64,1.37,.79,.9,.37],
  [-1.58,.53,-.83,.84,.8,.78,.51],[-1.89,.22,-.39,.48,.35,.39,-.33],
  [-.48,1.08,-1.52,1.03,1.46,1.38,-.23],[-.06,.46,-.5,.77,.91,.74,.08],
  // A tilted shoulder of loose stone to frame the path at right.
  [.61,1.18,-.16,1.02,1.56,1.03,.21,-.28],[.68,2.15,-.16,.65,.9,.93,.33],
  [.37,.28,.64,.52,.55,.68,.12],[.9,.78,1.29,.79,1.18,1.06,.26,-.26],
  [1.79,1.71,1.51,.88,1.48,1.03,.22,-.22],[1.37,1.23,2.08,1.05,.88,.77,.47],
  [1.73,.36,2.42,1.19,.72,1.42,-.17],[1.32,.31,3.24,.69,.61,.71,.22],
  [2.31,1.32,.21,1.28,1.87,1.62,-.13],[2.78,.23,1.98,1.04,.51,1.12],
  [1.27,.68,-1.34,.93,1.16,.93,.2],
 ],
 carve:[
  [-3.34,.21,-.93,1.19,2.17,3.6,.009],[-3.74,1.61,-.83,.56,.54,1.17,.22],
  [-3.05,1.84,-.9,.41,.51,1.34,.36],[-3.51,2.97,-1,.31,.18,1.52,.78],
  [-4.9,1.77,-.96,.3,.49,2.38,.24],[-2.08,1.67,-1.83,.32,.47,2.14,-.12],
  [-1.78,.98,-.11,.52,.41,.31,.76],[-.27,1.71,-.77,.44,.2,.83,.29],
  [-.34,1.08,-.04,.63,.26,.34,-.29],[.73,1.49,.47,.37,.58,.84,.46],
  [.64,2.52,.09,.28,.24,1.2,.13],[1.28,.73,1.94,1.2,.35,.49,.26],
  [1.9,2.32,1.44,1.1,.33,.25,.19],[2.14,.96,2.56,.32,.2,.82,.66],
 ],
};
// The place model's taller, narrower crest rises behind the foreground.
const peak:Bank={
 pitch:.175,
 stone:[
  [-.95,1.66,-3.13,.85,2.17,1.17,-.03],[-.91,3.54,-3.17,.81,1.26,.91,.41],
  [.05,2.65,-3.13,.93,2.48,.85,-.11],[.14,4.67,-3.34,.54,1.06,.81,-.18],
  [1.26,1.04,-3.44,1.52,1.59,1.28,.24],[1.87,3.89,-3.03,.69,2.29,1.21,-.16],
  [1.34,5.39,-3.11,.74,.87,.78,.48],[.88,4.05,-3.09,1.16,.57,.89,-.26],
  [2.5,2.87,-2.74,.86,2.15,.84,.28],[3.33,4.05,-2.96,.74,1.24,.91,-.28],
  [3.65,3,-2.84,.64,.71,.72],[3.54,.91,-3.2,1.12,1.27,1.26],
  [4.62,1.85,-2.92,.71,2.33,1.12,.14],[4.32,3.42,-3,.72,.44,.72],
  [5.01,.37,-3.28,.68,.81,1.24],
 ],
 carve:[
  [-.66,2.28,-3.42,.48,.66,1.72,.34],[.9,2.84,-3,.58,1.04,1.98,.17],
  [1.15,4.8,-3,.48,.38,1.61,.69],[2.29,4.23,-3,.4,.72,1.6,.11],
  [3.37,2.11,-3,.81,.94,1.78,.39],[2.64,1.61,-3,.39,.42,1.67,.22],
  [2.98,3.48,-3,.28,.42,1.64,.05],[4.8,1.28,-3,.42,.56,1.71,-.19],
 ],
};
const ridges:Bank[]=[
 {pitch:.252,stone:[
  [-13,1.19,-1,2.68,1.55,2.43,.25],[-12.74,.22,.55,2.33,.63,1.18],
  [-11.48,1.31,-3.34,2.68,1.74,2.27,-.45],[-10.28,2.74,-3.93,1.82,2.46,2.29,.22,-.13],
  [-9.79,1.49,-.04,1.92,1.92,2.38,.16],[-8.52,.65,-3.21,1.51,1.04,1.85],
  [-7.28,1.27,-.53,2.29,1.72,1.86,.64],[-6.68,1.75,.43,1.52,1.1,1.63,-.19],
  [-5.28,.39,1.45,1.36,.77,1.17],[-8.32,1.99,-3.45,.92,1.42,1.18,.14],
 ],carve:[
  [-10.59,2.48,-4.04,.68,.86,2.71,-.41],[-7.91,.95,.18,.64,.75,2.78,.36],
  [-12.18,1.7,.72,1.45,.43,.91,-.29],[-10.07,3.16,-2.19,.58,.56,1.05,.15],
 ]},
 {pitch:.253,stone:[
  [3.68,1.24,.37,1.59,1.65,1.66,-.28],[4.91,2.35,-.18,1.65,2.86,2.23,-.34],
  [5.98,3.08,-.82,1.17,1.79,2.01,.25],[7.61,1.1,-1.86,1.46,1.58,2.15],
  [7.02,1.45,-4.21,1.71,1.78,1.82,.35],[9.26,1.32,-1.87,1.59,1.82,1.74,.12],
  [10.92,.71,.47,1.88,1.27,1.74,-.25],[12.47,1.45,.72,1.94,1.63,1.9,-.48],
  [13.36,1.09,-1.04,1.62,1.5,2.18],[13.85,.56,1.43,1.26,1.09,1.26],
 ],carve:[
  [5.08,2.54,.2,.62,.93,2.8,.32],[6,1.03,.3,.86,.38,1.56,.27],
  [8.34,1.76,-2,.47,.83,2.4,.34],[12.83,1.62,1,.75,.67,2.03,-.21],
 ]},
];

type Surface={pos:number[];color:number[];index:number[]};
function surface():Surface{return {pos:[],color:[],index:[]}}
function vertex(s:Surface,x:number,y:number,z:number,r:number,g:number,b:number){
 s.color.push(r,g,b);return s.pos.push(x,y,z)/3-1;
}
function geometry(s:Surface){
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute(s.pos,3));
 g.setAttribute('color',new Float32BufferAttribute(s.color,3));
 g.setIndex(s.index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const sq=(x:number)=>x*x;
function union(a:number,b:number,width:number){
 return Math.min(a,b)-sq(Math.max(0,width-Math.abs(a-b)))*.25/width;
}
const edges=[0,1,2,3,4,5,6,7,0,2,1,3,4,6,5,7,0,4,1,5,2,6,3,7];

// Erode the thinner spur when diagonally opposite corners touch without
// a supporting edge. Otherwise two tunnels can share a non-manifold seam.
function groundStone(field:Float32Array,nx:number,ny:number,step:number,floor:number){
 const row=nx*ny,size=field.length;
 const directions=[1,-1,nx,-nx,row,-row];
 const pending=new Int32Array(size),grounded=new Uint8Array(size);
 let count=0;
 for(let n=0;n<size;n++)if(field[n]<0)pending[count++]=n;
 for(let changed=true;changed;){
  changed=false;
  for(let i=0;i<count;i++){
   const n=pending[i];if(field[n]>=0)continue;
   for(let j=0;j<6;j++){
    const a=directions[j&~1],b=directions[(j+2)%6],other=n+a+b;
    if(field[other]>=0||field[n+a]<0||field[n+b]<0)continue;
    field[field[n]>field[other]?n:other]=step*.14;
    changed=true;
    if(field[n]>=0)break;
   }
  }
 }
 // Flood up from the soil. An undercut must not leave floating chips.
 let end=0;
 for(let i=0;i<count;i++){
  const n=pending[i];
  if(field[n]<0&&Math.floor(n%row/nx)*step+floor<.03){
   pending[end++]=n;grounded[n]=1;
  }
 }
 for(let i=0;i<end;i++){
  const n=pending[i];
  for(let j=0;j<6;j++){
   const q=n+directions[j];
   if(!grounded[q]&&field[q]<0){pending[end++]=q;grounded[q]=1}
  }
 }
 for(let i=0;i<size;i++)if(field[i]<0&&!grounded[i])field[i]=step;
 for(let i=0;i<end;i++){
  const n=pending[i]+1;
  if(field[n]>=0&&field[n+1]<0&&field[n+nx]<0&&field[n-nx]<0&&field[n+row]<0&&field[n-row]<0)field[n]=-step;
 }
}
// Surface nets over a compact signed field per ridge. Each occupied cell
// contributes a single vertex, shared by both sides of every adjoining quad.
// This also rounds the recesses and leaves proper surfaces inside the holes.
function bankMesh(out:Surface,bank:Bank,low:boolean){
 const step=bank.pitch*(low?1.47:1.077),pad=.25+step*2;
 let left=Infinity,back=Infinity,right=-Infinity,front=-Infinity,top=0;
 for(const [x,y,z,a,b,c,dx=0,dz=0] of bank.stone){
  const u=a+Math.abs(dx*b)+pad,v=c+Math.abs(dz*b)+pad;
  left=Math.min(left,x-u);right=Math.max(right,x+u);back=Math.min(back,z-v);front=Math.max(front,z+v);top=Math.max(top,y+b+pad);
 }
 const floor=-.43-step,nx=Math.ceil((right-left)/step)+1,ny=Math.ceil((top-floor)/step)+1,nz=Math.ceil((front-back)/step)+1;
 const rows=nx*ny,size=rows*nz,field=new Float32Array(size).fill(1);
 for(const subtract of [false,true]){
  for(const [x,y,z,a,b,c,dx=0,dz=0] of subtract?bank.carve:bank.stone){
   const r=Math.min(a,b,c),width=Math.min(.23,r*.45),extra=width+step*1.4;
   const u=a+Math.abs(dx*b),v=c+Math.abs(dz*b);
   const minZ=Math.max(0,Math.floor((z-v-extra-back)/step)),maxZ=Math.min(nz-1,Math.ceil((z+v+extra-back)/step));
   const minY=Math.max(0,Math.floor((y-b-extra-floor)/step)),maxY=Math.min(ny-1,Math.ceil((y+b+extra-floor)/step));
   const minX=Math.max(0,Math.floor((x-u-extra-left)/step)),maxX=Math.min(nx-1,Math.ceil((x+u+extra-left)/step));
   for(let k=minZ;k<=maxZ;k++)for(let j=minY;j<=maxY;j++){
    const Y=floor+j*step-y,Z=(back+k*step-z-dz*Y)/c;
    const side=sq(Y/b)+sq(Z),offset=dx*Y+x;
    let n=k*rows+j*nx+minX;
    for(let i=minX;i<=maxX;i++,n++){
     const d=(Math.sqrt(side+sq((left+i*step-offset)/a))-1)*r;
     field[n]=subtract?-union(-field[n],d,width):union(field[n],d,width);
    }
   }
  }
 }
 // Inclined beds of limestone, runnels and pockets. The visitors have
 // yet to decide the name. The face of the stone stays unlettered.
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++){
  const y=floor+j*step,z=back+k*step;
  let n=k*rows+j*nx;
  for(let i=0;i<nx;i++,n++){
   if(field[n]>.24)continue;
   const x=left+i*step,fold=x+.39*z+.31*Math.sin(1.84*y+z*1.17)+.17*y;
   const fall=y+.22*x+.07*Math.sin(3.4*z+1.75*x);
   const run=Math.sin(5.4*fold)*Math.cos(3.6*z-1.7*y);
   const bed=Math.sin(8.3*fall+.48*run);
   const chisel=.08*run+.043*bed+.052*Math.sin(3.37*x+4.24*z+.32*y)+.024*Math.sin(12*fold+4*y)*Math.cos(9.2*z+3.6*y);
   // Taper the disturbance at the actual foot, ending under the paving.
   field[n]=Math.max(-.28-y,field[n]+chisel*clamp(3.6*(y+.25)));
  }
 }
 groundStone(field,nx,ny,step,floor);
 const offsets=[0,1,nx,nx+1,rows,rows+1,rows+nx,rows+nx+1];
 const cells=new Int32Array(size);
 const signs=new Uint8Array(8);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++){
  let n=k*rows+j*nx;
  for(let i=0;i<nx-1;i++,n++){
   let sum=0;
   for(let l=0;l<8;l++)sum+=signs[l]=Number(field[n+offsets[l]]<0);
   if(sum===0||sum===8)continue;
   let sx=0,sy=0,sz=0,count=0;
   for(let e=0;e<edges.length;e+=2){
    const q=edges[e],r=edges[e+1];
    if(signs[q]===signs[r])continue;
    const a=field[n+offsets[q]],b=field[n+offsets[r]],t=a/(a-b);
    sx+=(q&1)+t*((r&1)-(q&1));
    sy+=((q>>1)&1)+t*(((r>>1)&1)-((q>>1)&1));
    sz+=(q>>2)+t*((r>>2)-(q>>2));
    count++;
   }
   const x=left+(i+.032+.936*sx/count)*step,y=floor+(j+.032+.936*sy/count)*step,z=back+(k+.032+.936*sz/count)*step;
   const value=1.09+.12*Math.sin(2.9*x+3.2*z)*Math.cos(5*y+x)+.05*Math.sin(15*x+11*y);
   const moss=clamp(.24+.39*Math.sin(x*3.31+z*4.6+.43*y)+.37*Math.cos(6*y-2.01*z)-.3*y);
   // Soft ambient occlusion from the actual surrounding cells. Vertical
   // hollows and overhangs stay cool while the exposed crest catches light.
   const radius=Math.max(1,Math.round(.36/step)),span=radius*rows;
   const above=n+radius*nx;
   const cap=Number(field[above]<0)+Number(field[above+nx]<0);
   const cover=Number(field[above-radius]<0)+Number(field[above+radius]<0)
    +Number(field[above+span]<0)+Number(field[above-span]<0);
   const light=value*(1.07-.16*moss)*(1.-.075*cap-.048*cover);
   const a=cells[n]=vertex(out,x,y,z,light-.27*moss,light+.024,light-.41*moss);
   for(let axis=0;axis<3;axis++){
    if(signs[0]===signs[1<<axis])continue;
    const du=offsets[1<<((axis+1)%3)],dv=offsets[1<<((axis+2)%3)];
    const b=cells[n-du],c=cells[n-du-dv],d=cells[n-dv];
    if(signs[0])out.index.push(a,b,c,a,c,d);else out.index.push(a,d,c,a,c,b);
   }
  }
 }
}

function* carving(layer:RockLayer,low:boolean){
 const out=surface();
 const distant=layer==='arrival';
 for(const bank of layer==='detail'?[peak]:[mouth,...ridges]){
  // Same carved field, coarser spacing beyond the gate. The original
  // authored summit stays in the overview until the visitor reaches it.
  // Both pitches keep a sample in the soil. Coarser cells than .46 m
  // have no grounded sample and would erase the two flanking ridges.
  if(distant)bankMesh(out,{...bank,pitch:bank===mouth?(low?.344:.29):(low?.396:.36)},false);
  else bankMesh(out,bank,low);
  yield;
 }
 return geometry(out);
}

export function rockGeometry(layer:RockLayer,low:boolean){
 const job=carving(layer,low);
 let part=job.next();
 while(!part.done)part=job.next();
 return part.value;
}

// Build one ridge at a time while the normal overview remains visible.
// The handover only changes the live batch when all three are ready.
export function* arrivalScreen(target:Object3D,low:boolean){
 const rock=yield*carving('arrival',low);
 return showRockery(target,'arrival',low,rock);
}

// Use the same closed surface and pierced recesses for a single stone.
export function carvedRockGeometry(bank:Bank){
 const out=surface();
 bankMesh(out,bank,false);
 return geometry(out);
}

// The overview is a BatchedMesh built from model clones. Suppress just
// the triangles of the eleven-rock screen. Never change a cached GLB
// geometry, hide a whole garden-wide primitive or disturb its instances.
// The three delivery tiers have no limestone in the next 30 m to the north.
function maskScreen(batch:BatchedMesh){
 const ids=batch.userData.batchPlaceIds as (string|null)[]|undefined;
 const g=batch.geometry,index=g.index,p=g.getAttribute('position');
 if(!ids||!index||batch.material.name!=='limestone')return;
 const saved:number[]=[],matrix=new Matrix4();
 let first=index.count,last=0;
 for(const [instance,id] of ids.entries()){
  if(id!==null)continue;
  const range=batch.getGeometryRangeAt(batch.getGeometryIdAt(instance));
  if(!range)continue;
  const m=batch.getMatrixAt(instance,matrix).elements;
  const inScreen=(i:number)=>{
   const v=index.getX(i),x=p.getX(v),y=p.getY(v),z=p.getZ(v);
   const wz=m[2]*x+m[6]*y+m[10]*z+m[14];
   if(wz<102||wz>117)return false;
   return Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])<17;
  };
  const end=range.indexStart+range.indexCount;
  for(let i=range.indexStart;i<end;i+=3){
   if(!inScreen(i)||!inScreen(i+1)||!inScreen(i+2))continue;
   const a=index.getX(i);
   saved.push(i,index.getX(i+1),index.getX(i+2));
   first=Math.min(first,i);last=Math.max(last,i+3);
   index.setX(i+1,a);index.setX(i+2,a);
  }
 }
 if(!saved.length)return;
 const update=()=>{index.addUpdateRange(first,last-first);index.needsUpdate=true};
 update();
 return ()=>{
  for(let i=0;i<saved.length;i+=3){
   index.setX(saved[i]+1,saved[i+1]);index.setX(saved[i]+2,saved[i+2]);
  }
  update();
 };
}

export function showRockery(target:Object3D,layer:RockLayer,low:boolean,prepared?:BufferGeometry){
 const undo:(()=>void)[]=[];
 const group=new Group();
 const release=()=>{
  group.removeFromParent();
  for(const restore of undo.splice(0))restore();
  group.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose()}});
  group.clear();
 };
 try{
  target.traverse(o=>{
   if(layer!=='detail'&&o instanceof BatchedMesh){
    const restore=maskScreen(o);if(restore)undo.push(restore);
   }
   if(layer==='detail'&&o instanceof Mesh&&/^(Mobile_)?qujingtongyou_(limestone|gardenstone)(\.?\d+)?$/.test(o.name)){
    const visible=o.visible;
    o.visible=false;undo.push(()=>{o.visible=visible});
   }
  });
  if(undo.length){
   populate(group,layer,low,prepared);
   if(layer!=='detail')group.position.set(...screenOrigin);
   target.add(group);
  }else prepared?.dispose();
  return release;
 }catch(error){
  release();
  throw error;
 }
}

function populate(group:Group,layer:RockLayer,low:boolean,prepared?:BufferGeometry){
 group.name='Qujing · '+layer;group.userData.placeId='qujingtongyou';
 const add=(geometry:BufferGeometry,name:string,detail:boolean)=>{
  const material=new MeshStandardMaterial({name,vertexColors:true,side:DoubleSide,roughness:.94});
  if(detail){
   material.color.set('#aca99c');
   weatherRock(material,low);
  }
  if(name==='garden_thicket'){
   material.transparent=true;material.opacity=.86;material.depthWrite=false;material.forceSinglePass=true;
  }
  applySeasonSurface(material);
  const mesh=new Mesh(geometry,material);
  mesh.name='Qujing · '+name;mesh.receiveShadow=true;mesh.castShadow=!material.transparent&&(detail||!low);group.add(mesh);
 };
 const rock=prepared??rockGeometry(layer,low);
 add(rock,'gardenstone',true);
 if(layer==='arrival'){
  // Thin, overlapping culms behind the gate screen break up the distant
  // skyline. Keep the bend of the path clear for the closer dialogue.
  const plants=gardenInk(1818);
  const {stalk,blade,between}=plants;
  for(const [x,z,h] of [[-8.3,-4.9,6.3],[-5.87,-7.14,4.03],[-5.31,-7.54,4.29],
    [-3.86,-7.19,3.97],[-2.23,-5.88,4.45],[6.4,-4.36,5.21],[8.17,-5.37,5.77]]){
   for(let i=0;i<(low?3:5);i++){
    const root=new Vector3(x+between(-.73,.73),.035,z+between(-.57,.57));
    const end=root.clone().add(new Vector3(between(-.96,.96),h*between(.86,1.21),between(-.34,.34)));
    stalk('#485a32',root,end,.052,.014,4);
    for(let j=0;j<4;j++){
     const p=root.clone().lerp(end,.35+j*.201);
     const q=p.clone().add(new Vector3(between(-1.05,1.05),between(.16,.6),between(-.45,.45)));
     stalk('#596b3f',p,q,.028,.012,3);
     for(let k=0;k<(low?3:5);k++){
      const a=p.clone().lerp(q,.45+k*.136);
      const b=a.clone().add(new Vector3(between(-.61,.61),between(-.29,.14),between(-.47,.47)));
      blade(k%2?'#527040':'#729149',a,b,.085,.087,between(-.96,.96),.46,2);
     }
    }
   }
  }
  add(plants.bake(),'garden_fern',false);
  return;
 }
 const plants=undergrowth(rock,low,layer);
 if(layer==='overview'){
  add(thicket(plants,low),'garden_thicket',false);
  add(stones(low),'limestone',true);
  add(crossing(low),'paving',true);
 }
 add(plants.bake(),'garden_fern',false);
}

// A few fronds at the foot and narrow tendrils rooted in the rock itself.
// Both tiers reuse the same jamb, trailing lengths and stepping positions.
function fern(g:GardenInk,base:Vector3,size:number,low:boolean){
 const {blade,stalk,between}=g;
 for(let i=0;i<(low?4:6);i++){
  const a=2.4*i+between(-.41,.41),l=size*between(.67,1.04);
  const dx=Math.cos(a),dz=Math.sin(a),colour=i%3?'#618152':'#97a454';
  const reach=between(.46,.96)*l;
  const point=(t:number)=>base.clone().add(new Vector3(dx*reach*t,l*t*(1.23-.91*t)+(.76*l-reach)*t,dz*reach*t));
  let prev=base;
  const count=low?4:6;
  for(let j=1;j<=count;j++){
   const t=j/count,p=point(t);
   stalk('#76804a',prev,p,l*.008*(1.2-t),l*.008*(1.12-t),3);
   if(j>1){
    for(const s of [-1,1]){
     const w=s*.155*l*(1.2-t);
     blade(colour,p,point(t+.128).add(new Vector3(-dz*w,.051*l,dx*w)),l*(.035-.013*t),.029*l,.49*s,.52,2);
    }
   }
   prev=p;
  }
 }
}
function vine(g:GardenInk,root:Vector3,len:number,spread:number,low:boolean,overhang=0){
 const {stalk,blade,between}=g;
 const n=Math.max(3,Math.ceil(len/.077));
 let prev=root;
 const phase=root.x*3.31;
 for(let i=1;i<=n;i++){
  const t=i/n,sign=i%2?-1:1,r=.005*(1.24-.83*t);
  const depth=.103+.047*Math.cos(t*8)+overhang*Math.min(1.,t*4.5);
  const p=root.clone().add(new Vector3(spread*t+.042*Math.sin(phase+t*6),-len*t,depth));
  stalk('#68523b',prev,p,r,r*.91,low?3:4);
  const h=between(.063,.132)*(1.3-.6*t);
  const q=p.clone().add(new Vector3(sign*h*.94,between(-.115,-.031),between(-.022,.089)));
  blade(i%3===0?'#879953':i%3===1?'#3e6440':'#547d46',p,q,.31*h,.026,-sign*between(.76,1.41),.41,low?3:6);
  if(i%3===1){
   const tip=q.clone().add(new Vector3(sign*h*.74,-.046,.085));
   blade('#71905d',p,tip,.27*h,.028,sign*.93,.57,low?3:5);
  }
  prev=p;
 }
}
function grove(g:GardenInk,low:boolean){
 // A secondary group beyond the opening. The route bends to its right,
 // keeping the paving and the arrival path to the west unobstructed.
 const {between,blade,stalk}=g;
 for(const [x,z,h,bend] of [
  [-6.7,-5.1,3.65,-.47],[-6.55,-5.18,4.37,.2],[-6.36,-5.33,3.53,.92],
  [-7.68,-5.38,4.03,-.6],[-7.41,-5.51,3.55,.57],[-6.79,-5.34,4.29,.29],
  [-4.49,-9.67,3.19,-.11],[-3.54,-8.51,3.97,.19],[-3.26,-8.59,3.25,.87],
  [-2.64,-5.76,2.97,-.36],[-2.54,-5.98,3.78,.65],[-2.23,-5.88,4.45,-.37],
 ]){
  const at=(t:number)=>new Vector3(x+bend*t*t,.032+h*t,z+.345*t);
  const radius=between(.022,.041);
  for(let i=0;i<11;i++){
   const f=(i+1)/11,thick=(1-.71*f)*radius,p=at(f),joint=at(f-.006);
   stalk('#62794b',at(i/11),joint,thick+.002,thick,low?4:5,.89);
   stalk('#acb980',joint,p,thick*1.15,thick,low?4:5);
   if(i<2||i===3)continue;
   const sign=i%2?-1:1,span=between(.26,.72),q=p.clone().add(new Vector3(sign*span,span*.43,between(-.56,.62)));
   stalk('#748650',p,q,.009,.0024,3);
   const n=low?6:9;
   for(let j=0;j<n;j++){
    const base=p.clone().lerp(q,.24+.76*j/n),l=between(.139,.368);
    const end=base.clone().add(new Vector3(l*sign*between(.34,.98),l*between(-.86,.59),l*(j%2?-1:1)*between(.21,.87)));
    blade(['#365e45','#7e9658','#517447','#738b63'][j%4],base,end,.113*l,.236*l,between(-1.4,1.4),.54,2);
   }
  }
 }
}
function undergrowth(rock:BufferGeometry,low:boolean,layer:RockLayer){
 const g=gardenInk(layer==='overview'?1701:1702),p=rock.getAttribute('position');
 const attach=(x:number,y:number,z:number)=>{
  const root=new Vector3();
  let score=Infinity;
  for(let i=0;i<p.count;i++){
   const d=sq(p.getX(i)-x)+sq(p.getY(i)-y)+sq(p.getZ(i)-z)*.32;
   if(d<score){score=d;root.fromBufferAttribute(p,i)}
  }
  return root;
 };
 const trails=layer==='overview'?[
  [-4.12,2.69,.42,.77,.12],[-4.29,2.66,.42,1.14,.09],[-4.46,2.63,.54,.52,-.04],
  [-3.33,2.81,.26,.46,-.09],[-3.14,2.69,.3,.32,.08],[-2.95,2.68,.2,.56,-.09],
  [-2.34,2.09,.02,.42,.18,.13],[-1.83,2.75,-.55,.49,-.22,.22],
  // Measured clearance for the two convex lips on either side of the eye.
  [-.13,2.01,.05,.46,.08,.29],[.06,2.21,.3,.54,.14,.47],[.47,2.14,.76,.89,-.09,.07],
  [.55,2.24,.74,.58,.14],[1.41,2.44,2.23,.71,.08],[1.72,2.65,2.2,1.21,-.15],
  [-7.02,2.65,2.1,1.39,.17],[-6.87,2.58,2.1,.84,.25],[4.33,4.09,1.68,1.78,-.22],
 ]:[
  [.37,4.81,-2.32,1.23,-.27],[1.15,5.42,-2.28,1.59,.15],[1.29,5.46,-2.1,.74,.18],
  [3.51,4.32,-2.06,1.31,-.25],[3.67,4.2,-2.06,.83,-.15],[4.78,3.1,-2.12,1.5,.19],
 ];
 for(const [x,y,z,len,width,overhang] of trails)vine(g,attach(x,y,z),len,width,low,overhang);
 if(layer==='overview'){
  grove(g,low);

  for(const [x,z,r] of [
   [-4.29,.92,.55],[-4.35,1.37,.37],[-4.46,-.88,.41],[-2.33,-.17,.38],
   [-1.63,.013,.29],[-.58,.17,.39],[-.23,.54,.58],[.36,1.27,.34],
   [-4.27,-2.55,.45],[-4.77,-2.94,.58],[-4.62,-3.73,.37],[-2.54,-4.52,.72],
   [-2.67,-4.83,.6],[-3.63,-6.86,.55],[-5.31,-5.59,.58],[-6.42,-4.72,.66],
  ])fern(g,new Vector3(x,.065,z),r,low);
  for(const [x,y,z,r] of [[-.53,.58,.09,.36],[.03,1.09,.56,.41],[-4.02,1.42,.55,.33],[-2.64,2.07,.15,.39]]){
   fern(g,attach(x,y,z),r,low);
  }
 }
 return g;
}
function stones(low:boolean){
 const g=gardenInk(1714);
 // The planted ridge and low outliers break a direct view through the gate.
 for(const [x,z,r,h] of [
  [-6.21,-5.42,1.51,.66],[-5.67,-5.66,.94,.83],[-6.58,-5.35,.76,1.08],
  [-5.46,-5.08,.73,.42],[-6.56,-5.86,.69,1.23],[-5.49,-9.65,1.14,.74],
  [-6.13,-9.91,1.13,1.32],[-4.41,-9.07,1.08,.78],[-3.58,-8.39,.97,.65],[-2.43,-5.76,.63,.61],
  [-2.98,-6.99,.97,.62],[-2.07,-5.42,.53,.41],[-2.64,-4.83,.37,.31],
  [-4.48,1.44,.42,.4],[-2.25,-.32,.24,.18],[-.55,.21,.15,.14],[.26,1.45,.47,.33],
 ])g.stone('#cdd0be',x,.035,z,r,h,r*.72,g.between(-.7,.7),low?7:10);
 return g.bake();
}

// The soil is continuous with the original floor in trailFloor.ts. Only the
// bevels and raised, irregular footstones need a separate physical surface.
function crossing(low:boolean){
 const out=surface(),{between:b}=gardenInk(1752);
 for(const [x,z,r,depth] of walk){
  const n=low?10:16,turn=b(-.14,.14),slope=b(-.011,.011),tone=b(.86,1.12);
  const shape=Array.from({length:n},(_,i)=>{
   const angle=(i+b(-.19,.19))*Math.PI*2/n;
   const u=Math.cos(angle)*r*b(.82,1.07),v=Math.sin(angle)*depth*b(.88,1.02);
   return [u+v*turn,v+u*turn];
  });
  const h=.139+b(-.006,.012),start=out.pos.length/3;
  for(const [k,[radius,level,light]] of [[1.07,.067,.36],[1,h-.019,.62],[.87,h,.9],[.67,h+.003,1.14]].entries()){
   for(let i=0;i<n;i++){
    const [u,v]=shape[i],value=tone*light*b(.88,1.04);
    const p=vertex(out,x+radius*u,level+(u/r)*slope,z+radius*v,value*1.96,value*1.77,value*2.24);
    const q=i===n-1?p-n+1:p+1;
    if(k)out.index.push(p-n,p,q,p-n,q,q-n);
   }
  }
  const center=vertex(out,x,h+.004,z,tone*1.97,tone*1.86,tone*2.24);
  for(let i=0;i<n;i++)out.index.push(center,start+3*n+(i+1)%n,start+3*n+i);
 }
 return geometry(out);
}

function thicket(g:GardenInk,low:boolean){
 // Branches and small, separately lit leaves give a translucent second
 // layer behind the bamboo. No texture cards and no solid crown shell.
 const {stalk}=g,{between:b}=gardenInk(1703),leaves=surface();
 for(const [x,z,h] of [[-8,-5.04,2.15],[-7.8,-5.46,2.47],[-6.82,-5.03,2.79],
  [-5.36,-10.11,2.43],[-4.17,-9.54,2.15],[-2.92,-8.73,2.68],[-2.42,-7.61,1.96],
  [-5.29,-9.79,.86],[-4.54,-9.54,.95],[-3.53,-8.36,.82]]){
  const shrub=h<1;
  const base=new Vector3(x,.032,z),fork=base.clone().add(new Vector3(b(-.26,.26),h*.31,.19));
  stalk('#655340',base,fork,shrub?.026:.046,shrub?.017:.03,5);
  for(let j=0;j<(shrub?5:8);j++){
   const angle=j*2.4,l=shrub?b(.44,.7):b(.66,1.23),lx=l*Math.cos(angle),lz=l*Math.sin(angle);
   const knot=new Vector3(x+lx*.51,h*(.62-.046*j),z+lz*.51);
   const p=new Vector3(x+lx,h*(.94-.071*j),z+lz);
   stalk('#5e4d34',fork,knot,.021,.012,4);stalk('#74634c',knot,p,.013,.0045,4);
   const count=shrub?(low?3:6):(low?7:10);
   for(let i=0;i<count;i++){
    const dir=i*2.4+angle,scale=b(.35,.63);
    const root=knot.clone().lerp(p,.25+.75*i/count);
    const tip=root.clone().add(new Vector3(scale*Math.cos(dir),shrub?b(.03,.21):b(.08,.46),scale*Math.sin(dir)));
    stalk('#786342',root,tip,.006,.0017,3);
    const n=shrub?(low?8:11):(low?9:13);
    for(let k=0;k<n;k++){
     const d=dir+b(.42,1.57)*(k%2?1:-1),size=b(.137,.221)*(low?1.23:1);
     const u=Math.cos(d)*size,v=Math.sin(d)*size,w=size*b(-.51,.76);
     const a=root.clone().lerp(tip,b(.18,1)),t=b(.63,1.28)*(.86+.17*a.y);
     const r=b(.064,.16)*t,m=b(.203,.31)*t,f=b(.065,.12)*t;
     const index=vertex(leaves,a.x,a.y,a.z,r*.41,m*.47,f*.48);
     const curl=b(-.26,.26)*size,spread=b(.19,.37);
     for(const s of [-1,1])vertex(leaves,a.x+u*.42-s*v*spread,a.y+w*.45+s*curl+.015,a.z+v*.42+s*u*spread,r,m,f);
     vertex(leaves,a.x+u,a.y+w,a.z+v,r*1.55,m*1.26,f*1.13);
     leaves.index.push(index,index+1,index+2,index+1,index+3,index+2);
    }
   }
  }
 }
 return geometry(leaves);
}
