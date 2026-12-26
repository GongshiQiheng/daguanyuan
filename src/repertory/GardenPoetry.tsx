import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {StageShot as Props} from './stagePhase';
import {ease,type XYZ} from './staging';
import {flowerFold,gardenTools,kiteAction,kiteThread,petalsAt,poetryScene,randomAt} from './poetryActions';

const pi=Math.PI;

// Bake the bamboo, paper, ornament and bindings into one draw per moving part.
function craft(draw:(add:(g:THREE.BufferGeometry,color:string,at?:XYZ,turn?:XYZ,size?:XYZ)=>void)=>void){
  const parts:THREE.BufferGeometry[]=[];
  draw((shape,color,at=[0,0,0],turn=[0,0,0],size=[1,1,1])=>{
    const g=shape.index?shape.toNonIndexed():shape;
    if(g!==shape)shape.dispose();
    g.deleteAttribute('uv');
    g.scale(...size).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);
    const ink=new THREE.Color(color),count=g.getAttribute('position').count;
    const colors=new Float32Array(3*count);
    for(let i=0;i<count;i++)ink.toArray(colors,3*i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(g);
  });
  const geometry=mergeGeometries(parts)!;
  for(const g of parts)g.dispose();
  return geometry;
}
function paper(points:number[][]) {
  return new THREE.ShapeGeometry(new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y))));
}
const bead=()=>new THREE.SphereGeometry(1,12,8);
const rod=(radius:number,length:number)=>new THREE.CylinderGeometry(radius,radius,length,10);
const ring=(radius:number,thickness:number)=>new THREE.TorusGeometry(radius,thickness,6,22);

function Painted({make,sky=false,metal=false}:{make:()=>THREE.BufferGeometry;sky?:boolean;metal?:boolean}){
  const geometry=useMemo(make,[make]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}>
    {sky?<meshBasicMaterial vertexColors side={THREE.DoubleSide} fog={false}/>
      :<meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={metal?.31:.8} metalness={metal?.38:0}/>}
  </mesh>;
}

const reel=()=>craft(add=>{
  add(rod(.016,.31),'#89512c',[0,0,0],[0,0,pi/2]);
  for(const s of [-1,1]){
    add(rod(.086,.011),'#9c5027',[s*.081,0,0],[0,0,pi/2]);
    add(ring(.075,.006),'#f7cd8b',[s*.087,0,0],[0,pi/2,0]);
    add(bead(),'#c29c53',[s*.15,0,0],[0,0,0],[.014,.022,.022]);
  }
  for(let i=0;i<6;i++){
    const r=pi*i/3;
    add(rod(.009,.16),i%2?'#bc7742':'#643823',[0,.063*Math.cos(r),.063*Math.sin(r)],[0,0,pi/2]);
  }
});
const pad=()=>craft(add=>{
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.022;
    add(bead(),i%2?'#dbebdf':'#f3ead1',[x,-.057,.013*Math.sin(i*3)],[.2,0,i*.051-.087],[.023,.111,.016]);
  }
  add(new THREE.BoxGeometry(.092,.009,.016),'#5f8886',[.001,-.143,-.007]);
});
const blade=()=>craft(add=>{
  add(new THREE.BoxGeometry(.078,.012,.01),'#c1c3c7',[.015,.005,0]);
  add(paper([[0,0],[-.011,.019],[-.082,.019],[-.158,.001],[-.152,-.004]]),'#fafafa',[0,0,.007]);
  add(new THREE.BoxGeometry(.132,.005,.006),'#fdfcde',[-.073,0,.009]);
  add(ring(.023,.005),'#b9bfba',[.071,.018,0],[0,0,0],[1.321,1,1]);
  add(rod(.008,.078),'#b3b7ad',[.023,.009,0],[0,0,-1.32]);
  add(bead(),'#e4b55c',[0,0,.01],[0,0,0],[.012,.012,.008]);
});
const paintedKite=()=>craft(add=>{
  // A paper beauty, distinct from Tanchun's phoenix and Baoqin's bat.
  const panel=(points:number[][],ink:string,z:number)=>add(paper(points),ink,[0,0,z]);
  panel([[0,.398],[-.475,.221],[-.366,-.092],[-.179,-.046],[-.249,-.541],
    [0,-.603],[.249,-.541],[.179,-.046],[.366,-.092],[.475,.221]],'#582b2e',0);
  panel([[0,.383],[-.451,.208],[-.35,-.056],[-.145,-.017],[-.221,-.518],
    [0,-.57],[.221,-.518],[.145,-.017],[.35,-.056],[.451,.208]],'#f0c479',.006);
  for(const s of [-1,1]){
    panel([[0,.143],[s*.427,.193],[s*.336,-.037],[s*.109,.012],[s*.194,-.46],[0,-.482]],'#bb3f37',.013);
    panel([[s*.238,.158],[s*.345,.171],[s*.292,-.012],[s*.219,.015]],'#32787d',.019);
    for(let i=0;i<3;i++) add(bead(),'#fde49a',[s*(.065+i*.046),-.255-i*.087,.027],[0,0,0],[.014,.014,.007]);
  }
  panel([[0,.098],[-.049,.037],[-.112,-.463],[0,-.494],[.112,-.463],[.049,.037]],'#397978',.025);
  panel([[-.092,.092],[.104,.101],[.07,.038],[-.056,.029]],'#fff1c1',.03);
  add(bead(),'#27232c',[0,.249,.026],[0,0,0],[.107,.115,.025]);
  add(bead(),'#291f25',[.033,.357,.024],[0,0,0],[.067,.061,.019]);
  add(bead(),'#ffd5a3',[0,.214,.045],[0,0,0],[.081,.089,.017]);
  for(const s of [-1,1])add(bead(),'#432929',[.031*s,.229,.064],[0,0,.18*s],[.019,.005,.003]);
  add(bead(),'#ae3337',[0,.169,.063],[0,0,0],[.016,.007,.004]);
  add(bead(),'#eb6043',[-.071,.316,.058],[0,0,0],[.034,.034,.016]);
  add(bead(),'#fbe697',[-.071,.316,.072],[0,0,0],[.017,.017,.008]);
});

