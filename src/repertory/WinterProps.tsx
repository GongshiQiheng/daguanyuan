import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {StageShot as Shot} from './stagePhase';
import {BrushModel,PorcelainCup} from './Props';
import {type XYZ} from './staging';
import {brushAt,drumAt,forkAt,plumAt,plumCut,roasting,snowInk,winterScene} from './winterActions';

const has=(p:Shot,id:string)=>p.score.visible.some(a=>a.id===id);
const pi=Math.PI,brass='#d8a458',iron='#3c3031',ware='#eff3eb';
const square=(x:number,y:number,z:number)=>new THREE.BoxGeometry(x,y,z);
const disc=(r:number,h:number)=>new THREE.CylinderGeometry(r,r,h,20);
const ring=(r:number,t:number)=>new THREE.TorusGeometry(r,t,5,24);
const bead=()=>new THREE.SphereGeometry(1,7,5);
const lathe=(path:number[][])=>new THREE.LatheGeometry(path.map(([r,y])=>new THREE.Vector2(r,y)),24);
const horizontal:XYZ=[pi/2,0,0];

// One cached, vertex-coloured mesh per rigid piece. In particular all
// blossom clusters and twigs are a single draw, even on the close-up.
function bake(draw:(add:(g:THREE.BufferGeometry,c:string,pos?:XYZ,rot?:XYZ,scale?:XYZ)=>void)=>void){
  const parts:THREE.BufferGeometry[]=[];
  draw((g,c,pos=[0,0,0],rot=[0,0,0],scale=[1,1,1])=>{
    const part=g.index?g.toNonIndexed():g;
    if(part!==g)g.dispose();
    part.deleteAttribute('uv');
    part.scale(...scale).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...pos);
    const color=new THREE.Color(c),colors=new Float32Array(3*part.attributes.position.count);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    part.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(part);
  });
  const combined=mergeGeometries(parts)!;
  for(const part of parts)part.dispose();
  return combined;
}
function Piece({make,metal=false}:{make:()=>THREE.BufferGeometry;metal?:boolean}){
  const geometry=useMemo(make,[make]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}>
    <meshStandardMaterial vertexColors roughness={metal?.31:.78} metalness={metal?.39:.015} side={THREE.DoubleSide}/>
  </mesh>;
}

