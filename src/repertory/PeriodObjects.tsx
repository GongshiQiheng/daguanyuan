import {useEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
import type {StageShot as Shot} from './stagePhase';
import {sceneCode,between,ease} from './staging';
import {BirdCage} from './BirdCage';
import {lyingDown} from './blocking';
import {LostPages} from './ManuscriptProps';
import {embroidery,jadeAt,looseItem,roseCount,roseCut,traced,veilAt} from './stageActions';

const pi=Math.PI;
const fraction=(i:number)=>Math.abs(Math.sin(i*931.618)*33497)%1;
const gold='#d3ad63';

function Jewel({loop=false}:{loop?:boolean}){
  return <>
    <mesh scale={[.041,.052,.019]} castShadow><sphereGeometry args={[1,23,15]}/><meshStandardMaterial color="#abe0bc" metalness={.09} roughness={.161}/></mesh>
    <mesh scale={[.767,1,.91]}><torusGeometry args={[.05,.004,6,29]}/><meshStandardMaterial color={gold} metalness={.41}/></mesh>
    <mesh position-y={.058}><torusGeometry args={[.012,.004,7,14]}/><meshStandardMaterial color={gold}/></mesh>
    <mesh position-y={-.077}><cylinderGeometry args={[.004,.011,.053,7]}/><meshStandardMaterial color="#902333"/></mesh>
    {loop&&<mesh position-y={.123}><torusGeometry args={[.062,.003,5,33]}/><meshStandardMaterial color="#903126"/></mesh>}
  </>;
}

function ThrownJade(p:Shot){
  const ref=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!ref.current)return;
    const t=p.phase.current,m=jadeAt(p.score,t);
    ref.current.visible=m.show;
    ref.current.position.fromArray(m.point);
    ref.current.rotation.set(-1.537*m.air,.17+.45*m.air,t<.37?.267:.267+6.12*m.air);
  });
  return <group ref={ref} name="dropped-jade"><Jewel loop/></group>;
}

function BoxOfFlowers({open}:{open:boolean}){
  const height=open?.024:.077;
  return <>
    <mesh castShadow position-y={-.019}><boxGeometry args={[.302,.074,.192]}/><meshStandardMaterial color="#8e4636"/></mesh>
    <mesh position-y={.018}><boxGeometry args={[.283,.011,.178]}/><meshStandardMaterial color="#ebbc79"/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[.101*side,0,.095]}><boxGeometry args={[.017,.074,.008]}/><meshStandardMaterial color={gold}/></mesh>)}
    <mesh position-y={.002} position-z={.1}><boxGeometry args={[.036,.031,.009]}/><meshStandardMaterial color={gold}/></mesh>
    {open?<group position={[0,height,.015]}>{[-1,1].map((x,i)=><group key={x} position-x={x*.036} rotation-z={x*-.289}>
      <mesh position-y={.032}><cylinderGeometry args={[.003,.003,.107,6]}/><meshStandardMaterial color={gold}/></mesh>
      {Array.from({length:6},(_,n)=><mesh key={n} position={[Math.sin(n*pi/3)*.018,.075+Math.cos(n*pi/3)*.021,0]}>
        <sphereGeometry args={[.015,9,5]}/><meshStandardMaterial color={i?'#dc6f57':'#e89dac'}/></mesh>)}
      <mesh position={[0,.073,.009]}><sphereGeometry args={[.012,8,6]}/><meshStandardMaterial color={gold}/></mesh>
    </group>)}</group>:<mesh position-y={height-.038}><boxGeometry args={[.312,.034,.201]}/><meshStandardMaterial color="#a84230"/></mesh>}
  </>;
}

function FoldedSilk({color,accent}:{color:string;accent:string}){
  return <>
    {[-1,0,1].map(i=><mesh key={i} castShadow position-y={.021*i} rotation-y={i*.081}>
      <boxGeometry args={[.334,.026,.198]}/><meshStandardMaterial color={color}/></mesh>)}
    {[-1,1].map(i=><mesh key={i} position={[.12*i,.036,0]} rotation-y={.081}>
      <boxGeometry args={[.021,.005,.198]}/><meshStandardMaterial color={accent}/></mesh>)}
  </>;
}

