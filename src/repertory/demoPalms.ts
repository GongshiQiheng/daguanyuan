import {BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {ease} from './staging';
import {prepareLatchGrip} from './demoLatch';

type Surface=Mesh<BufferGeometry,MeshStandardMaterial>;

// The long hand meshes have a common palm anchor for props. Narrow them
// around that axis, shorten only the distal fingers and transform both
// endpoints of the grasp, preserving the thumb's contact with the fan.
function fitHand(mesh:Surface,anchor:number,id:string){
  const geo=mesh.geometry,p=geo.attributes.position;
  const keys=geo.morphAttributes.position,index=mesh.morphTargetDictionary?.grasp;
  if(!keys||index===undefined||!geo.morphTargetsRelative||id==='baoyu')return;
  const hold=keys[index],points=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const curl=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const width=id==='daiyu'?.869:id==='baochai'?.934:.895;
  const shorten=id==='baochai'?.136:.192;
  const yAt=(y:number)=>y+shorten*Math.max(0,anchor-y-.008);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    points.setXYZ(i,p.getX(i)*width,yAt(y),p.getZ(i)*.929);
    curl.setXYZ(i,hold.getX(i)*width,yAt(y+hold.getY(i))-yAt(y),hold.getZ(i)*.929);
  }
  curl.name=hold.name;
  geo.setAttribute('position',points);
  geo.morphAttributes.position=keys.map((key,i)=>i===index?curl:key);
}

// MPFB stores only the open hand normals. Compute the change for each
// curled hand pose as well, otherwise palm lighting remains on the back
// of the bent fingers. No renderer uploads this scratch geometry.
export function fingerNormals(hand:Mesh){
  const geo=hand.geometry,{position:p,normal:n}=geo.attributes;
  const keys=geo.morphAttributes.position;
  if(!n||!keys||!geo.morphTargetsRelative||!geo.index)return;
  const tmp=new BufferGeometry(),v=new Vector3(),normal=new Vector3();
  const points=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  tmp.setAttribute('position',points);
  tmp.setIndex(geo.index);
  geo.morphAttributes.normal=keys.map(shape=>{
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).add(normal.fromBufferAttribute(shape,i));
      points.setXYZ(i,v.x,v.y,v.z);
    }
    tmp.computeVertexNormals();
    const change=new Float32BufferAttribute(new Float32Array(p.count*3),3);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(n,i);
      normal.fromBufferAttribute(tmp.attributes.normal,i);
      if(normal.lengthSq()>.5)normal.sub(v).multiplyScalar(.93);
      change.setXYZ(i,normal.x,normal.y,normal.z);
    }
    return change;
  });
  tmp.dispose();
}

// MPFB hand landmarks, in mm from wrist scaled to a 164 mm hand. Keep
// the paint in the rest pose so the ends of the nails track every curl.
function pigment(mesh:Surface,wrist:number,sign:number,shortened:boolean){
  const {position:p,normal:n,color}=mesh.geometry.attributes;
  if(!n||!color)return;
  let length=0;
  for(let i=0;i<p.count;i++)length=Math.max(length,wrist-p.getY(i));
  if(length<.09)return;
  const ink=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const mm=164/length;
  const nails=[[-30,shortened?125:121],[-13,153],[6.2,164],[29,155],[42,shortened?111:106]];
  const base=new Color(),rose=new Color('#BB6A5B'),pink=new Color('#E9A899'),tip=new Color('#F6D9C4');
  for(let i=0;i<p.count;i++){
    const x=sign*p.getX(i)*mm,y=(wrist-p.getY(i))*mm,z=p.getZ(i)*mm;
    const back=ease(n.getZ(i),.14,.65),side=ease(Math.abs(n.getX(i)),.4,.97);
    const joint=Math.exp(-((y-80)**2)/94)+.74*Math.exp(-((y-116)**2)/47);
    const pad=ease(y,66,151);
    const crease=Math.exp(-((y-85)**2)/310)*side;
    base.setRGB(color.getX(i),color.getY(i),color.getZ(i));
    base.lerp(rose,.089+.147*joint+.117*pad);
    base.multiplyScalar((.72+.28*ease(y,-3,31))*(1-.139*crease-.124*pad*side));
    for(const [center,end] of nails){
      const thumb=center===42;
      if(thumb&&z> -11)continue;
      const distance=((x-center)/(thumb?6.1:5.1))**2+((y-end+7.6)/7.3)**2;
      if(distance>1.83)continue;
      const shine=(1-ease(distance,.68,1.71))*back;
      const cuticle=back*Math.exp(-((distance-1.15)**2)/.24);
      base.lerp(rose,.31*cuticle).lerp(pink,shine*.86).lerp(tip,shine*ease(y,end-7,end-2));
    }
    ink.setXYZ(i,base.r,base.g,base.b);
  }
  mesh.geometry.setAttribute('color',ink);
}

// The public cast uses the original hand proportions. Paint in bind space
// so folds, fingertip colour and nail beds follow the existing grip morph.
export function finishHand(hand:Surface,anchor:number,side:string){
  pigment(hand,anchor+.065,side==='left'?1:-1,false);
  fingerNormals(hand);
}

export function fitDemoPalm(hand:Surface,anchor:number,id:string,side:string){
  fitHand(hand,anchor,id);
  pigment(hand,anchor+.065,side==='left'?1:-1,id!=='baoyu');
  hand.material.roughness=.59;
  if(id==='qingwen')prepareLatchGrip(hand,anchor+.065,side);
  fingerNormals(hand);
}