const firebox=()=>bake(add=>{
  add(lathe([[.115,0],[.133,.062],[.128,.093],[.126,.425],[.156,.505],[.263,.653],[.272,.731],[.245,.742],[.235,.677],[0,.677]]),iron);
  for(const [r,h] of [[.137,.042],[.137,.434],[.236,.607],[.275,.714],[.27,.749]]){
    add(ring(r,.013),'#705044',[0,h,0],horizontal);
  }
  for(let i=0;i<25;i++){
    const a=i*2.4,r=.039*Math.sqrt(i);
    add(new THREE.DodecahedronGeometry(.051),['#be3c1c','#f97629','#faad48','#72241c'][i%4],
      [r*Math.cos(a),.709,r*Math.sin(a)],[a,0,a],[1,.74,1]);
  }
  for(let i=-7;i<=7;i++){
    const line=i*.034,len=2*Math.sqrt(.266**2-line**2);
    add(square(.006,.006,len),'#413537',[line,.765,0]);
    add(square(len,.006,.006),'#443539',[0,.77,line]);
  }
  for(const s of [-1,1])add(ring(.062,.009),'#795345',[s*.281,.653,0],[0,pi/2,0]);
});
const venison=()=>bake(add=>{
  add(new THREE.DodecahedronGeometry(1,1),'#a34c32',[0,0,0],[0,.23,0],[.068,.037,.096]);
  for(let i=-2;i<=2;i++){
    add(bead(),i===1?'#f2b478':'#5c281d',[i*.019,.03-.003*i*i,0],[0,-.21,0],[.007,.006,.063-.009*i*i]);
    add(bead(),'#612c1a',[0,-.031+.003*i*i,i*.026],[0,.09,0],[.057-.006*i*i,.008,.008]);
  }
});
const fork=()=>bake(add=>{
  add(disc(.007,.29),'#54423d',[0,.22,0]);
  add(disc(.013,.097),'#774627',[0,.311,0]);
  for(const s of [-1,1])add(disc(.004,.084),'#786456',[.018*s,.036,0]);
  add(square(.044,.008,.008),'#786456',[0,.076,0]);
});
const up=new THREE.Vector3(0,1,0);
function tool(group:THREE.Group,tip:XYZ,grip:XYZ){
  group.position.fromArray(tip);
  const axis=new THREE.Vector3(...grip).sub(group.position);
  group.scale.y=axis.length()/.30;
  group.quaternion.setFromUnitVectors(up,axis.normalize());
}
function Turn({shot,side}:{shot:Shot;side:number}){
  const meat=useRef<THREE.Group>(null),utensil=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!meat.current||!utensil.current)return;
    const {grip,tip,turn}=forkAt(shot.phase.current,side);
    meat.current.position.fromArray(tip);
    meat.current.position.y-=.021;
    meat.current.rotation.z=pi*turn*side;
    tool(utensil.current,tip,grip);
  });
  return <>
    <group ref={meat}><Piece make={venison}/></group>
    <group ref={utensil}><Piece make={fork} metal/></group>
  </>;
}
function Roast(p:Shot){
  const bang=useRef<THREE.Group>(null),coal=useRef<THREE.MeshBasicMaterial>(null);
  useFrame(()=>{
    const t=p.phase.current;
    if(bang.current){
      const {bangle,tilt}=roasting(t);
      bang.current.position.fromArray(bangle);
      bang.current.rotation.y=tilt;
    }
    if(coal.current)coal.current.opacity=.51+.081*Math.sin(t*52)+.052*Math.cos(t*126);
  });
  return <group name="three-cuts-iron-mesh">
    <group position={[0,0,.542]}><Piece make={firebox} metal/>
      <mesh position-y={.734} rotation-x={-pi/2}><circleGeometry args={[.242,28]}/>
        <meshBasicMaterial ref={coal} transparent depthWrite={false} color="#ff5c16" blending={THREE.AdditiveBlending}/>
      </mesh>
      <group position={[0,.813,.073]} rotation-y={.339}><Piece make={venison}/></group>
    </group>
    {has(p,'pinger')&&<group ref={bang} name="withdraw-bangle">
      <mesh><torusGeometry args={[.049,.008,7,32]}/><meshStandardMaterial color={brass} roughness={.21} metalness={.52}/></mesh>
      <mesh position-y={.048}><sphereGeometry args={[.013,11,7]}/><meshStandardMaterial color="#d7e5cb"/></mesh>
    </group>}
    {has(p,'xiangyun')&&<Turn shot={p} side={-1}/>}
    {has(p,'baoyu')&&<Turn shot={p} side={1}/>}
  </group>;
}

const floweringBranch=()=>bake(add=>{
  const shoot=(points:XYZ[],r:number,n:number)=>{
    const twig=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));
    add(new THREE.TubeGeometry(twig,13,r,6),'#51372c');
    for(let i=0;i<n;i++){
      const {x,y,z}=twig.getPointAt((i+.54)/n);
      const a=i*3.78+r*67;
      if(i%3===0){
        add(new THREE.IcosahedronGeometry(.018),'#c51d36',[x-.014,y,z+.011]);
        continue;
      }
      const cx=x+Math.sin(a)*.016,cy=y+.011;
      const size=.011+Math.cos(a)*.003;
      for(let j=0;j<5;j++){
        const b=a+j*2*pi/5;
        add(new THREE.IcosahedronGeometry(1,0),['#c31838','#f23546','#d01828','#fa5269','#f53342'][(i+j)%5],
          [cx+Math.sin(b)*size,cy+Math.cos(b)*size,z+.014],[.2,.143,b],[1.35*size,1.32*size,.008]);
      }
      add(new THREE.IcosahedronGeometry(.008),'#ffcd6b',[cx,cy,z+.026]);
    }
  };
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,-.189,.134),new THREE.Vector3(),new THREE.Vector3(.011,.111,-.199),new THREE.Vector3(.094,.348,-.306)
  ]),16,.018,8),'#563521');
  shoot([[.094,.348,-.306],[.198,.471,-.284],[.159,.571,-.272],[.278,.708,-.219],[.365,.924,-.2]],.011,12);
  shoot([[.187,.478,-.284],[.35,.565,-.28],[.533,.548,-.188],[.665,.65,-.12]],.008,12);
  shoot([[.28,.711,-.22],[.147,.749,-.166],[.094,.805,-.115]],.006,5);
  shoot([[.012,.113,-.198],[-.098,.288,-.11],[-.089,.481,-.048],[-.222,.653,.037]],.009,10);
  shoot([[-.096,.366,-.085],[-.263,.458,-.018],[-.321,.562,.051]],.006,7);
  shoot([[.529,.551,-.187],[.488,.65,-.143],[.531,.775,-.081]],.006,5);
});
const vase=()=>bake(add=>{
  add(lathe([[.002,0],[.076,0],[.075,.032],[.125,.148],[.132,.228],[.118,.259],[.052,.309],[.045,.41],[.073,.435],[.067,.444],[.035,.415],[.039,.337]]),ware);
  for(const [y,r] of [[.017,.078],[.057,.088],[.244,.13],[.286,.087],[.362,.048],[.439,.072]]){
    add(ring(r,.005),'#254d78',[0,y,0],horizontal);
  }
  for(let i=0;i<13;i++){
    const a=i*2*pi/13;
    add(bead(),'#356881',[.124*Math.sin(a),.173,.124*Math.cos(a)],[0,a,-.08],[.023,.054,.009]);
  }
});
const ridge=()=>bake(add=>{
  for(const [x,z,y,s] of [[0,0,1.141,.46],[.427,.086,.808,.414],[-.266,.052,.612,.319],[.702,.026,1.013,.352]]){
    add(new THREE.DodecahedronGeometry(1,1),'#748485',[x,0,z],[0,.49,0],[s,y,s*.76]);
    add(new THREE.DodecahedronGeometry(1,1),'#e5eef1',[x,y*.889,z],[0,.498,0],[s*.673,.158,s*.627]);
  }
});
function Spray({hill=false}:{hill?:boolean}){
  // On the hill only the neck and blossom clear the snowy rock. The
  // unnamed maid's arms stay out of view. No actor is given her vase.
  return <group name="red-plum-arrangement">
    <Piece make={vase}/>
    <group position={[0,.453,0]} rotation={[.67,0,hill?.177:-.058]} scale={hill?.933:.792}><Piece make={floweringBranch}/></group>
  </group>;
}

