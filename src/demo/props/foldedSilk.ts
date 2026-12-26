import {
  BufferAttribute,BufferGeometry,DoubleSide,DynamicDrawUsage,Group,Mesh,MeshPhysicalMaterial,Sphere,Vector3,
} from 'three';
import {clamp,ease} from '../../repertory/staging';
import {windowCloth} from '../../repertory/viewpoint';
import {silkMap} from './embroidery';

const cols=48,rows=28,stride=cols+1;
const tau=Math.PI*2;
function silkLeaf(){
  const geometry=new BufferGeometry(),count=stride*(rows+1);
  const position=new BufferAttribute(new Float32Array(3*count),3).setUsage(DynamicDrawUsage);
  const uv=new BufferAttribute(new Float32Array(2*count),2);
  const color=new BufferAttribute(new Float32Array(3*count),3);
  const indices:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const ix=j*stride+i,u=i/cols;
    // More samples by the tucked lower edge and the fingers.
    const v=(1-Math.cos(Math.PI*j/rows))*.5;
    uv.setXY(ix,u,v);
    const ridge=Math.sin(tau*(2.62*u+.079*v));
    const value=1-.18*Math.max(0,ridge)**2-.094*(1-v)**4;
    color.setXYZ(ix,value,value,value);
    if(i<cols&&j<rows)indices.push(ix,ix+1,ix+stride,ix+1,ix+1+stride,ix+stride);
  }
  geometry.setAttribute('position',position);geometry.setAttribute('uv',uv);geometry.setAttribute('color',color);
  geometry.setIndex(indices);
  geometry.boundingSphere=new Sphere(new Vector3(0,-.113,0),.247);
  return geometry;
}

// A deterministic three-tap approximation to the free end's pendulum
// response. Phase is the authored exchange clock, so a seek, a pause and
// a replay all give the same silhouette. Still mode keeps the gravity sag.
function follow(t:number){
  const sample=(delay:number)=>windowCloth(clamp(t-delay)).position[0];
  const x=sample(0),a=sample(.056),b=sample(.109),c=sample(.175);
  return .485*(a-x)+.214*(a-b)+.087*(b-c);
}

export function foldedSilk(){
  const root=new Group();
  root.name='handkerchief';
  const map=silkMap();
  const leaves=[0,1].map(front=>{
    const material=new MeshPhysicalMaterial({
      map,vertexColors:true,side:DoubleSide,roughness:.685,metalness:0,
      color:front?0xffffff:0xc0d8d6,sheen:.35,sheenColor:0xdce9dd,sheenRoughness:.61,
      transparent:true,depthWrite:false,emissive:0x6eaeaa,emissiveIntensity:.043,
    });
    material.forceSinglePass=true;
    const mesh=new Mesh(silkLeaf(),material);
    mesh.name=front?'embroidered-face':'silk-return';
    mesh.receiveShadow=true;mesh.renderOrder=3+front;
    root.add(mesh);
    return mesh;
  });
  let last=-1,wasStill=false;
  function at(moment:number,still=false){
    const t=clamp(moment);
    if(last===t&&wasStill===still)return;
    last=t;wasStill=still;
    const {position,giver,receiver}=windowCloth(t);
    root.position.fromArray(position);
    const left=1-giver,right=1-receiver;
    const both=ease(t,.418,.46)*(1-ease(t,.53,.573));
    const lag=still?0:follow(t);
    const flutter=still?0:Math.sin(t*tau*2.48)*.0038;
    leaves.forEach(({geometry},front)=>{
      const buffer=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
      for(let j=0;j<=rows;j++){
        const v=uv.getY(j*stride),spread=ease(v,0,.81);
        const out=v*(1.7-.7*v)*ease(v,0,.24);
        const width=.084+.084*out+.011*spread;
        const seam=ease(v,.974,1);
        const rolled=.00145*(1-Math.cos(seam*Math.PI));
        const back=front?0:1;
        const returnLength=back*.023*ease(v,.27,.87);
        const returnGap=back*(.0025*(1-Math.exp(-25*v))+.0095*ease(v,0,.4));
        const shifted=lag*v*v+.034*(left-right)*out;
        for(let i=0;i<=cols;i++){
          const u=i/cols,k=u-.5,arch=4*u*(1-u);
          const released=left*(1-u)+right*u;
          // A little of each pleat rises through the curled index finger
          // and thumb. The endpoints remain at the base of their grips.
          const corner=u<.5?giver:receiver;
          const pinch=corner*Math.sin(Math.PI*Math.min(1,5*Math.min(u,1-u)))**2*(1-ease(v,0,.117));
          // The upper corners coincide with the outer grips in poseActor.
          // As a hand lets go only that corner folds in toward the other.
          const along=left*(1-u)-right*u;
          const x=.001+width*k+shifted+.018*along*(1-v)+.002*arch*Math.sin(v*tau);
          const height=.18+.015*k+.008*Math.sin(tau*(u+.077))+returnLength*(1.16-u*.38);
          const y=-v*height-.009*arch*(1-v)-released*(.045-.021*v)+.0016*seam+.04*pinch;
          const skew=.079*v+(.031*(left-right)+.9*lag)*v;
          const crease=Math.sin(tau*(2.62*u+skew));
          const fine=Math.sin(tau*(5.18*u+.061*v+.7*lag));
          const fold=(.0072+.004*spread)*(crease+.19*fine);
          // Bow the fold away from the palms before it settles under
          // gravity. Only the two small pinched ends sit between fingers.
          const hold=giver+(receiver-giver)*ease(u,.36,.64);
          const slack=.006*ease(-y,.004,.026)*(left+right);
          const around=ease(.042-Math.abs(x-.001)-y*.78+slack,0,.0185);
          const bow=.037*around*(1-ease(v,.125,.45))*hold;
          const z=fold*(arch+(1-arch)*out)+returnGap+rolled+.011*pinch+bow+
            (flutter+.28*lag)*v*v+.008*k*spread;
          // Tension lifts only the two pleats between the thumbs and
          // forefingers during handover. Preserve the hem and grip points.
          const cap=Math.max(0,y)*both/.036;
          const taut=(.0145*ease(y,.005,.021)-.0045*ease(y,.021,.036))*both;
          buffer.setXYZ(j*stride+i,x+(u<.5?-.0027:.0025)*cap,y+taut,z+(u<.5?.0092:.0178)*cap);
        }
      }
      buffer.needsUpdate=true;
      geometry.computeVertexNormals();
    });
  }
  at(0);
  return {root,leaves,map,at,dispose(){
    for(const {geometry,material} of leaves){geometry.dispose();material.dispose();}
    map.dispose();
  }};
}
