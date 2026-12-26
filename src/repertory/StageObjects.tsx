import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {StageShot as Shot} from './stagePhase';
import {brushTip,fanSector,fanTear,flowerLot,handover,hurledStone,incenseLeft,jadeKnot,skirtPosition} from './movement';
import {writingAtDesk} from './blocking';
import {BoundVolume} from './Props';
import {HouseholdScene} from './HouseholdScene';
import OldKerchiefs from './KerchiefPair';
import {afterDelivery,deliverShot,poemShot,railingShot} from './oldKerchiefs';

const pi=Math.PI;

function Transfer(props:Shot){
  const ref=useRef<THREE.Group>(null);
  const event=handover(props.score,0);
  useFrame(()=>{
    const transfer=handover(props.score,props.phase.current);
    if(!ref.current||!transfer)return;
    ref.current.position.fromArray(transfer.position);
    ref.current.rotation.x=transfer.tilt;
    ref.current.userData.owner=transfer.owner;
  });
  if(!event)return null;
  return <group name="handover" ref={ref}>
    {event.book?<BoundVolume phase={props.phase} late/>:
      [-1,1].map(s=><group key={s} rotation-y={s*.128} position={[.032*s,s*.006,.019*s]}>
        <mesh castShadow><boxGeometry args={[.19,.009,.143]}/><meshStandardMaterial color={props.score.beat.id==='pass'?'#edd6a1':'#f1eddf'}/></mesh>
        {[-1,1].map(u=><mesh key={u} position={[0,.005,.056*u]}><boxGeometry args={[.178,.001,.003]}/><meshStandardMaterial color="#98a397"/></mesh>)}
      </group>)}
  </group>;
}

/** The tear follows two scored pleats. The three independent sectors break
 * away only after their joining paper reaches that tear in the timeline. */