function Return(p:Shot){
  const branch=useRef<THREE.Group>(null),placed=useRef<THREE.Group>(null),cup=useRef<THREE.Group>(null);
  useFrame(()=>{
    const t=p.phase.current,{cup:point,grip}=plumAt(t);
    if(branch.current){
      branch.current.position.fromArray(grip);
      branch.current.rotation.z=.035*Math.sin(t*27);
      branch.current.visible=t<plumCut;
    }
    if(placed.current)placed.current.visible=t>=plumCut;
    if(cup.current)cup.current.position.fromArray(point);
  });
  return <group name="shoulder-plum-and-wine">
    <group ref={branch}><Piece make={floweringBranch}/></group>
    <group position={[1.363,0,.304]}>
      <mesh position-y={.376}><cylinderGeometry args={[.148,.19,.75,8]}/><meshStandardMaterial color="#673b2f"/></mesh>
      <group ref={placed} position-y={.751}><Spray/></group>
    </group>
    {has(p,'tanchun')&&<group ref={cup}><PorcelainCup/></group>}
  </group>;
}

const table=()=>bake(add=>{
  add(square(1.369,.054,.441),'#68342b',[0,.917,.457]);
  add(square(1.375,.009,.445),'#ba8a55',[0,.905,.457]);
  add(square(1.21,.074,.282),'#573028',[0,.857,.457]);
  add(square(1.22,.008,.284),'#a1683e',[0,.832,.457]);
  for(const x of [-.582,.582])for(const z of [.297,.615]){
    add(square(.057,.891,.057),'#6a392d',[x,.446,z]);
    add(square(.061,.026,.061),brass,[x,.093,z]);
  }
});
const warmer=()=>bake(add=>{
  add(lathe([[0,0],[.079,0],[.116,.042],[.122,.121],[.114,.153],[.102,.168],[.075,.186],[.031,.197],[0,.197]]),'#a55a2f');
  for(const [r,y] of [[.086,.006],[.12,.134],[.117,.15],[.103,.17]])add(ring(r,.005),brass,[0,y,0],horizontal);
  for(let i=0;i<24;i++){
    const a=i*pi/12;
    add(bead(),'#4b201d',[.084*Math.cos(a),.182,.084*Math.sin(a)],[0,a,0],[.007,.003,.007]);
    add(bead(),'#673022',[.121*Math.cos(a),.088,.121*Math.sin(a)],[0,-a,0],[.006,.021,.01]);
  }
  add(new THREE.TorusGeometry(.132,.006,6,22,pi),brass,[0,.093,0],[-1.13,0,0]);
});
const poker=()=>bake(add=>{
  add(disc(.007,.346),'#d58343',[0,.173,0]);
  add(disc(.012,.091),'#793621',[0,.293,0]);
  for(const y of [.217,.237,.336])add(ring(.009,.004),brass,[0,y,0],horizontal);
});

