import * as T from 'three';
import {clamp,ease,mix} from './staging';
import {hemSweep} from './mossSlip';

type Mode='plead'|'appeal'|'trip'|'squat'|'net'|'slip'|'stone';
type Key={drop:number;lean:number};
type Frame={i:number;f:number};
type Ring=[number,number]; // height and forward distance in metres

// The servant's trousers contain the thighs, cuffs and shoes in one draw.
// Each row describes the same six cloth rings, ankle to hip, through the
// descent. The last three bow poses keep the shins planted in that position.
const sections:Ring[][]=[
 [[.233,0],[.313,0],[.379,0],[.459,0],[.526,0],[.656,0]],
 [[.227,.083],[.266,.151],[.318,.168],[.371,.127],[.42,.075],[.539,0]],
 [[.187,.087],[.177,.162],[.217,.216],[.29,.203],[.342,.138],[.422,0]],
 [[.115,.061],[.085,.14],[.121,.202],[.206,.213],[.256,.145],[.305,0]],
 [[.069,.018],[.069,.103],[.088,.168],[.148,.203],[.193,.139],[.187,0]],
];

function shinShape(step:number,drop:number,ankle:Ring){
 const rings=sections[step].map(([y,z],i):Ring=>[y-Math.max(0,drop-.469)*clamp((i-2)/3),z]);
 const profile=rings.map(([y,z],i)=>{
  const [ya,za]=rings[i-1]??ankle,[yb,zb]=rings[i+1]??[y-.013,z-.043];
  const dy=yb-ya,dz=zb-za,length=Math.hypot(dy,dz);
  return {y,z,ny:-dz/length,nz:dy/length};
 });
 return (v:T.Vector3)=>{
  // Rotate the cloth section along the centreline. Gather material at the
  // back of the bent knee instead of letting the inner surfaces invert.
  const ring=profile[v.y<.27?0:v.y<.35?1:v.y<.42?2:v.y<.49?3:v.y<.59?4:5];
  const seat=ring===profile[5]?step/4:0;
  const radius=v.z*(1-(v.z<0?.47:.095)*step/4)*(1-.41*seat);
  v.x*=1-.165*seat;
  v.y=Math.max(.003,ring.y+ring.ny*radius);
  v.z=ring.z+ring.nz*radius+.023*seat;
 };
}

function footShape(points:T.Vector3[],mode:Mode,step:number,drop:number){
 const bend=2.234*step/4;
 const c=Math.cos(bend),s=Math.sin(bend);
 let bottom=Infinity;
 for(const {y,z} of points)if(y<.18)bottom=Math.min(bottom,c*(y-.066)-s*z);
 // Find contact on the actual shoe. The supporting vertex moves from
 // the sole to the tip as the heel rises.
 const y0=.003-bottom,z0=-(mode==='plead'?.129*step/4:.088*(step/4)**2);
 const shin=mode==='plead'?shinShape(step,drop,[y0+.084*c,z0+.084*s]):null;
 return (v:T.Vector3)=>{
  if(shin&&v.y>.18){shin(v);return}
  const h=v.y-.066,z=v.z;
  v.y=y0+c*h-s*z;
  v.z=z0+s*h+c*z;
 };
}

