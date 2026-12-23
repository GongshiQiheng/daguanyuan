import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import type {StageShot} from './stagePhase';
import {Inlay} from './inlay';
import {hibiscusBank} from './hibiscus';
import {PorcelainCup} from './Props';
import {between,clamp,type XYZ} from './staging';
import {cupRest,elegyAt,fireBowl,hibiscusScene,libationAt,shadowAt,silkRest} from './requiem';

type Props=StageShot&{inscription?:string};
const pi=Math.PI;

function groveAltar(){
  const m=new Inlay();
  const red='#83392a',dark='#522b27',gold='#cfa059',white='#e3ead6',jade='#328372';
  m.box([-.027,.708,.647],[1.208,.067,.37],red,.014);
  m.box([-.027,.679,.647],[1.189,.013,.362],gold);
  m.box([-.027,.656,.647],[1.157,.042,.348],dark,.006);
  m.box([-.027,.737,.647],[1.173,.013,.342],'#ad6342');
  for(const x of [-.57,.523])for(const z of [.524,.773]){
    m.box([x,.337,z],[.06,.667,.06],red,.008);
    m.box([x,.061,z],[.073,.095,.073],dark,.006);
    m.box([x,.116,z],[.071,.014,.071],gold);
  }
  for(const x of [-.571,.522])m.box([x,.223,.647],[.041,.036,.256],dark);
  m.box([-.027,.602,.774],[1.071,.076,.031],red,.006);
  for(let i=-3;i<4;i++){
    m.box([-.027+i*.134,.598,.791],[.039,.039,.008],gold,0,pi/4);
  }
  const cylinder=(pos:XYZ,top:number,bottom:number,h:number,color:string)=>m.add(new T.CylinderGeometry(top,bottom,h,24),color,pos);
  const rim=(pos:XYZ,r:number,color:string)=>m.add(new T.TorusGeometry(r,.003,5,23),color,pos,[pi/2,0,0]);
  // Flower anthers in a shallow dish and a celadon ewer of spring water.
  cylinder([-.39,.756,.661],.101,.052,.028,white);
  rim([-.39,.772,.661],.102,jade);
  for(let i=1;i<=74;i++){
    const r=.0097*Math.sqrt(i),x=-.39+r*Math.cos(i*2.4),z=.661+r*Math.sin(i*2.4);
    m.line([[-.39,.771,.661],[x,.784+.028*(1-i/74),z]],.0016,'#c19a59');
    m.add(new T.SphereGeometry(.008,7,4).scale(.78,.87,1.47),['#f5cd7a','#f0ad68','#c56649','#c53d43'][i%4],
      [x,.784+.028*(1-i/74),z],[.213,i*2.4,.27]);
  }
  const x=.017,z=.699;
  m.bead([x,.81,z],[.068,.077,.068],'#83bba9');
  cylinder([x,.883,z],.025,.042,.048,jade);
  rim([x,.91,z],.026,gold);
  m.line([[x-.038,.823,z],[x-.084,.847,z],[x-.093,.886,z]],.011,'#76b7a6');
  m.ring([x+.057,.854,z],.039,.006,'#88bfa6');
  cylinder([cupRest[0],.752,cupRest[2]],.094,.059,.016,white);
  rim([cupRest[0],.761,cupRest[2]],.092,jade);
  const [fx,fy,fz]=fireBowl;
  cylinder([fx,fy-.04,fz],.103,.065,.062,'#785236');
  cylinder([fx,fy-.007,fz],.098,.098,.012,'#552923');
  rim([fx,fy,fz],.101,gold);
  const model=m.mesh('offerings-at-the-bank',.57,.048);
  model.castShadow=true;model.receiveShadow=true;
  return model;
}

