import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import type {StageShot as Shot} from './stagePhase';
import {cashAt,cordHalf,divan,errandScene} from './errandActions';
import {Inlay} from './inlay';


// 039 p7 seats the storyteller in front of Grandmother Jia's couch.
// Its joinery, bolster and colours are a stage design, not a location claim.
function couch(){
  const frame=new Inlay();
  const lacquer='#6a3026',edge='#9f5032',shadow='#451f1d',trim='#daaa64';
  frame.box([0,.364,-.099],[1.622,.073,.71],lacquer,.014);
  frame.box([0,.405,-.099],[1.647,.024,.723],edge,.006);
  frame.box([0,.446,-.097],[1.57,.078,.681],'#376e64',.034);
  frame.box([0,.448,.243],[1.519,.006,.005],'#ddbc83');
  frame.box([0,.269,.197],[1.493,.138,.066],shadow,.012);
  frame.box([0,.291,.235],[1.496,.04,.018],edge,.006);
  frame.box([0,.391,.259],[1.594,.005,.005],trim);
  frame.box([0,.629,-.411],[1.575,.404,.061],lacquer,.024);
  frame.box([0,.651,-.376],[1.465,.279,.019],'#422121',.009);
  frame.box([0,.649,-.363],[1.404,.238,.027],'#803d2a',.011);
  frame.box([0,.842,-.413],[1.609,.053,.086],edge,.023);
  for(const s of [-1,1]){
    for(const z of [-.373,.179]){
      frame.box([s*.734,.176,z],[.089,.346,.101],lacquer,.013);
      frame.box([s*.731,.043,z],[.11,.066,.119],edge,.012);
      frame.box([s*.731,.079,z],[.096,.01,.108],trim);
    }
    frame.box([s*.766,.567,-.107],[.067,.346,.602],lacquer,.017);
    frame.box([s*.765,.739,-.124],[.092,.052,.666],edge,.016);
    frame.box([s*.759,.587,.195],[.023,.243,.01],trim);
    for(const y of [.54,.762])frame.box([s*.457,y,-.342],[.473,.009,.012],trim);
    for(let i=0;i<3;i++){
      const x=s*(.316+.142*i);
      frame.box([x,.65,-.339],[.09,.09,.014],trim,.004,Math.PI/4);
      frame.box([x,.65,-.33],[.065,.065,.014],lacquer,.004,Math.PI/4);
      frame.bead([x,.65,-.319],[.016,.016,.009],trim);
    }
    frame.add(new T.CylinderGeometry(.083,.083,.432,20),'#b35c44',[s*.649,.562,-.086],[Math.PI/2,0,0]);
    for(const z of [.135,.081,-.256])frame.ring([s*.649,.562,z],.081,.005,trim);
    frame.bead([s*.649,.562,.132],[.042,.042,.012],'#e8a467');
  }
  const mesh=frame.mesh('story-divan',.72,.023);
  mesh.position.set(divan.x,0,divan.z);
  mesh.rotation.y=divan.yaw;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

function Divan(){
  const model=useMemo(couch,[]);
  useEffect(()=>()=>{model.geometry.dispose();model.material.dispose()},[model]);
  return <primitive object={model}/>;
}

function cashBlank(){
  const blank=new T.Shape();
  blank.absarc(0,0,.0146,0,Math.PI*2,false);
  const hole=new T.Path();
  hole.moveTo(-.004,-.004);
  hole.lineTo(-.004,.004);hole.lineTo(.004,.004);hole.lineTo(.004,-.004);hole.closePath();
  blank.holes.push(hole);
  const geometry=new T.ExtrudeGeometry(blank,{depth:.00174,curveSegments:8,bevelEnabled:false});
  return geometry.translate(0,0,-.00087);
}

// Keep two pieces loose at the knot, so the lip and punched centre can be
// read in the close-up. No mint name, date or inscription is supplied.
function tieEnd(knots:Inlay,s:number){
  const x=s*cordHalf,red='#a63021',trim='#f1c07c';
  const angle=new T.Euler(.23*s,-.372*s,-.261*s,'ZYX');
  const center=new T.Vector3(s*.044,s>0?-.054:-.049,.04);
  const at=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyEuler(angle).add(center).toArray();
  const add=(g:T.BufferGeometry,c:string)=>knots.add(g.applyQuaternion(new T.Quaternion().setFromEuler(angle)),c,center.toArray());
  add(cashBlank().scale(1.117,1.117,1.25),s>0?'#9a6432':'#af793c');
  add(new T.TorusGeometry(.015,.001,5,24).translate(0,0,.0011),trim);
  for(const side of [-1,1]){
    add(new T.BoxGeometry(.0113,.0012,.0013).translate(0,.005*side,.0014),trim);
    add(new T.BoxGeometry(.0012,.0113,.0013).translate(.005*side,0,.0014),trim);
  }
  knots.bead([x,0,0],[.009,.010,.009],red);
  knots.line([[x,0,0],[x,-.019,-.014],[s*.073,-.045,-.017]],.0036,red);
  knots.line([[x,0,0],[x,-.015,.024],at(0,.015,.007),at(0,0,.005),
    at(0,0,-.005),at(0,-.013,-.012),[s*.046,-.074,.023]],.0022,red);
}

// A single instance buffer supplies both loops, even in close-up.
function cashBundle(){
  const red='#a63021';
  const knots=new Inlay();
  knots.line([[-cordHalf,0,0],[cordHalf,0,0]],.0058,red);
  for(const s of [-1,1])tieEnd(knots,s);
  const geometry=cashBlank();
  const patina=['#956438','#be8d53','#b3814e','#d6a663','#92834c','#a57a46'].map(c=>new T.Color(c));
  const material=new T.MeshStandardMaterial({metalness:.45,roughness:.433});
  const coins=new T.InstancedMesh(geometry,material,232);
  coins.name='threaded-cash';
  const move=new T.Object3D(),axis=new T.Vector3(0,0,1);
  let index=0;
  for(const front of [true,false]){
    const width=front?.046:.073,depth=front?.023:-.017,drop=front?.162:.206,top=front?-.074:-.045;
    const path=new T.CatmullRomCurve3([
      new T.Vector3(-width,top,depth),new T.Vector3(-width,-drop*.702,depth-.009),
      new T.Vector3(-width*.711,-drop*.926,depth),new T.Vector3(0,-drop,depth+.017),
      new T.Vector3(width*.711,-drop*.926,depth),new T.Vector3(width,-drop*.702,depth-.009),
      new T.Vector3(width,top,depth),
    ]);
    knots.line(path.points.map(v=>v.toArray()),.0036,red);
    const count=front?84:148;
    for(let i=0;i<count;i++){
      const t=i/(count-1);
      move.position.copy(path.getPointAt(t));
      move.quaternion.setFromUnitVectors(axis,path.getTangentAt(t));
      move.rotateZ(i*.41);
      move.updateMatrix();
      coins.setMatrixAt(index,move.matrix);
      coins.setColorAt(index,patina[Math.floor(36*(1+Math.sin(index*73.65)))%patina.length]);
      index++;
    }
  }
  return {coins,cord:knots.mesh('cash-cord',.56,.169)};
}

function Payment({phase}:Shot){
  const root=useRef<T.Group>(null),swing=useRef<T.Group>(null);
  const {cord,coins}=useMemo(cashBundle,[]);
  useEffect(()=>()=>{
    coins.dispose();coins.geometry.dispose();coins.material.dispose();
    cord.geometry.dispose();cord.material.dispose();
  },[coins,cord]);
  useFrame(()=>{
    if(!root.current||!swing.current)return;
    const money=cashAt(phase.current);
    root.current.position.fromArray(money.position);
    root.current.rotation.set(0,money.yaw,money.tilt,'YXZ');
    root.current.userData.owner=money.owner;
    swing.current.rotation.x=money.sway;
  });
  return <group ref={root} name="cash-bundle">
    <group ref={swing}><primitive object={cord}/><primitive object={coins}/></group>
  </group>;
}

export function ErrandProps(props:Shot){
  switch(errandScene(props.score)){
    case 'story':return <Divan/>;
    case 'coins':return <Payment {...props}/>;
    default:return null;
  }
}