function hemShape(points:T.Vector3[],mode:Mode,pivot:number,{drop,lean}:Key){
 const short=mode==='plead';
 let bottom=Infinity,top=0;
 for(const v of points){bottom=Math.min(bottom,v.y);top=Math.max(top,v.y)}
 // Fengjie's robe and bodice share a primitive. Its lowest continuous
 // panel joins the bodice at y=.792. Do not move anything above that seam.
 if(mode==='trip'){top=.792;bottom=.0543}
 if(short)top=.9;
 const c=Math.cos(lean),s=Math.sin(lean),strength=clamp(drop/.469);
 return (v:T.Vector3)=>{
  const u=clamp((v.y-bottom)/(top-bottom)),front=ease(v.z,-.085,.114),fold=Math.sin(Math.PI*u);
  const seamY=pivot+(top-pivot)*c-v.z*s-drop,seamZ=(top-pivot)*s+v.z*c;
  const edge=short?.044+.186*front-.066*front*ease(lean,.17,1.12):.016;
  const zEdge=v.z+strength*(short?.119*front-.022:front*.181-.026);
  let y=mix(mix(bottom,edge,strength),seamY,u);
  let z=mix(zEdge,seamZ,u)+strength*front*.029*fold;
  if(short)z-=.113*ease(lean,.17,1.12)*(1-front)*fold;
  // The jackets extend below the waist of these two skirts. Tuck the
  // first pleats inside the jacket so they cannot split its lower trim.
  const tuck=(mode==='appeal'||mode==='net')?ease(drop,.01,.25)*ease(u,.5,.775):0;
  if(mode==='appeal'){
   // Carry the long back panel over the turning heels.
   const trail=strength*(1-front)*(1-ease(u,.16,.67));
   z-=.095*trail;
   y+=.049*trail*fold;
  }
  if(mode==='net'){
   // The rear panel arches over Daishu's planted ankles as she bends.
   const arch=ease(drop,.19,.575)*(1-front)*fold**.78;
   y+=.112*arch;
   z-=.136*arch;
  }
  if(mode==='trip'){
   const arch=strength*(1-front)*fold;
   y+=.069*arch;
   z-=.052*arch;
  }
  if(mode==='slip'||mode==='stone'){
   // Only the fallen robe trails behind the heels. During the crouch,
   // the rear pleats gather above the planted feet on the narrow path.
   const crease=strength*fold;
   y+=crease*(.063+.033*(1-front));
   z+=crease*(.054*front-.125*(1-front));
   if(mode==='slip'){
    z-=.11*strength*(1-front)*(1-u);
    v.x*=1+.17*strength*(1-u);
   }
  }
  const inset=1-.244*(1-ease(u,.8,1)),height=v.y-pivot;
  v.y=mix(y,Math.max(.052,pivot+height*c-v.z*inset*s-drop),mode==='appeal'?.616*tuck:tuck);
  v.z=mix(z,height*s+v.z*inset*c,tuck);
  v.x*=1+strength*.063*(1-u)-tuck*.086*(1-ease(u,.8,1));
 };
}

// Shoes rotate by over two radians. Keep the highlights on the bent knee
// and heel instead of inheriting those of the straight standing leg.
function bakeNormals(g:T.BufferGeometry){
 const pos=g.getAttribute('position'),normal=g.getAttribute('normal');
 if(!normal||!g.morphAttributes.position)return;
 const temp=new T.BufferGeometry().setIndex(g.index);
 const bent=new T.BufferAttribute(new Float32Array(pos.count*3),3);
 temp.setAttribute('position',bent);
 const p=new T.Vector3(),d=new T.Vector3();
 g.morphAttributes.normal=g.morphAttributes.position.map(delta=>{
  const target=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).add(d.fromBufferAttribute(delta,i));
   bent.setXYZ(i,p.x,p.y,p.z);
  }
  temp.computeVertexNormals();
  const n=temp.getAttribute('normal');
  for(let i=0;i<pos.count;i++){
   if(d.fromBufferAttribute(delta,i).lengthSq()===0||p.fromBufferAttribute(n,i).lengthSq()<.5)continue;
   p.sub(d.fromBufferAttribute(normal,i));
   target.setXYZ(i,p.x,p.y,p.z);
  }
  return target;
 });
}

/** Bake in the unrotated actor's metric frame, then undo the exact torso
 * hinge for each key. At playback only GPU morph weights change. */
