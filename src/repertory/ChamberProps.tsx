import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {altarAt,brothAt,candleAt,heldInk,mirrorAt,schoolAt} from './chamberActions';
import {between,clamp,ease,sceneCode,type XYZ} from './staging';
import type {StageShot as Shot} from './stagePhase';

const pi=Math.PI;
const brass='#ba8d48',ceramic='#dadcc9';
const rand=(i:number)=>Math.sin(218.91*i+697.377)*.5+.5;

/** Use an original ink drawing for the mirror reverse and the shadow play.
 * Neither screen supplies an unobserved performer to the room. */
function drawing(kind:'skull'|'mouse'|'lady'){
  const c=document.createElement('canvas');
  c.width=384;c.height=384;
  const g=c.getContext('2d')!;
  g.translate(192,192);
  g.fillStyle='#472e26';
  const fill=(d:string)=>g.fill(new Path2D(d));
  g.lineJoin='round';g.lineCap='round';
  if(kind==='skull'){
    g.beginPath();g.arc(0,0,183,0,pi*2);g.fill();
    g.strokeStyle='#b79b63';g.lineWidth=4;g.stroke();
    g.fillStyle='#d2c696';
    fill('M-31 86Q-61 78 -46 40Q-78 32 -64 9C-122 -93 -32 -122 1 -123C59 -125 117 -77 64 8Q76 32 45 39Q57 82 31 88V107H-31Z');
    g.fillStyle='#48382d';
    for(const x of [-37,37]){
      g.beginPath();g.ellipse(x,-15,23,27,x*.013,0,pi*2);g.fill();
    }
    fill('M0 -15L-13 20L0 15L14 20Z');
    g.lineWidth=4;g.strokeStyle=g.fillStyle;
    g.stroke(new Path2D('M-47 53Q-1 61 44 53M-30 45L-26 70M-13 45L-10 73M7 45L6 72M25 45L26 70'));
    g.strokeStyle='#b79355';
    g.stroke(new Path2D('M-32 94L-52 153M33 94L52 153M-39 116Q0 139 41 116M-51 136Q0 159 52 136'));
  }else if(kind==='mouse'){
    fill('M-79 32C-82 -2 -12 -65 58 -16L98 17L44 25Q2 59 -79 32');
    for(const x of [23,54]){g.beginPath();g.arc(x,-24,18,0,pi*2);g.fill()}
    g.strokeStyle=g.fillStyle;g.lineWidth=6;
    g.stroke(new Path2D('M-65 19C-173 62 -118 -77 -157 -65M-27 35L-36 51H-9M39 17L50 42L73 36'));
    g.fillStyle='#f4d28c';g.beginPath();g.arc(68,0,4,0,pi*2);g.fill();
    g.fillStyle='#693f28';g.beginPath();g.ellipse(114,43,25,36,.72,0,pi*2);g.fill();
  }else{
    fill('M-37 -80C-70 -151 34 -137 35 -94Q52 -49 25 -46L22 -31Q65 -32 87 9L113 -41L144 -24L95 66L44 41L67 149H-58L-40 60L-117 78L-132 41Q-79 26 -59 -6L-18 -34L-23 -51Q-45 -55 -37 -80');
    g.beginPath();g.arc(-9,-127,22,0,pi*2);g.fill();
    g.strokeStyle=g.fillStyle;g.lineWidth=5;
    g.stroke(new Path2D('M-58 -104L32 -131M-49 -108L-41 -67M120 -34L126 -62L137 -65'));
  }
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function Illustration({kind}:{kind:Parameters<typeof drawing>[0]}){
  const texture=useMemo(()=>drawing(kind),[kind]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh>
    <planeGeometry args={[1,1]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide}/>
  </mesh>;
}

function Mirror(p:Shot){
  const root=useRef<THREE.Group>(null),surface=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!root.current||!surface.current)return;
    const m=mirrorAt(p.phase.current);
    root.current.position.fromArray(m.hand);
    root.current.rotation.set(.19-.879*m.lower,m.turn+.11,.118);
    surface.current.visible=m.lower<.5;
  });
  return <group ref={root} name="bronze-mirror">
    <mesh position-y={.04}><cylinderGeometry args={[.014,.021,.241,12]}/><meshStandardMaterial color={brass} metalness={.447}/></mesh>
    <group position-y={.223}>
      <mesh rotation-x={pi/2} castShadow><cylinderGeometry args={[.155,.155,.018,45]}/><meshStandardMaterial metalness={.45} color="#ccafa0" roughness={.337}/></mesh>
      <mesh><torusGeometry args={[.152,.012,7,44]}/><meshStandardMaterial metalness={.42} color={brass}/></mesh>
      <group ref={surface} position-z={.011} scale={.307}><Illustration kind="skull"/></group>
      {Array.from({length:15},(_,i)=><mesh key={i} position={[.154*Math.cos(i*pi*2/15),.154*Math.sin(i*pi*2/15),.004]}>
        <sphereGeometry args={[.015,8,7]}/><meshStandardMaterial color={i%3?'#ac8e52':'#497665'}/>
      </mesh>)}
      <mesh rotation-x={pi/2} position-z={-.012}><cylinderGeometry args={[.127,.125,.004,37]}/><meshStandardMaterial color="#c6c8b5" metalness={.207}/></mesh>
    </group>
  </group>;
}