function Kite({phase}:Props){
  const spool=useRef<THREE.Group>(null),rims=useRef<THREE.Group>(null),scissors=useRef<THREE.Group>(null);
  const kite=useRef<THREE.Group>(null),line=useRef<THREE.InstancedMesh>(null);
  const bar=useMemo(()=>new THREE.Object3D(),[]);
  const direction=useMemo(()=>new THREE.Vector3(),[]);
  const up=useMemo(()=>new THREE.Vector3(0,1,0),[]);
  useFrame(()=>{
    const t=phase.current;
    const s=kiteAction(t);
    if(!spool.current||!rims.current||!scissors.current||!kite.current||!line.current)return;
    spool.current.position.fromArray(s.reel);
    rims.current.rotation.x=s.spin;
    scissors.current.position.fromArray(s.pivot);
    scissors.current.children[0].rotation.z=s.opening;
    scissors.current.children[1].rotation.z=-s.opening;
    kite.current.position.fromArray(s.kite);
    kite.current.rotation.set(.11+.1*Math.cos(t*14),.18*Math.sin(t*13),.063+.217*Math.sin(t*14));
    const size=1-ease(t,.916,.982);
    kite.current.scale.setScalar(size);
    line.current.visible=size>0;
    let last=s.tail;
    for(let i=1;i<=24;i++){
      const next=kiteThread(s,i/24);
      direction.set(next[0]-last[0],next[1]-last[1],next[2]-last[2]);
      const r=(.0036-.0014*i/24)*size;
      bar.position.fromArray(last).addScaledVector(direction,.5);
      bar.scale.set(r,direction.length()+.002,r);
      bar.quaternion.setFromUnitVectors(up,direction.normalize());
      bar.updateMatrix();
      line.current.setMatrixAt(i-1,bar.matrix);
      last=next;
    }
    line.current.instanceMatrix.needsUpdate=true;
  });
  return <>
    <group ref={spool} name="kite-winder">
      <group ref={rims}><Painted make={reel}/></group>
      <group position={[-.116,0,.019]}><Painted make={pad}/></group>
    </group>
    <group ref={scissors} name="silver-shears">
      <group><Painted make={blade} metal/></group>
      <group position-z={-.011} scale-y={-1}><Painted make={blade} metal/></group>
    </group>
    <group ref={kite} name="paper-kite"><Painted make={paintedKite} sky/></group>
    <instancedMesh ref={line} args={[undefined,undefined,24]} frustumCulled={false} name="kite-thread">
      <cylinderGeometry args={[1,1,1,5]}/><meshBasicMaterial color="#684d36"/>
    </instancedMesh>
  </>;
}

