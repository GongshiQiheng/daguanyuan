import {useLayoutEffect,useMemo,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,DoubleSide,InstancedMesh,Object3D,Sphere,Vector3} from 'three';
import {dailyStitch} from './dailyGestures';

// A stem, leaf, blossom or silk stitch is a small coloured spindle. Batch the
// whole spray or embroidered pattern to keep each to a single draw call.
type Spindle=[Vector3,Vector3,number,string];
const up=new Vector3(0,1,0);
function align(o:Object3D,a:Vector3,b:Vector3,radius:number){
  o.position.lerpVectors(a,b,.5);
  o.scale.set(radius,a.distanceTo(b)*.5,radius);
  o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  o.updateMatrix();
}
function Ornament({parts}:{parts:Spindle[]}){
  const mesh=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const o=new Object3D();
    const batch=mesh.current!;
    parts.forEach(([a,b,r,color],i)=>{
      align(o,a,b,r);
      batch.setMatrixAt(i,o.matrix);
      batch.setColorAt(i,new Color(color));
    });
    batch.instanceMatrix.needsUpdate=true;
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    batch.computeBoundingSphere();
  },[parts]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,parts.length]}>
    <sphereGeometry args={[1,7,5]}/><meshStandardMaterial roughness={.79}/>
  </instancedMesh>;
}

export function osmanthusSpray() {
  const parts:Spindle[]=[];
  const stem=new Vector3(-.009,-.07,0);
  parts.push([stem,new Vector3(.018,.247,0),.005,'#71462b']);
  for(let i=0;i<6;i++){
    const side=i%2?1:-1;
    const base=stem.clone().lerp(parts[0][1],.44+i*.08);
    const end=base.clone().add(new Vector3(.071*side,.055,.027*Math.sin(i*2)));
    parts.push([base,end,.003,'#66432a']);
    parts.push([base.clone().lerp(end,.49),end.clone().add(new Vector3(.045*side,.024,.01)),.017,i%3?'#497050':'#799145']);
    const center=base.clone().lerp(end,.72);
    for(let j=0;j<8;j++){
      const angle=j*2.4;
      const dot=center.clone().add(new Vector3(.022*Math.sin(angle),.018*Math.cos(angle),.016*Math.cos(j)));
      parts.push([center,dot,.0018,'#a18937']);
      parts.push([dot,dot.clone().add(new Vector3(0,.014,0)),.008,j%3?'#ffc445':'#fff0a2']);
    }
  }
  return parts;
}
export function Osmanthus() {
  const spray=useMemo(osmanthusSpray,[]);
  return <group name="daily-osmanthus"><Ornament parts={spray}/></group>;
}

export function WashBasin() {
  return <group name="daily-basin">
    <mesh position-y={-.045}><cylinderGeometry args={[.156,.101,.09,28,1,true]}/>
      <meshStandardMaterial color="#699d99" side={DoubleSide} roughness={.28}/></mesh>
    <mesh position-y={-.086}><cylinderGeometry args={[.103,.09,.025,28]}/>
      <meshStandardMaterial color="#e9dcc2"/></mesh>
    <mesh rotation-x={-Math.PI/2}><torusGeometry args={[.156,.008,6,28]}/>
      <meshStandardMaterial color="#f6ebd0" roughness={.3}/></mesh>
    <mesh rotation-x={-Math.PI/2} position-y={-.022}><torusGeometry args={[.144,.003,5,28]}/>
      <meshStandardMaterial color="#304d65"/></mesh>
    <mesh rotation-x={-Math.PI/2} position-y={-.018}><circleGeometry args={[.146,28]}/>
      <meshStandardMaterial color="#9dc0bd" roughness={.13}/></mesh>
    <mesh rotation-x={-Math.PI/2} position={[.03,-.017,.012]} scale-y={.7}>
      <ringGeometry args={[.057,.061,24,1,.2,2.88]}/><meshBasicMaterial color="#e5f3e7"/></mesh>
  </group>;
}

export function Needlework({elapsed,motion}:{elapsed:RefObject<number>;motion:boolean}) {
  const sewing=useRef<InstancedMesh>(null);
  const tools=useMemo(()=>new Object3D(),[]);
  const pattern=useMemo(()=>{
    const parts:Spindle[]=[];
    const base=new Vector3(-.09,-.059,.003);
    const flower=new Vector3(.045,.018,.003);
    parts.push([base,flower,.003,'#5f5633']);
    for(let i=0;i<4;i++){
      const leaf=base.clone().lerp(flower,.2+i*.15);
      parts.push([leaf,leaf.clone().add(new Vector3(.01,i%2?-.037:.044,0)),.008,'#44836e']);
    }
    for(let i=0;i<5;i++){
      const a=2*Math.PI*i/5;
      parts.push([flower,flower.clone().add(new Vector3(.039*Math.cos(a),.039*Math.sin(a),0)),.012,i%2?'#c33456':'#df5780']);
    }
    return parts;
  },[]);
  useFrame(()=>{
    const mesh=sewing.current;
    if(!mesh)return;
    const {eye,point,tip}=dailyStitch(elapsed.current,motion);
    const arc=eye.clone().lerp(point,.5).add(new Vector3(.049,-.012,-.011));
    let previous=point;
    for(let i=1;i<=6;i++){
      const t=i/6;
      const p=point.clone().multiplyScalar((1-t)**2).addScaledVector(arc,2*t*(1-t)).addScaledVector(eye,t*t);
      align(tools,previous,p,.0026);
      mesh.setMatrixAt(i-1,tools.matrix);
      previous=p;
    }
    align(tools,tip,eye,.0022);
    mesh.setMatrixAt(6,tools.matrix);
    mesh.instanceMatrix.needsUpdate=true;
  },-2);
  useLayoutEffect(()=>{
    const mesh=sewing.current!;
    for(let i=0;i<7;i++)mesh.setColorAt(i,new Color(i===6?'#e5efdf':'#c12f42'));
    mesh.boundingSphere=new Sphere(new Vector3(.08,.02,.1),.17);
  },[]);
  return <group name="daily-hoop">
    <mesh><circleGeometry args={[.131,32]}/><meshStandardMaterial color="#f9dfad" side={DoubleSide}/></mesh>
    <mesh><torusGeometry args={[.129,.008,7,32]}/><meshStandardMaterial color="#8e4827"/></mesh>
    <Ornament parts={pattern}/>
    <instancedMesh ref={sewing} args={[undefined,undefined,7]}>
      <cylinderGeometry args={[1,1,2,5]}/><meshStandardMaterial roughness={.4}/>
    </instancedMesh>
  </group>;
}