function Fable(p:Shot){
  const moon=useRef<THREE.Group>(null),mouse=useRef<THREE.Group>(null),lady=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!moon.current||!mouse.current||!lady.current)return;
    const t=p.phase.current,enter=between(t,.126,.797,.132);
    moon.current.visible=enter>.013;
    moon.current.scale.setScalar(enter);
    mouse.current.position.set(-.217+.23*ease(t,.169,.423),-.011+.022*Math.sin(95*t),.006);
    const turn=ease(t,.466,.527);
    mouse.current.scale.setScalar(.621*(1-turn));lady.current.scale.setScalar(.56*turn);
    mouse.current.visible=turn<1;lady.current.visible=turn>0;
  });
  return <group ref={moon} position={[.054,1.449,.251]} name="fable-lantern">
    <mesh><circleGeometry args={[.359,64]}/><meshBasicMaterial color="#ffedbb"/></mesh>
    <mesh><torusGeometry args={[.361,.01,6,51]}/><meshStandardMaterial color={brass}/></mesh>
    <group ref={mouse}><Illustration kind="mouse"/></group>
    <group ref={lady} position-z={.009}><Illustration kind="lady"/></group>
  </group>;
}

function InkStone(p:Shot){
  const stone=useRef<THREE.Group>(null),pot=useRef<THREE.Group>(null),caseRef=useRef<THREE.Group>(null);
  const chips=useRef<THREE.InstancedMesh>(null),stains=useRef<THREE.InstancedMesh>(null);
  const item=useMemo(()=>new THREE.Object3D(),[]);
  useFrame(()=>{
    if(!stone.current||!pot.current||!caseRef.current||!chips.current||!stains.current)return;
    const m=schoolAt(p.phase.current),v=m.scatter;
    stone.current.position.fromArray(m.stone);
    stone.current.rotation.set(.11*(1-v),3.62*m.fly,3.127*m.fly);
    pot.current.visible=v===0;chips.current.visible=v>0;stains.current.visible=v>0;
    caseRef.current.position.fromArray(m.casePoint);caseRef.current.rotation.z=m.tilt;
    for(let i=0;i<24;i++){
      const u=rand(i),a=i*2.435;
      item.position.set(-.072+Math.sin(a)*(.071+u*.13)*v,.733+(.083+.39*u)*4*v*(1-v),.817+Math.cos(a)*v*.149);
      item.rotation.set(a+v*6,a*3*v,.16*(1-v));item.scale.set(.015+.027*u,.017,.011);
      item.updateMatrix();chips.current.setMatrixAt(i,item.matrix);
      const drop=clamp(v*2-rand(i+3));
      item.position.set(-.076+.846*Math.cos(a)*drop,.724+.273*4*drop*(1-drop),.811+.109*Math.sin(a)*drop);
      const r=.044*rand(i+2)+.005;
      item.scale.set(r*(1-.372*u),.004,r);
      item.rotation.set(.16*(1-drop),u*3,.104*(1-drop));item.updateMatrix();
      stains.current.setMatrixAt(i,item.matrix);
    }
    chips.current.instanceMatrix.needsUpdate=true;stains.current.instanceMatrix.needsUpdate=true;
  });
  return <>
    <group position={heldInk} name="restrained-inkstone">
      <mesh><boxGeometry args={[.161,.053,.106]}/><meshStandardMaterial color="#504439"/></mesh>
      <mesh position-y={.027}><boxGeometry args={[.125,.004,.081]}/><meshStandardMaterial color="#251e1c"/></mesh>
    </group>
    <group name="thrown-inkstone" ref={stone}>
      <mesh><boxGeometry args={[.157,.041,.119]}/><meshStandardMaterial color="#3c3831"/></mesh>
      <mesh position-y={-.021}><boxGeometry args={[.125,.006,.09]}/><meshStandardMaterial color="#201c18"/></mesh>
    </group>
    <group ref={pot} position={[-.072,.713,.817]}>
      <mesh position-y={.066} scale={[.067,.071,.068]}><sphereGeometry args={[1,19,12]}/><meshStandardMaterial color="#7f9b90"/></mesh>
      <mesh position-y={.12}><cylinderGeometry args={[.037,.031,.066,14]}/><meshStandardMaterial color={ceramic}/></mesh>
    </group>
    <instancedMesh ref={chips} args={[undefined,undefined,24]} frustumCulled={false}>
      <tetrahedronGeometry args={[1,0]}/><meshStandardMaterial color="#c1d4c2"/>
    </instancedMesh>
    <instancedMesh ref={stains} args={[undefined,undefined,24]} frustumCulled={false}>
      <sphereGeometry args={[1,7,4]}/><meshStandardMaterial color="#231f1b" roughness={.183}/>
    </instancedMesh>
    <group ref={caseRef} name="school-case">
      <mesh castShadow><boxGeometry args={[.302,.097,.224]}/><meshStandardMaterial color="#845038"/></mesh>
      <mesh position-y={.036}><boxGeometry args={[.314,.019,.237]}/><meshStandardMaterial color="#ad8453"/></mesh>
      <mesh position={[0,.018,.116]}><boxGeometry args={[.041,.039,.008]}/><meshStandardMaterial color={brass}/></mesh>
    </group>
  </>;
}