export function prepareGroundFolds(model:T.Object3D,id:string,mode:Mode,keys:Key[],hinge:number,
  frameAt:(beat:string,t:number)=>Frame){
 const meshes:T.Mesh[]=[];
 const kneel=mode==='plead'||mode==='appeal';
 const steps=mode==='slip'?keys.map((_,i)=>i):kneel?[0,.25,.5,.75,1,2,3,4]:mode==='squat'?[0,1]:
   Array.from({length:keys.length*2-1},(_,i)=>i/2);
 const samples=steps.map(value=>{
  const i=Math.min(Math.floor(value),keys.length-2),f=value-i;
  return {drop:mix(keys[i].drop,keys[i+1].drop,f),lean:mix(keys[i].lean,keys[i+1].lean,f)};
 });
 model.updateMatrixWorld(true);
 const body=model.getObjectByName(id+'_body')!;
 const pivot=hinge*body.getWorldScale(new T.Vector3()).y;
 model.traverse(o=>{
  if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh||o.morphTargetInfluences)return;
  const hem=o.parent?.name===id+'_skirt'||mode==='trip'&&
    (o.name===id+'_body_Woven_silk'||o.name.startsWith(id+'_ming_11_front'));
  const jacket=mode==='net'&&o.name===id+'_body_Woven_silk';
  if((mode==='slip'||mode==='stone')&&!hem)return;
  if(!hem&&!jacket&&o.parent?.name!==id+'_leftLeg'&&o.parent?.name!==id+'_rightLeg')return;
  const g=o.geometry.clone() as T.BufferGeometry;
  const pos=g.getAttribute('position'),inverse=o.matrixWorld.clone().invert();
  const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
  const v=new T.Vector3(),local=new T.Vector3();
  g.morphTargetsRelative=true;
  g.morphAttributes.position=samples.map(({drop,lean},sample)=>{
   const deltas=new T.BufferAttribute(new Float32Array(pos.count*3),3);
   if(drop===0&&lean===0)return deltas;
   const c=Math.cos(lean),s=Math.sin(lean);
   const shape=hem?hemShape(points,mode,pivot,{drop,lean}):
     kneel?footShape(points,mode,Math.min(4,sample),drop):undefined;
   for(let i=0;i<points.length;i++){
    v.copy(points[i]);
    if(hem&&((mode==='trip'&&v.y>=.792)||(mode==='plead'&&v.y>=.9)))continue;
    if(jacket){
     const lift=.015-(pivot+(v.y-pivot)*c-v.z*s-drop);
     if(lift<=0)continue;
     v.z=(v.y-pivot)*s+v.z*c;
     v.y=.015;
    }
    shape?.(v);
    const y=v.y+drop-pivot,z=v.z;
    v.y=pivot+c*y+s*z;
    v.z=-s*y+c*z;
    local.fromBufferAttribute(pos,i);
    v.applyMatrix4(inverse).sub(local);
    deltas.setXYZ(i,v.x,v.y,v.z);
   }
   return deltas;
  });
  // Add the two moving panels independently of the knee poses. Only
  // the lower pleats move, so the waistband remains attached.
  if(mode==='slip')for(const sign of [1,-1]){
   const deltas=new T.BufferAttribute(new Float32Array(pos.count*3),3);
   for(let i=0;i<points.length;i++){
    v.copy(points[i]);
    const swing=.106*ease(sign*v.z,.004,.094)*(1-ease(v.y,.202,.498));
    if(swing===0)continue;
    v.z+=sign*swing;
    v.y+=.11*swing;
    local.fromBufferAttribute(pos,i);
    v.applyMatrix4(inverse).sub(local);
    deltas.setXYZ(i,v.x,v.y,v.z);
   }
   g.morphAttributes.position.push(deltas);
  }
  // Keep original shading on the dense embroidered brocades and bodice.
  if(!jacket&&!(hem&&mode==='trip'))bakeNormals(g);
  g.computeBoundingSphere();o.geometry=g;o.updateMorphTargets();meshes.push(o);
 });
 return {
  update(beat:string,t:number){
   const {i,f}=frameAt(beat,t),v=i+f;
   let j=0;
   while(j<steps.length-2&&steps[j+1]<v)j++;
   const u=(v-steps[j])/(steps[j+1]-steps[j]);
   const sweep=mode==='slip'?hemSweep(t):null;
   for(const mesh of meshes){
    const w=mesh.morphTargetInfluences!;
    w.fill(0);w[j]=1-u;w[j+1]=u;
    if(sweep){w[steps.length]=sweep[0];w[steps.length+1]=sweep[1]}
   }
  },
  dispose(){for(const m of meshes)m.geometry.dispose()},
 };
}