function FanLeaf({first,last,index,...props}:Shot&{first:number;last:number;index:number}){
  const pivot=useRef<THREE.Group>(null);
  const geometry=useMemo(()=>{
    const mesh=new THREE.BufferGeometry();
    const points=[],colors=[],faces=[];
    for(let i=first;i<=last;i++){
      const angle=(i-10)*.104;
      const s=Math.sin(angle),c=Math.cos(angle),shade=i%2?.80:1;
      for(let j=0;j<5;j++){
        const r=[.081,.128,.156,.199,.211][j];
        points.push(r*s,r*c-.075,(i%2)*.009);
        const tint=j===4?'#b3884a':j===2&&i%5<2?'#68877a':'#f4d9a0';
        colors.push(...new THREE.Color(tint).multiplyScalar(shade).toArray());
        if(i!==first&&j!==0){
          const v=(i-first)*5+j;
          faces.push(v,v-1,v-6,v,v-6,v-5);
        }
      }
    }
    mesh.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    mesh.setIndex(faces);mesh.computeVertexNormals();
    return mesh;
  },[first,last]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame(()=>{
    const ref=pivot.current;if(!ref)return;
    const t=props.phase.current;
    const {position,rotation}=fanSector(fanTear(props.score,t),t,index);
    ref.position.fromArray(position);
    ref.rotation.set(...rotation);
  });
  return <group ref={pivot} name={'fold-'+index}>
    <mesh geometry={geometry} castShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={.78}/></mesh>
    {Array.from({length:last-first+1},(_,n)=><group key={n} rotation-z={-(first+n-10)*.104} position={[0,-.075,-.002]}>
      <mesh position-y={.045}><boxGeometry args={[.005,.097,.006]}/><meshStandardMaterial color="#9f6838"/></mesh>
    </group>)}
  </group>;
}
function FanShreds(){
  return <group position={[.39,.022,.51]}>
    {[-1,0,1].map(i=><group key={i} position-x={i*.136} rotation-y={.43*i-.38}>
      <mesh castShadow rotation-x={-pi/2}><ringGeometry args={[.095,.202,13,1,.097,.804]}/><meshStandardMaterial color="#f3d394" side={THREE.DoubleSide}/></mesh>
      <mesh position={[.043,0,.012]} rotation-z={1.51}><cylinderGeometry args={[.004,.007,.163,7]}/><meshStandardMaterial color="#815034"/></mesh>
    </group>)}
  </group>;
}

function Knot(props:Shot){
  const jewel=useRef<THREE.Group>(null),cord=useRef<THREE.Group>(null),scissors=useRef<THREE.Group>(null);
  const cut=props.score.beat.id==='cut';
  useFrame(()=>{
    if(!jewel.current||!cord.current||!scissors.current)return;
    const m=jadeKnot(cut?props.phase.current:0);
    jewel.current.position.fromArray(m.jewel);
    cord.current.position.fromArray(m.tassel);
    cord.current.rotation.set(m.drop*1.48,.11,.163*Math.sin(props.phase.current*19)+m.drop*.22);
    scissors.current.visible=cut;
    scissors.current.rotation.y=-.22;
    scissors.current.children.forEach((q,i)=>q.rotation.z=(i?1:-1)*m.scissors);
  });
  return <>
    <group ref={jewel} name="talisman">
      <mesh scale={[.041,.058,.021]}><sphereGeometry args={[1,21,11]}/><meshStandardMaterial roughness={.16} metalness={.08} color="#a9d8bf"/></mesh>
      <mesh scale={[.81,1.06,.86]}><torusGeometry args={[.054,.004,6,35]}/><meshStandardMaterial color="#e4b974"/></mesh>
      <mesh position-y={-.079}><cylinderGeometry args={[.006,.005,.044,8]}/><meshStandardMaterial color="#971e29"/></mesh>
    </group>
    <group ref={cord} name="tassel">
      {[-2,-1,0,1,2].map(j=><mesh key={j} position-x={j*.006} rotation-z={j*.08}>
        <cylinderGeometry args={[.004,.008,.15,7]}/><meshStandardMaterial color={j%2?'#ba4232':'#e07a4b'}/>
      </mesh>)}
      <mesh position-y={.061}><sphereGeometry args={[.018,10,7]}/><meshStandardMaterial color="#e5b158"/></mesh>
    </group>
    <group ref={scissors} name="scissors" position={[-.018,.968,.373]}>
      {[-1,1].map(i=><group key={i}>
        <mesh><boxGeometry args={[.218,.011,.008]}/><meshStandardMaterial color="#b2bab7" metalness={.34}/></mesh>
        <mesh position={[.109,.015*i,.003*i]}><torusGeometry args={[.024,.006,6,15]}/><meshStandardMaterial color="#a07641"/></mesh>
      </group>)}
    </group>
  </>;
}

// The carved bamboo tube is mentioned in chapter 63, paragraph 4.
function LotTube(){
  return <group name="bamboo-lots" position={[-.291,.773,.405]}>
    <mesh position-y={.056} castShadow>
      <cylinderGeometry args={[.052,.047,.112,18,1,true]}/>
      <meshStandardMaterial color="#965936" side={THREE.DoubleSide}/>
    </mesh>
    {[.014,.092,.111].map(y=><mesh key={y} position-y={y} rotation-x={Math.PI/2}>
      <torusGeometry args={[.047+.044*y,.004,5,18]}/><meshStandardMaterial color="#c99352"/>
    </mesh>)}
    {[-1,1].map(s=><mesh key={s} position={[0,.078,.027*s]} rotation={[s*-.053,0,s*.18]}>
      <boxGeometry args={[.035,.151,.007]}/><meshStandardMaterial color="#e8c795"/>
    </mesh>)}
  </group>;
}

function Lot(props:Shot){
  const root=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!root.current)return;
    const {point,yaw,turn}=flowerLot(props.score,props.phase.current);
    root.current.position.fromArray(point);root.current.rotation.set(.08,yaw,turn);
  });
  return <group ref={root} name="peony-slip">
    <mesh position-y={.066} castShadow><boxGeometry args={[.068,.256,.009]}/><meshStandardMaterial color="#eec78c"/></mesh>
    {Array.from({length:9},(_,i)=><mesh key={i} position={[.012*Math.sin(i*2.6),.152+.013*Math.cos(i*2.6),.006+i*.0006]} scale={[.013,.009,.002]}>
      <sphereGeometry args={[1,9,8]}/><meshStandardMaterial color={i%2?'#923f3b':'#e2807f'}/>
    </mesh>)}
    <mesh position={[0,.133,.005]} rotation-z={.25}><boxGeometry args={[.003,.034,.002]}/><meshStandardMaterial color="#5f8658"/></mesh>
  </group>;
}

export function Pebble({phase,waterY}:Pick<Shot,'phase'>&{waterY?:number}){
  const ref=useRef<THREE.Mesh>(null);
  useFrame(()=>{
    if(!ref.current)return;
    const t=phase.current;
    ref.current.position.fromArray(hurledStone(t,waterY));ref.current.visible=t<.645;
  });
  return <mesh ref={ref} name="moon-pebble" castShadow={waterY===undefined}><dodecahedronGeometry args={[.033,0]}/><meshStandardMaterial color="#c7c0a0"/></mesh>;
}