const hoe=()=>craft(add=>{
  add(rod(.016,1.419),'#a46937',[0,0,-.209],[pi/2,0,0]);
  for(const z of [-.801,-.09,.064,.407])add(rod(.019,.028),'#70412c',[0,0,z],[pi/2,0,0]);
  add(new THREE.BoxGeometry(.121,.173,.017),'#57544c',[0,-.069,-.871],[.227,0,0]);
  add(new THREE.BoxGeometry(.124,.028,.015),'#abb2a3',[0,-.154,-.89],[.227,0,0]);
});
const pouch=()=>craft(add=>{
  for(const s of [-1,1])add(rod(.004,.194),'#863938',[s*.034,-.091,0],[0,0,s*.327]);
  add(bead(),'#dfbd8c',[0,-.302,0],[0,0,0],[.11,.157,.093]);
  add(bead(),'#e9d2aa',[0,-.171,0],[0,0,0],[.089,.049,.061]);
  add(ring(.067,.011),'#8d3c35',[0,-.198,0],[pi/2,0,0],[1,.854,1]);
  for(let i=0;i<5;i++)add(bead(),'#c66c66',[.025*Math.cos(2*pi*i/5),-.321+.026*Math.sin(2*pi*i/5),.092],
    [0,0,0],[.018,.019,.007]);
});
const broom=()=>craft(add=>{
  add(rod(.012,.763),'#945833',[0,-.139,0]);
  for(let i=-5;i<=5;i++){
    add(new THREE.CylinderGeometry(.009,.015,.323,6),i%2?'#ce9e56':'#ebc776',
      [i*.0134,-.637,.009*Math.sin(i)],[0,0,i*.067]);
  }
  for(const y of [-.495,-.524,-.551])add(rod(.041,.017),'#803837',[0,y,0]);
});
function FlowerTools({score,phase}:Props){
  const pole=useRef<THREE.Group>(null),bag=useRef<THREE.Group>(null),brush=useRef<THREE.Group>(null);
  useFrame(()=>{
    const action=gardenTools(score,phase.current);
    if(!pole.current||!bag.current||!brush.current)return;
    pole.current.position.fromArray(action.hoe);
    pole.current.rotation.set(.317,action.yaw-.117,0,'YXZ');
    bag.current.position.set(0,0,-.651).applyQuaternion(pole.current.quaternion).add(pole.current.position);
    bag.current.rotation.set(0,action.yaw,.077+action.drift*6);
    brush.current.position.fromArray(action.broom);
    brush.current.rotation.set(-.19,action.yaw,-.155+action.drift,'YXZ');
  });
  return <>
    <group ref={pole} name="flower-hoe"><Painted make={hoe}/></group>
    <group ref={bag} name="silk-pouch"><Painted make={pouch}/></group>
    <group ref={brush} name="flower-broom"><Painted make={broom}/></group>
  </>;
}