function Loose(p:Shot){
  const ref=useRef<THREE.Group>(null);
  const hand=looseItem(p.score,0);
  const red=useRef<THREE.Group>(null),green=useRef<THREE.Group>(null);
  useFrame(()=>{
    const m=looseItem(p.score,p.phase.current);
    if(!ref.current||!m)return;
    ref.current.position.fromArray(m.point);
    if(m.prop==='purse')ref.current.rotation.set(Math.PI*.49*m.taking,.743,.144*m.giving);
    else ref.current.rotation.set(.122,m.dir*(.13-.21*m.taking),.048+.05*m.giving);
    if(red.current)red.current.visible=m.prop==='crimson';
    if(green.current)green.current.visible=m.prop==='green';
  });
  if(!hand)return null;
  const k=hand.prop;
  return <group ref={ref} name={'exchange-'+k}>
    {(k==='flowers'||k==='plum')&&<BoxOfFlowers open={k==='plum'}/>}
    {k==='gift'&&<>
      <mesh castShadow><boxGeometry args={[.334,.018,.182]}/><meshStandardMaterial color="#583122"/></mesh>
      <mesh position={[.071,.047,0]} scale={[.089,.037,.057]}><sphereGeometry args={[1,11,6]}/><meshStandardMaterial color="#bfcacc" roughness={.21} metalness={.26}/></mesh>
      <mesh rotation-x={pi/2} position={[-.089,.031,0]}><torusGeometry args={[.058,.016,7,29]}/><meshStandardMaterial color="#af8449"/></mesh>
    </>}
    {(k==='jade'||k==='medallion')&&<Jewel loop/>}
    {k==='beads'&&Array.from({length:19},(_,i)=><mesh key={i} position={[.073*Math.cos(i*2*pi/19),.073*Math.sin(i*2*pi/19),0]}><sphereGeometry args={[.013,7,5]}/><meshStandardMaterial color={i%5?'#7a482f':'#aac6b6'}/></mesh>)}
    {k==='purse'&&<>
      <mesh scale={[.061,.063,.025]}><sphereGeometry args={[1,17,11]}/><meshStandardMaterial color="#de8754"/></mesh>
      <mesh position-y={.068}><torusGeometry args={[.024,.005,5,12]}/><meshStandardMaterial color={gold}/></mesh>
      <mesh position-y={-.095}><cylinderGeometry args={[.005,.011,.083,7]}/><meshStandardMaterial color="#ae3841"/></mesh>
    </>}
    {k==='velvet'&&<FoldedSilk color="#cbdadb" accent="#7199a5"/>}
    {k==='crimson'&&<>
      <group ref={red}><FoldedSilk color="#b02630" accent="#fcbb62"/></group>
      <group ref={green}><FoldedSilk color="#b5bd79" accent="#f8dfaa"/></group>
    </>}
  </group>;
}

