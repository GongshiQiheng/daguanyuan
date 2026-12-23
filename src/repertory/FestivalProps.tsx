import {useFrame} from '@react-three/fiber';
import {useLayoutEffect,useMemo,useRef} from 'react';
import * as T from 'three';
import {ease} from './staging';
import {Glow} from '../scene/Lamplight';
import {autumnBoughs,feastWindow} from './festivalNight';
import {feastTable,festivalLanterns,moonScreen,osmanthus} from './festivalCraft';
import {lanternGate,moonFeast,passingSprig,roundTable} from './festival';
import type {StageShot} from './stagePhase';

function Lights({gate,garden}:{gate:boolean;garden:boolean}){
  const {silk,wood,lights}=useMemo(()=>festivalLanterns(gate,garden),[gate,garden]);
  useLayoutEffect(()=>()=>{silk.dispose();wood.dispose()},[silk,wood]);
  return <>
    <Glow places={lights} ground={0} local/>
    <mesh name="lantern-trees" geometry={wood} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.58} metalness={.19}/>
    </mesh>
    <mesh name="festival-lights" geometry={silk}>
      <meshBasicMaterial vertexColors side={T.DoubleSide} toneMapped={false}/>
    </mesh>
  </>;
}

function WindowLattice(){
  const {wood,panel,map}=useMemo(feastWindow,[]);
  useLayoutEffect(()=>()=>{wood.dispose();panel.dispose();map.dispose()},[wood,panel,map]);
  return <>
    <mesh geometry={wood} receiveShadow><meshStandardMaterial vertexColors roughness={.765}/></mesh>
    <mesh geometry={panel}>
      <meshStandardMaterial map={map} color="#bdcfda" emissive="#6d5c37" emissiveMap={map} emissiveIntensity={.71}/>
    </mesh>
  </>;
}

function Boughs(){
  const {vases,leaves}=useMemo(autumnBoughs,[]);
  useLayoutEffect(()=>()=>{vases.dispose();leaves.dispose()},[vases,leaves]);
  return <>
    <mesh geometry={vases} receiveShadow><meshStandardMaterial vertexColors roughness={.385}/></mesh>
    <mesh geometry={leaves} receiveShadow>
      <meshStandardMaterial vertexColors side={T.DoubleSide} roughness={.71}/>
    </mesh>
  </>;
}

function Screen(){
  const {frame,paper,map}=useMemo(moonScreen,[]);
  useLayoutEffect(()=>()=>{frame.dispose();paper.dispose();map.dispose()},[frame,paper,map]);
  return <>
    <mesh name="folding-screen" geometry={frame} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.624}/>
    </mesh>
    <mesh geometry={paper} receiveShadow>
      <meshStandardMaterial map={map} roughness={.81}/>
    </mesh>
  </>;
}

function Sprig({phase}:StageShot){
  const geo=useMemo(osmanthus,[]);
  const ref=useRef<T.Mesh>(null);
  useLayoutEffect(()=>()=>geo.dispose(),[geo]);
  const pose=()=>{
    const t=phase.current,mesh=ref.current!;
    mesh.position.fromArray(passingSprig(t).point);
    mesh.rotation.x=-.117+.25*Math.sin(t*5.9);
  };
  useLayoutEffect(pose);
  useFrame(pose);
  return <mesh ref={ref} name="osmanthus" geometry={geo} castShadow>
    <meshStandardMaterial vertexColors side={T.DoubleSide} roughness={.63}/>
  </mesh>;
}

function Banquet(){
  const geo=useMemo(feastTable,[]);
  useLayoutEffect(()=>()=>geo.dispose(),[geo]);
  return <mesh name="moon-feast" geometry={geo} castShadow receiveShadow>
    <meshStandardMaterial vertexColors roughness={.398} metalness={.098}/>
  </mesh>;
}

export function FestivalProps(props:StageShot&{garden?:boolean}){
  const {score}=props,id=score.scene.id,gate=id===lanternGate;
  if(!gate&&!moonFeast(id))return null;
  return <>
    <Lights gate={gate} garden={!!props.garden}/>
    {!gate&&<Banquet/>}
    {!gate&&props.garden&&<WindowLattice/>}
    {!gate&&props.garden&&id!==roundTable&&<Boughs/>}
    {id===roundTable&&<Screen/>}
    {id===roundTable&&score.beat.id==='sprig'&&<Sprig {...props}/>}
  </>;
}

// The path on Grandmother Jia's cheek was sampled from her facial mesh
// in head space every 5 mm. It follows her changing pose without any
// frame-to-frame physics or a particle system that would break seeking.
const cheek=[.1079,.1082,.1091,.1101,.1113,.1119,.1121,.1116,.1106,.1097,.1084,.107,.1055,.103,.1003];
export function MoonTears({head,phase}:{head:T.Object3D;phase:StageShot['phase']}){
  const parts=useMemo(()=>{
    const bead=new T.SphereGeometry(1,9,7);
    const glass=new T.MeshStandardMaterial({color:'#d3ece8',emissive:'#747267',transparent:true,
      depthWrite:false,opacity:.591,roughness:.09,metalness:.256});
    const tears=[new T.Mesh(bead,glass),new T.Mesh(bead,glass)];
    return {bead,glass,tears};
  },[]);
  useLayoutEffect(()=>{
    head.add(...parts.tears);
    return ()=>{head.remove(...parts.tears);parts.bead.dispose();parts.glass.dispose()};
  },[head,parts]);
  const pose=()=>parts.tears.forEach((tear,i)=>{
    const p=phase.current-.132*i,f=ease(p,.411,.81),j=Math.min(cheek.length-2,Math.floor(14*f));
    tear.visible=f>0&&f<1;
    const bulge=.0037*ease(p,.399,.521)*(1-ease(f,.937,1));
    tear.position.set(i?.034:-.034,.076-.07*f,T.MathUtils.lerp(cheek[j],cheek[j+1],14*f-j)+.0015);
    tear.scale.set(bulge,bulge*(1.12+.83*f),bulge);
  });
  useLayoutEffect(pose);
  useFrame(pose);
  return null;
}