function Candle(p:Shot){
  const move=useRef<THREE.Group>(null),flame=useRef<THREE.Group>(null),light=useRef<THREE.PointLight>(null);
  useFrame(()=>{
    if(!move.current||!flame.current||!light.current)return;
    const t=p.phase.current,m=candleAt(t);
    move.current.position.fromArray(m.base);
    move.current.rotation.z=m.tilt;
    flame.current.scale.setScalar(m.light);
    flame.current.rotation.z=-m.tilt+.109*Math.sin(t*106);
    light.current.intensity=m.light*(1.869+.27*Math.sin(151*t));
  });
  return <>
    <mesh position={[-.182,.397,.451]}><cylinderGeometry args={[.059,.081,.793,13]}/><meshStandardMaterial color="#753f30"/></mesh>
    <mesh position={[-.182,.784,.451]}><cylinderGeometry args={[.239,.217,.058,22]}/><meshStandardMaterial color="#92563b"/></mesh>
    <group ref={move} name="wax-lamp">
      <mesh position-y={.069}><cylinderGeometry args={[.018,.052,.138,11]}/><meshStandardMaterial color={brass}/></mesh>
      <mesh position-y={.142}><cylinderGeometry args={[.091,.063,.037,21]}/><meshStandardMaterial color={brass} metalness={.413}/></mesh>
      <mesh position-y={.231}><cylinderGeometry args={[.022,.024,.151,15]}/><meshStandardMaterial color="#e0a75a"/></mesh>
      <group ref={flame} position-y={.337}>
        <mesh scale={[.017,.048,.017]}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial color="#ffe290" toneMapped={false}/></mesh>
      </group>
      <pointLight ref={light} position-y={.341} color="#ffa342" distance={2.472}/>
    </group>
  </>;
}

function Soup(p:Shot){
  const bowl=useRef<THREE.Group>(null),droplets=useRef<THREE.InstancedMesh>(null);
  const temp=useMemo(()=>new THREE.Object3D(),[]);
  const drops=useMemo(()=>Array.from({length:25},(_,i)=>{
    const delay=.419+.095*rand(i);
    return {delay,origin:brothAt(delay).lip,radius:.009+.009*rand(i+8)};
  }),[]);
  useFrame(()=>{
    if(!bowl.current||!droplets.current)return;
    const t=p.phase.current,m=brothAt(t);
    bowl.current.position.fromArray(m.bowl);bowl.current.rotation.z=m.tilt;
    for(let i=0;i<drops.length;i++){
      const {delay,origin:[x,y,z],radius}=drops[i];
      const f=clamp((t-delay)/.175);
      temp.position.set(x+f*(.139+.099*rand(i+4)),y+.096*f-1.146*f*f,z+f*(.147*rand(i+3)-.064));
      temp.rotation.z=-1+f;
      temp.scale.setScalar(t<=delay||f===1?0:radius);
      temp.scale.y*=1.321+2.9*f;
      temp.updateMatrix();
      droplets.current.setMatrixAt(i,temp.matrix);
    }
    droplets.current.instanceMatrix.needsUpdate=true;
  });
  return <>
    <group ref={bowl} name="soup-bowl">
      <mesh><cylinderGeometry args={[.108,.049,.083,22]}/><meshStandardMaterial color={ceramic} roughness={.239}/></mesh>
      <mesh position-y={.043}><cylinderGeometry args={[.097,.102,.005,22]}/><meshStandardMaterial color="#b67e3c"/></mesh>
      {[-.029,.04].map((h,i)=><mesh key={i} position-y={h} rotation-x={pi/2}>
        <torusGeometry args={[i?.107:.059,.005,6,22]}/><meshStandardMaterial color="#427084"/></mesh>)}
    </group>
    <instancedMesh ref={droplets} args={[undefined,undefined,25]} frustumCulled={false}>
      <sphereGeometry args={[1,7,5]}/><meshStandardMaterial color="#d6a560" transparent opacity={.727} depthWrite={false}/>
    </instancedMesh>
  </>;
}