/** A shared path drives both the gold hairpin and every furrow it leaves. */
function RoseWriting(p:Shot){
  const pin=useRef<THREE.Group>(null),marks=useRef<THREE.InstancedMesh>(null);
  const count=5*roseCount;
  const trace=useMemo(()=>{
    const item=new THREE.Object3D();
    return Array.from({length:count},(_,j)=>{
      const i=Math.floor(j/5),u=j%5;
      const a=new THREE.Vector3(...roseCut(i,u/5)),b=new THREE.Vector3(...roseCut(i,(u+1)/5));
      item.position.copy(a).lerp(b,.5);
      item.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
      item.scale.set(.005,a.distanceTo(b)+.004,.005);
      item.updateMatrix();return item.matrix.clone();
    });
  },[count]);
  useFrame(()=>{
    const m=traced(p.score,p.phase.current);
    if(pin.current)pin.current.position.fromArray(m.tip);
    const ink=marks.current;
    if(ink){
      if(!ink.userData.drawn){
        trace.forEach((mat,i)=>ink.setMatrixAt(i,mat));
        ink.instanceMatrix.needsUpdate=true;ink.userData.drawn=true;
      }
      ink.count=Math.floor(5*m.n);
    }
  });
  return <group name="etched-rose">
    <instancedMesh frustumCulled={false} ref={marks} args={[undefined,undefined,count]}>
      <cylinderGeometry args={[1,1,1,5]}/><meshStandardMaterial color="#553d2b"/>
    </instancedMesh>
    {p.score.visible.some(a=>a.id==='lingguan')&&<group ref={pin} rotation={[-.293,0,.141]} name="gold-pin">
      <mesh position-y={.113}><cylinderGeometry args={[.005,.001,.225,8]}/><meshStandardMaterial color="#e3ac53" roughness={.227}/></mesh>
      <mesh position-y={.216}><torusGeometry args={[.013,.005,4,13]}/><meshStandardMaterial color={gold}/></mesh>
      <mesh position-y={.236}><sphereGeometry args={[.008,9,6]}/><meshStandardMaterial color="#cad4b7"/></mesh>
    </group>}
  </group>;
}
function Shower(p:Shot){
  const ref=useRef<THREE.InstancedMesh>(null);
  const item=useMemo(()=>new THREE.Object3D(),[]);
  useFrame(()=>{
    const mesh=ref.current;
    if(!mesh)return;
    const t=p.phase.current,n=Math.floor(371*ease(t,.13,.37));
    mesh.count=n;
    for(let i=0;i<n;i++){
      const k=(t*(12+6*fraction(2*i+5))+fraction(9*i))%1;
      item.position.set(-2.38+4.36*fraction(i+18)+.7*k,3.111*(1-k),-1.653+3.286*fraction(16*i));
      item.rotation.z=.184;
      item.updateMatrix();mesh.setMatrixAt(i,item.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  });
  return <instancedMesh ref={ref} frustumCulled={false} args={[undefined,undefined,371]}>
    <boxGeometry args={[.002,.079,.003]}/><meshBasicMaterial transparent opacity={.476} color="#d2e3df" depthWrite={false}/>
  </instancedMesh>;
}

/** Drape on the mound of the body. Two slopes extend over the mattress edge. */
function Counterpane(p:Shot){
  const green=p.score.set==='green';
  const sleeping=p.score.set==='peonies';
  const geo=useMemo(()=>{
    const geometry=new THREE.PlaneGeometry(1,1,48,32);
    const vertex=geometry.getAttribute('position');
    const colors=[];
    for(let i=0;i<vertex.count;i++){
      const s=i%49/48,v=Math.floor(i/49)/32,w=2*v-1;
      const x=-.381+1.468*s+.041*Math.sin(v*5.7);
      const z=-.544+.484*w;
      const torso=(.371-.112*ease(s,.13,.91)+.037*Math.cos(15.425*s))*Math.pow(Math.max(0,1-1.17*w*w),1.65);
      const y=.624+torso+.041*Math.cos(v*17.96+s*2.41)+.019*Math.sin(s*28)+.034*Math.sin(s*9+w*6);
      vertex.setXYZ(i,x,y,z);
      const tint=i%49===3||i%49===44?'#d9b779':s<.056||Math.abs(w)>.92?'#d5c7a4':green?'#84aba1':'#ae6256';
      colors.push(...new THREE.Color(tint).multiplyScalar(.98+.092*Math.cos(33*v)*Math.sin(37*s)).toArray());
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    return geometry;
  },[green]);
  useEffect(()=>()=>geo.dispose(),[geo]);
  if(sleeping)return null;
  return <mesh castShadow name="counterpane" geometry={geo}>
    <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={.898}/>
  </mesh>;
}
function SoftVeil(p:Shot){
  const figure=useRef<THREE.Group>(null);
  const escort=p.score.beat.id==='escort';
  useFrame(()=>{
    if(!figure.current)return;
    const m=veilAt(escort?0:p.phase.current);
    figure.current.position.fromArray(m.center);
    figure.current.rotation.z=m.side*1.31;
    figure.current.rotation.y=-m.lift*.36;
    figure.current.scale.set(1-.43*m.side,1,1-.37*m.side);
    figure.current.visible=m.side<.985;
  });
  const veil=useMemo(()=>{
    const g=new THREE.PlaneGeometry(1,1,56,16),points=g.getAttribute('position'),colors=[];
    for(let i=0;i<points.count;i++){
      const u=i%57/56,v=Math.floor(i/57)/16,theta=u*pi*2;
      const r=(.217+.096*v+.031*Math.sin(10*theta)*v)*ease(v,-.012,.247);
      points.setXYZ(i,r*Math.sin(theta),.445-.762*v+.029*v*Math.cos(7*theta),r*Math.cos(theta));
      const c=v>.86&&v<.949||Math.abs(u-.5)<.021?'#edb757':'#b3242f';
      colors.push(...new THREE.Color(c).multiplyScalar(.908+.222*Math.cos(theta*10)).toArray());
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    return g;
  },[]);
  useEffect(()=>()=>veil.dispose(),[veil]);
  return <>
    {escort&&<group name="unidentified-bride" position={[-.103,0,-.029]}>
      <mesh position-y={.581} castShadow><cylinderGeometry args={[.202,.342,.943,21]}/><meshStandardMaterial color="#8b2126"/></mesh>
      <mesh position-y={.143}><cylinderGeometry args={[.344,.345,.039,21]}/><meshStandardMaterial color={gold}/></mesh>
    </group>}
    <group name="wedding-veil" ref={figure}>
      <mesh castShadow geometry={veil}><meshStandardMaterial vertexColors side={THREE.DoubleSide}/></mesh>
    </group>
  </>;
}

function FeatherMending(p:Shot){
  const patch=useRef<THREE.Mesh>(null),item=useRef<THREE.Group>(null),needle=useRef<THREE.Group>(null);
  const strand=useRef<THREE.Mesh>(null);
  const b=p.score.beat.id;
  useFrame(()=>{
    if(!patch.current||!item.current||!needle.current||!strand.current)return;
    const m=embroidery(p.score,p.phase.current);
    item.current.position.fromArray(m.center);
    patch.current.scale.setScalar(1-m.progress*.963);
    needle.current.position.fromArray(m.pin);
    needle.current.visible=strand.current.visible=m.stitch;
    const bottom=new THREE.Vector3(m.center[0]-.016,m.center[1]+.023,m.center[2]);
    const top=needle.current.position.clone().add(new THREE.Vector3(.02,.071,0));
    const thread=strand.current;
    thread.position.copy(top).lerp(bottom,.5);
    thread.scale.y=bottom.distanceTo(top);
    thread.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),top.sub(bottom).normalize());
  });
  return <>
    <group ref={item} name="peacock-coat">
      <mesh position={[0,-.147,.154]} rotation-x={-.084}><boxGeometry args={[.431,.302,.061]}/><meshStandardMaterial color="#896536"/></mesh>
      <mesh castShadow><boxGeometry args={[.414,.032,.281]}/><meshStandardMaterial color="#326960"/></mesh>
      {Array.from({length:7},(_,i)=><group key={i} position={[(i-3)*.055,0,.162]}>
        <mesh position-y={-.157} rotation-z={(i-3)*.027}><capsuleGeometry args={[.051,.223,4,8]}/><meshStandardMaterial color={i%2?'#26685d':'#48816c'}/></mesh>
        <mesh scale={[.021,.048,.006]} position={[0,-.133,.051]}><sphereGeometry args={[1,11,6]}/><meshStandardMaterial color="#c3a650"/></mesh>
        <mesh scale={[.014,.027,.004]} position={[0,-.144,.055]}><sphereGeometry args={[1,9,5]}/><meshStandardMaterial color="#213e65"/></mesh>
      </group>)}
      <mesh position-y={.021} rotation-x={-pi/2}><torusGeometry args={[.128,.007,8,40]}/><meshStandardMaterial color="#c2995c"/></mesh>
      <mesh position-y={.021} rotation-x={-pi/2}><circleGeometry args={[.119,33]}/><meshStandardMaterial color="#c2a058"/></mesh>
      <mesh ref={patch} position-y={.024} rotation-x={-pi/2}><circleGeometry args={[.055,10]}/><meshStandardMaterial color="#392825"/></mesh>
    </group>
    <group ref={needle} name="working-needle" rotation-z={-.186}>
      <mesh position-y={.031}><cylinderGeometry args={[.002,.001,.093,6]}/><meshStandardMaterial color="#d9d4bd"/></mesh>
    </group>
    <mesh ref={strand}><cylinderGeometry args={[.0018,.0014,1,4]}/><meshStandardMaterial color="#c6ad61"/></mesh>
    {b==='thread'&&<mesh position={[-.585,1.003,.428]} rotation-z={1.92}><cylinderGeometry args={[.003,.002,.181,5]}/><meshStandardMaterial color={gold}/></mesh>}
    <group position={[.492,0,.358]} name="oil-lamp">
      <mesh position-y={.276}><cylinderGeometry args={[.034,.049,.552,14]}/><meshStandardMaterial color="#76573c"/></mesh>
      <mesh position-y={.066}><cylinderGeometry args={[.08,.126,.124,14]}/><meshStandardMaterial color="#795432"/></mesh>
      <mesh position-y={.56}><cylinderGeometry args={[.094,.057,.046,14]}/><meshStandardMaterial color={gold}/></mesh>
      <mesh position-y={.697}><cylinderGeometry args={[.033,.031,.251,13]}/><meshStandardMaterial color="#e6c38e"/></mesh>
      <mesh position-y={.864} scale={[.019,.054,.021]}><sphereGeometry args={[1,9,7]}/><meshBasicMaterial color="#ffcc64"/></mesh>
      <pointLight intensity={.593} color="#ffb752" position-y={.967} distance={1.763}/>
    </group>
  </>;
}

function SleeveCloth(p:Shot){
  const ref=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!ref.current)return;
    const k=between(p.phase.current,.35,.91,.157);
    ref.current.position.set(.294,1.425,.291);
    ref.current.scale.setScalar(k);
  });
  return <group ref={ref}>
    {[-1,0,1].map(n=><mesh key={n} position={[n*.023,-.079,.011*Math.sin(1.331*n)]} rotation-z={n*.122}>
      <boxGeometry args={[.039,.198,.008]}/><meshStandardMaterial color={n===1?'#dec7b8':'#f1e8dc'}/></mesh>)}
  </group>;
}

export function PeriodObjects(p:Shot){
  const {score}=p,b=score.beat.id,key=sceneCode(score.scene);
  return <>
    {score.visible.some(a=>lyingDown(score,a.id))&&score.set!=='peonies'&&<Counterpane {...p}/>}
    {looseItem(score,0)&&<Loose {...p}/>}
    {key==='003.revisit'&&b==='tears'&&<SleeveCloth {...p}/>}
    {key==='003.first-meeting'&&['throw-jade','soothe'].includes(b)&&<ThrownJade {...p}/>}
    {key==='030.revisit'&&<>
      <RoseWriting {...p}/>
      {b==='rain'&&<Shower {...p}/>}
    </>}
    {key==='036.revisit'&&<BirdCage {...p}/>}
    {key==='052.revisit'&&<FeatherMending {...p}/>}
    {key==='097.revisit'&&<LostPages {...p}/>}
    {key==='097.veil'&&<SoftVeil {...p}/>}
  </>;
}