function HandWarmer(p:Shot){
  const tong=useRef<THREE.Group>(null),wine=useRef<THREE.Group>(null);
  useFrame(()=>{
    const {tip,grip,cup}=drumAt(p.phase.current);
    if(tong.current)tool(tong.current,tip,grip);
    if(wine.current)wine.current.position.fromArray(cup);
  });
  return <group name="one-cup-and-one-poker">
    <group position={[.156,.944,.502]}><Piece make={warmer} metal/></group>
    <group ref={tong}><Piece make={poker} metal/></group>
    <group ref={wine}><PorcelainCup/></group>
  </group>;
}

// Vertical columns as seen by the writer. The roll and the new poem
// never share ink. Only update the small local canvas on a new glyph.
function Sheet(p:Shot){
  const beat=p.score.beat.id;
  const sheet=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=576;canvas.height=432;
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    return {texture,ctx:canvas.getContext('2d')!,count:-1};
  },[]);
  useEffect(()=>()=>sheet.texture.dispose(),[sheet]);
  useFrame(()=>{
    const {progress}=brushAt(p.score,p.phase.current);
    const count=beat==='line'?1:Math.floor(progress+.22);
    if(sheet.count===count)return;
    sheet.count=count;
    const g=sheet.ctx;
    g.fillStyle='#fce7bc';g.fillRect(0,0,576,432);
    g.strokeStyle='#dba973';g.lineWidth=2;g.strokeRect(21,21,534,390);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#302523';
    g.font='55px STKaiti, KaiTi, "Songti SC", serif';
    function ink(run:string,col:number,row:number){
      Array.from(run).forEach((c,i)=>g.fillText(c,col,85+(i+row)*66));
    }
    if(beat==='roster'||beat==='line'){
      g.translate(0,-25);
      ink(snowInk.first,221,1);
      if(count)ink(snowInk.head,221,0);
      g.resetTransform();
    }
    if(beat==='continue'){
      ink(snowInk.opening.slice(0,count),221,0);
      ink(snowInk.answer.slice(0,Math.max(0,count-5)),125,0);
    }
    sheet.texture.needsUpdate=true;
  });
  const x=beat==='moment'?-.728:0;
  return <group position={[x,.948,.402]}>
    <mesh position-x={.05} rotation={[-pi/2,0,pi]}>
      <planeGeometry args={[.364,.274]}/><meshStandardMaterial map={sheet.texture} roughness={1}/>
    </mesh>
    <mesh position={[.309,.013,0]}><cylinderGeometry args={[.053,.059,.032,16]}/>
      <meshStandardMaterial color="#303638" roughness={.44}/></mesh>
    {beat==='roster'&&[0,1,2,3].map(i=><mesh key={i} position={[-.193-.018*i,.004,.052*i]} rotation-y={i*.91}>
      <boxGeometry args={[.041,.013,.055]}/><meshStandardMaterial color="#eed1ab"/></mesh>)}
  </group>;
}
function Pen(p:Shot){
  const brush=useRef<THREE.Group>(null);
  useFrame(()=>{
    const group=brush.current;
    if(!group)return;
    const {tip,angle}=brushAt(p.score,p.phase.current);
    if(p.score.beat.id==='line'){
      group.position.set(-.188,.957,.568);group.rotation.z=-pi/2;
    }else{
      group.position.fromArray(tip);group.rotation.z=-angle;
    }
  });
  return <group ref={brush}><BrushModel/></group>;
}
function Writing(p:Shot){
  const drum=winterScene(p.score)==='drum';
  const writer=drum?'daiyu':p.score.beat.id==='continue'?'liwan':'baochai';
  return <group name="winter-desk">
    <group position-x={drum?-.348:0} scale-x={drum?1.35:1}><Piece make={table}/></group>
    {drum&&has(p,'xiangyun')&&<HandWarmer {...p}/>}
    {has(p,writer)&&<><Sheet {...p}/><Pen {...p}/></>}
  </group>;
}
export function WinterProps(p:Shot){
  switch(winterScene(p.score)){
    case 'roast':return <Roast {...p}/>;
    case 'plum':return has(p,'baoyu')?<Return {...p}/>:null;
    case 'poem':
    case 'drum':return <Writing key={p.score.id} {...p}/>;
    case 'hill':return has(p,'baoqin')?<group name="behind-baoqin">
      <group position={[.678,0,.304]}><Piece make={ridge}/></group>
      <group position={[.67,.939,-.096]}><Spray hill/></group>
    </group>:null;
    default:return null;
  }
}