function WrittenLeaf(props:Shot){
  const strokes=useRef<THREE.InstancedMesh>(null);
  const values=useMemo(()=>{
    const matrix=new THREE.Object3D();
    const n=45;
    return Array.from({length:n},(_,i)=>{
      const [x,,z]=brushTip(props.score,(i+.12)/n);
      matrix.position.set(x,.781,z);
      matrix.rotation.y=Math.sin(i*134)*.73;
      matrix.scale.set(.006+.005*Math.cos(i*6),.001,.0036);
      matrix.updateMatrix();return matrix.matrix.clone();
    });
  },[props.score]);
  useFrame(()=>{
    const pen=strokes.current;if(!pen)return;
    if(pen.count===0||!pen.userData.written){
      values.forEach((m,i)=>pen.setMatrixAt(i,m));pen.instanceMatrix.needsUpdate=true;pen.userData.written=true;
    }
    pen.count=Math.floor(values.length*props.phase.current);
  });
  const z=brushTip(props.score,0)[2]+.076;
  return <group name="writing-paper">
    {props.score.id!==poemShot&&<>
      <mesh position={[.046,.775,z]}><boxGeometry args={[.401,.008,.246]}/><meshStandardMaterial color="#f7e8cb"/></mesh>
      {[-1,1].map(i=><mesh key={i} position={[.046,.779,z+.111*i]}><boxGeometry args={[.38,.001,.003]}/><meshStandardMaterial color="#b49a71"/></mesh>)}
    </>}
    <instancedMesh key={props.score.id} ref={strokes} args={[undefined,undefined,values.length]} frustumCulled={false}>
      <boxGeometry/><meshStandardMaterial color="#372720"/>
    </instancedMesh>
  </group>;
}

function IncenseSmoke(props:Shot){
  const ref=useRef<THREE.InstancedMesh>(null);
  const item=useMemo(()=>new THREE.Object3D(),[]);
  useFrame(()=>{
    if(!ref.current)return;
    const t=props.phase.current;
    const h=.913+.27*incenseLeft(props.score,t);
    for(let i=0;i<42;i++){
      const v=i/42;
      const swirl=Math.sin(v*7.21-t*6.47);
      item.position.set(-.805+v*(.047*swirl-.031*v),h+v*.45,.734+v*.046*Math.cos(v*8-t*7));
      item.scale.set(.005+.009*v,.009,.004);item.updateMatrix();
      ref.current.setMatrixAt(i,item.matrix);
    }
    ref.current.instanceMatrix.needsUpdate=true;
  });
  return <instancedMesh ref={ref} args={[undefined,undefined,42]} frustumCulled={false}>
    <sphereGeometry args={[1,6,5]}/><meshBasicMaterial transparent opacity={.088} depthWrite={false} color="#fffbee"/>
  </instancedMesh>;
}

function FoldedSkirt(props:Shot){
  const holder=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!holder.current)return;
    const {x,y,z}=skirtPosition(props.phase.current);
    holder.current.position.set(x,y,z);
  });
  return <group ref={holder} name="folded-skirt">
    {[0,1,2].map(i=><mesh key={i} position-y={.023*i}><boxGeometry args={[.326,.026,.208]}/><meshStandardMaterial color={i===1?'#bbc6a9':'#d3daba'}/></mesh>)}
    <mesh position={[.08,.076,.021]}><boxGeometry args={[.016,.004,.16]}/><meshStandardMaterial color="#edcaa4"/></mesh>
  </group>;
}

export function StageObjects(props:Shot) {
  const p=props.score,b=p.beat.id;
  const kerchiefs=p.id===railingShot||p.id===deliverShot||p.id===poemShot||afterDelivery(p.id);
  return <>
    <HouseholdScene {...props}/>
    {kerchiefs?<OldKerchiefs {...props}/>:handover(p,0)&&<Transfer {...props}/>}
    {p.scene.id.endsWith('031.revisit')&&(b==='gather'?<FanShreds/>:<>
      <FanLeaf {...props} first={0} last={6} index={-1}/>
      <FanLeaf {...props} first={6} last={14} index={0}/>
      <FanLeaf {...props} first={14} last={20} index={1}/>
    </>)}
    {p.scene.id.endsWith('029.revisit')&&<Knot {...props}/>}
    {p.scene.id.endsWith('flower-lots')&&<><LotTube/><Lot {...props}/></>}
    {p.scene.id.endsWith('062.skirt')&&<FoldedSkirt {...props}/>}
    {p.set==='stream'&&b==='water'&&<Pebble {...props}/>}
    {writingAtDesk(p)&&p.id!=='original80.064.revisit/moment'&&<WrittenLeaf {...props}/>}
    {p.scene.id.endsWith('poetry-club')&&['timer','transcribe','first-drafts','finish'].includes(b)&&<IncenseSmoke {...props}/>}
  </>;
}