function scrollFace(inscription?:string){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=832;
  const ctx=canvas.getContext('2d')!;
  ctx.scale(2,2);
  ctx.fillStyle='#f0e4c9';ctx.fillRect(0,0,256,416);
  ctx.strokeStyle='#8e6846';ctx.lineWidth=1.5;ctx.strokeRect(14,14,228,388);
  ctx.strokeStyle='#b3a47f';ctx.lineWidth=1;ctx.strokeRect(19,19,218,378);
  // Keep the source orthography for the inscription, separate from
  // the simplified display title. Without a verified text, leave it blank.
  ctx.fillStyle='#3a322a';ctx.font='30px "Kaiti SC",STKaiti,"Songti SC",serif';
  [...'芙蓉女儿诔'].forEach((ch,i)=>ctx.fillText(ch,198,68+36*i));
  ctx.font='20px "Kaiti SC",STKaiti,"Songti SC",serif';
  ctx.fillStyle='#513a2d';
  Array.from(inscription??'').forEach((ch,i)=>{
    const x=158-Math.floor(i/14)*25.5,y=57+i%14*23;
    ctx.fillText(ch,x,y);
  });
  ctx.strokeStyle='#a24a39';ctx.lineWidth=3;ctx.strokeRect(35,349,21,24);ctx.strokeRect(39,353,13,16);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function Elegy(p:Props){
  const top=useRef<T.Group>(null),cloth=useRef<T.Group>(null);
  const texture=useMemo(()=>scrollFace(p.inscription),[p.inscription]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useFrame(()=>{
    if(!top.current||!cloth.current)return;
    const t=p.phase.current;
    const f=p.score.beat.id==='hang'?t:1;
    const {edge,unroll}=elegyAt(f);
    top.current.position.fromArray(edge);
    cloth.current.scale.y=.287+.713*unroll;
    cloth.current.rotation.x=-.093*Math.sin(7*t)*unroll;
    cloth.current.rotation.z=.032*Math.cos(5*t)*unroll;
  });
  return <group name="elegy" ref={top}>
    <mesh rotation-z={pi/2}><cylinderGeometry args={[.009,.009,.36,11]}/><meshStandardMaterial color="#7d4c2d"/></mesh>
    <group ref={cloth}>
      <mesh position-y={-.236} castShadow><planeGeometry args={[.281,.465]}/>
        <meshStandardMaterial map={texture} side={T.DoubleSide} emissive="#413827" emissiveIntensity={.323}/>
      </mesh>
      <mesh position-y={-.47} rotation-z={pi/2}><cylinderGeometry args={[.01,.01,.308,10]}/><meshStandardMaterial color="#8a5131"/></mesh>
    </group>
  </group>;
}

function Offerings(p:Props){
  const table=useMemo(groveAltar,[]);
  useEffect(()=>()=>{table.geometry.dispose();table.material.dispose()},[table]);
  const silk=useRef<T.Group>(null),cup=useRef<T.Group>(null),flame=useRef<T.Group>(null),pour=useRef<T.Group>(null);
  const tea=useRef<T.Mesh>(null),light=useRef<T.PointLight>(null);
  useFrame(()=>{
    if(!silk.current||!cup.current||!tea.current||!flame.current||!light.current||!pour.current)return;
    const t=p.phase.current;
    const f=p.score.beat.id==='libation'?t:p.score.scene.id==='original80.078.requiem'?0:1;
    const r=libationAt(f);
    silk.current.position.fromArray(r.silk);
    silk.current.scale.setScalar(1-r.burn);
    silk.current.rotation.z=.172*Math.sin(15*f);
    silk.current.visible=r.burn<.999;
    const flameNow=between(f,.171,.513,.113);
    flame.current.scale.set(.26+.809*flameNow,.093+flameNow*(.777+.23*Math.sin(92*t)),.26+.6*flameNow);
    flame.current.visible=f<.69;
    light.current.intensity=.257+.727*flameNow;
    cup.current.position.fromArray(r.cup);cup.current.rotation.x=r.angle;
    tea.current.visible=r.spent<.999;tea.current.scale.x=tea.current.scale.z=1-.816*r.spent;
    tea.current.rotation.x=-r.angle*.821;tea.current.position.y=.019-.037*r.spent;
    tea.current.position.z=.026*r.pour;
    pour.current.position.fromArray(r.lip);
    const size=between(f,.553,.703,.043);
    pour.current.visible=size>.005;
    pour.current.scale.set(size,clamp((f-.549)*13)*r.lip[1],size);
  });
  return <>
    <primitive object={table} dispose={null}/>
    <group ref={silk} position={silkRest} name="silk-offering">
      {[0,1,2].map(i=><mesh position-y={.009*i} rotation-y={.042*i} key={i}><boxGeometry args={[.201,.013,.155]}/><meshStandardMaterial color="#eff3e5"/></mesh>)}
      <mesh position-y={.012}><boxGeometry args={[.033,.037,.159]}/><meshStandardMaterial color="#a97d53"/></mesh>
    </group>
    <group ref={cup} position={cupRest} name="maple-tea">
      <PorcelainCup filled={false}/>
      <mesh ref={tea} position-y={.013}><cylinderGeometry args={[.052,.05,.006,18]}/><meshStandardMaterial color="#b47b37"/></mesh>
    </group>
    <group name="tea-stream" ref={pour}>
      <mesh position={[0,-.5,.069]} rotation-x={-.133}>
        <cylinderGeometry args={[.008,.002,1,7]}/><meshStandardMaterial color="#edb774" transparent opacity={.81}/>
      </mesh>
    </group>
    <group ref={flame} position={fireBowl}>
      {[-1,0,1].map(i=><mesh key={i} position={[.044*i,.087,.022*i]} rotation-z={-.193*i} scale={[.048,.118,.043]}>
        <sphereGeometry args={[1,8,7]}/><meshBasicMaterial transparent depthWrite={false} opacity={.82}
          color={i===0?'#fff3a2':'#ffab4c'} blending={T.AdditiveBlending}/>
      </mesh>)}
    </group>
    <pointLight ref={light} position={[.414,1.013,.695]} color="#ffaf5f" distance={2.052}/>
  </>;
}

function FigureInShadow(p:Props){
  const actor=useRef<T.Group>(null);
  useFrame(()=>{
    if(!actor.current)return;
    const {enter,x,z}=shadowAt(p.phase.current);
    actor.current.position.set(x,.013*Math.sin(enter*9),z);
    actor.current.visible=enter>.01;
  });
  // A short anonymous silhouette. This cut does not request the model
  // or portrait revealed in the following chapter.
  return <group name="figure-behind-rock" ref={actor}>
    <mesh position-y={1.381} scale={[.113,.158,.13]}><sphereGeometry args={[1,12,9]}/><meshStandardMaterial color="#242f35"/></mesh>
    <mesh position-y={1.043}><cylinderGeometry args={[.136,.214,.469,16]}/><meshStandardMaterial color="#32444d"/></mesh>
    <mesh position-y={.512}><cylinderGeometry args={[.156,.232,.722,15]}/><meshStandardMaterial color="#263640"/></mesh>
  </group>;
}

function AtTheFlowers(p:Props){
  const geometry=useMemo(hibiscusBank,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  const id=p.score.scene.id;
  const daytime=id==='original80.078.flower-spirit';
  return <>
    <mesh name="hibiscus-bank" geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors side={T.DoubleSide} roughness={.77}/>
    </mesh>
    {!daytime&&<Offerings {...p}/>}
    {p.score.scene.chapter===78&&!daytime&&<Elegy {...p}/>}
    {id==='original80.078.revisit'&&p.score.beat.id==='moment'&&<FigureInShadow {...p}/>}
  </>;
}

export function RequiemProps(p:Props){
  return hibiscusScene(p.score)?<AtTheFlowers {...p}/>:null;
}