function Offering(p:Shot){
  const incense=useRef<THREE.Group>(null),smoke=useRef<THREE.InstancedMesh>(null);
  const air=useMemo(()=>new THREE.Object3D(),[]);
  const spot:XYZ=[-.097,.71,-.16];
  useFrame(()=>{
    if(!smoke.current||!incense.current)return;
    const t=p.phase.current,{tip,tilt}=altarAt(t);
    incense.current.position.fromArray(tip);
    incense.current.rotation.z=tilt;
    for(let i=0;i<32;i++){
      const age=(t*2.656+i/32)%1;
      air.position.set(tip[0]-.277*Math.sin(tilt)+.092*Math.sin(6*age+t*21)*age,
        tip[1]+.277*Math.cos(tilt)+.682*age,tip[2]-.213*age);
      air.scale.setScalar(.013+.056*age);
      air.scale.y*=1.69;
      air.updateMatrix();smoke.current.setMatrixAt(i,air.matrix);
    }
    smoke.current.instanceMatrix.needsUpdate=true;smoke.current.visible=t>.14;
  });
  return <>
    <mesh position={[spot[0],.327,spot[2]]}><cylinderGeometry args={[.086,.157,.666,8]}/><meshStandardMaterial color="#755344"/></mesh>
    <mesh position={[spot[0],.657,spot[2]]}><boxGeometry args={[.459,.075,.457]}/><meshStandardMaterial color="#865544"/></mesh>
    <group name="offering" position={spot}>
      <mesh position-y={.089} scale={[.142,.087,.142]}><sphereGeometry args={[1,20,12]}/><meshStandardMaterial color="#557969" metalness={.41}/></mesh>
      <mesh position-y={.14}><cylinderGeometry args={[.107,.094,.059,16]}/><meshStandardMaterial color="#866944"/></mesh>
      <mesh position-y={.164} rotation-x={pi/2}><torusGeometry args={[.117,.014,8,26]}/><meshStandardMaterial color={brass}/></mesh>
      {[-1,1].map(x=><mesh position={[.146*x,.138,0]} key={x}><torusGeometry args={[.036,.009,6,17]}/><meshStandardMaterial color={brass}/></mesh>)}
    </group>
    <group ref={incense}>
      {[-1,0,1].map(i=><group key={i} rotation-z={i*.049}>
        <mesh position-y={.128}><cylinderGeometry args={[.004,.004,.293,6]}/><meshStandardMaterial color="#8e3922"/></mesh>
        <mesh position-y={.277}><sphereGeometry args={[.006,7,6]}/><meshBasicMaterial color="#e35228"/></mesh>
      </group>)}
    </group>
    <instancedMesh frustumCulled={false} ref={smoke} args={[undefined,undefined,32]}>
      <sphereGeometry args={[1,8,5]}/><meshBasicMaterial transparent depthWrite={false} opacity={.073} color="#eee4cf"/>
    </instancedMesh>
  </>;
}

export function ChamberProps(p:Shot){
  switch(sceneCode(p.score.scene)){
    case '009.revisit':return <InkStone {...p}/>;
    case '012.revisit':return <Mirror {...p}/>;
    case '019.revisit':return <Fable {...p}/>;
    case '025.lamp':return <Candle {...p}/>;
    case '035.revisit':return <Soup {...p}/>;
    case '043.revisit':return <Offering {...p}/>;
    default:return null;
  }
}