// The raised hem curves around the blossoms. Warp and folds soften the rim.
const silk=()=>craft(add=>{
  const g=new THREE.PlaneGeometry(.385,.308,24,16);
  const attr=g.getAttribute('position');
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),z=attr.getY(i),u=x/.1925,v=z/.154;
    const pleat=.009*Math.sin(u*19+.73)*Math.cos(v*3);
    attr.setXYZ(i,x*(1-.12*v*v),-.095+.096*u*u+.082*v*v+pleat,z*(1-.42*u*u));
  }
  g.computeVertexNormals();
  add(g,'#bc5249');
  for(const side of [-1,1]){
    const path=new THREE.CatmullRomCurve3(Array.from({length:17},(_,i)=>{
      const u=i/8-1;
      return new THREE.Vector3(u*.1694,-.011+.096*u*u-.009*Math.sin(u*19+.73),side*.154*(1-.42*u*u));
    }));
    add(new THREE.TubeGeometry(path,20,.005,6,false),'#e3b368');
  }
});
const rocks=()=>craft(add=>{
  const colors=['#807e6b','#7c826a','#98977c','#616d5a'];
  for(let i=0;i<8;i++){
    const s=randomAt(3*i+5);
    const stone=new THREE.IcosahedronGeometry(1,1);
    const attr=stone.getAttribute('position');
    for(let k=0;k<attr.count;k++){
      const x=attr.getX(k),y=attr.getY(k),z=attr.getZ(k);
      const w=1+.109*Math.sin(9*x+4*z-2*y+i);
      attr.setXYZ(k,x*w+.21*y,y*w,z*w);
    }
    stone.computeVertexNormals();
    add(stone,colors[i%4],[(s-.5)*.643,.093+.044*i,(i-4)*.233],
      [s*.267,.1*i,.339*s],[.362+.235*s,.289+.059*i,.27+.188*s]);
  }
  for(let i=0;i<32;i++){
    const size=randomAt(i+8)*.085+.062;
    add(new THREE.ConeGeometry(.017,size,5),i%2?'#718448':'#abb45e',[(randomAt(i)-.42)*1.4,size*.434,randomAt(i+4)*1.62-.782],
      [0,.8*i,.61*Math.cos(7*i)]);
  }
});
export function Hem(){return <Painted make={silk}/>;}
function FlowerLoad({score,phase}:Props){
  const hem=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!hem.current)return;
    const f=flowerFold(score,phase.current);
    hem.current.position.fromArray(f.center);
    hem.current.rotation.set(f.pouring*.61,f.yaw,0,'YXZ');
  });
  return <group ref={hem} name="gathered-hem"><Painted make={silk}/></group>;
}
function FallenPetals({score,phase}:Props){
  const ref=useRef<THREE.InstancedMesh>(null);
  const dummy=useMemo(()=>new THREE.Object3D(),[]);
  const water=score.beat.id==='petals';
  const scatter=score.scene.id==='original80.028.revisit';
  const palette=useMemo(()=>(water?['#fad1c2','#f8adac','#ffded9','#de898b']
    :['#c63829','#f3806f','#ffd8c2','#d65343','#f2a7ac']).map(c=>new THREE.Color(c)),[water]);
  const count=106;
  useFrame(()=>{
    const m=ref.current;if(!m)return;
    const t=phase.current;
    const paint=!m.instanceColor;
    for(let i=0;i<count;i++){
      const pos=petalsAt(score,t,i);
      const r=.013+.014*randomAt(i+47);
      const floating=water?pos[1]<-.245:scatter&&pos[1]<.061;
      const flutter=(scatter||water)&&!floating?t*23:0;
      dummy.position.fromArray(pos);
      dummy.rotation.set(floating?0:.376*Math.cos(i+flutter),i*1.654+flutter,.113*Math.sin(i+flutter));
      dummy.scale.set(r,.22*r,1.41*r);
      dummy.updateMatrix();
      m.setMatrixAt(i,dummy.matrix);
      if(paint)m.setColorAt(i,palette[i%palette.length]);
    }
    m.instanceMatrix.needsUpdate=true;
    if(paint&&m.instanceColor)m.instanceColor.needsUpdate=true;
  });
  return <instancedMesh ref={ref} args={[undefined,undefined,count]} name="fallen-blossoms" frustumCulled={false}>
    <sphereGeometry args={[1,7,4,0,2*pi,0,1.31]}/>
    <meshStandardMaterial side={THREE.DoubleSide} emissive="#a63e38" emissiveIntensity={.111}/>
  </instancedMesh>;
}

export function GardenPoetry(props:Props&{landscape?:boolean}) {
  const kind=poetryScene(props.score);
  if(!kind)return null;
  if(kind==='kite')return <Kite {...props}/>;
  if(kind==='tools')return <FlowerTools {...props}/>;
  return <>
    {kind!=='scatter'&&<FlowerLoad {...props}/>}
    {!props.landscape&&kind==='carry'&&<group position={[1.368,-.084,-.277]} rotation-y={-.314} name="near-slope"><Painted make={rocks}/></group>}
    {!props.landscape&&kind==='scatter'&&<group position={[-1.255,-.066,-.351]} rotation-y={-.573} name="far-slope"><Painted make={rocks}/></group>}
    <FallenPetals key={kind} {...props}/>
  </>;
}
