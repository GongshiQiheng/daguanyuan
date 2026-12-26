import {useEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {StageShot} from './stagePhase';
import {bowlHeight,bowlRadius,teaAt} from './visitTea';
import type {XYZ} from './staging';

type Ring=[number,number,string];
const soot='#392b27',earth='#6b4d3a',fired='#95653e',ash='#302723';
const clay='#b68559',glaze='#d8b993',iron='#68412e';
function tint(g:T.BufferGeometry,pigment:(i:number)=>string){
  const n=g.attributes.position.count,color=new T.Float32BufferAttribute(new Float32Array(n*3),3);
  const shade=new T.Color();
  for(let i=0;i<n;i++){
    const fleck=Math.sin(137.67*i)*Math.cos(41.57*i);
    shade.set(pigment(i)).multiplyScalar(.938+.098*fleck);
    color.setXYZ(i,shade.r,shade.g,shade.b);
  }
  g.setAttribute('color',color);
  return g;
}
function vessel(points:Ring[],sides=42){
  const g=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),sides);
  return tint(g,i=>points[i%points.length][2]);
}
function earthenBowl(){
  const rings:Ring[]=[[0,-.069,earth],[.023,-.069,earth],[.024,-bowlHeight,earth],
    [.031,-bowlHeight,fired],[.031,-.062,iron],[.037,-.058,clay],[.047,-.049,clay],
    [.054,-.042,clay],[.056,-.039,earth],[.057,-.037,iron],[.059,-.034,clay],
    [.064,-.024,glaze],[.065,-.021,iron],[.0654,-.019,clay],[.067,-.014,glaze],
    [.0674,-.007,clay],[.068,-.005,iron],[bowlRadius,-.002,iron],[.066,0,fired],[.064,0,glaze]];
  // The wet interior is a hemisphere. Its horizontal cross section stays
  // circular while the tilted bowl turns round the drinker's lower lip.
  for(let i=1;i<=13;i++){
    const a=i*Math.PI/26;
    rings.push([.064*Math.cos(a),-.064*Math.sin(a),i<9?glaze:clay]);
  }
  return new T.Mesh(vessel(rings),new T.MeshStandardMaterial({vertexColors:true,roughness:.53}));
}
function blackKettle(){
  const parts=[vessel([[0,-.078,ash],[.041,-.078,ash],[.056,-.069,soot],[.065,-.059,soot],
    [.074,-.031,ash],[.078,-.01,soot],[.077,.014,earth],[.072,.029,soot],
    [.061,.042,soot],[.045,.049,earth],[.046,.053,ash],[.05,.054,fired],[.05,.058,soot],
    [.043,.06,ash],[.044,.061,earth],[.035,.065,soot],[.012,.069,earth],
    [.009,.074,soot],[.013,.078,earth],[.012,.083,soot],[0,.084,earth]])];
  const tube=(path:XYZ[],r:number,col:string)=>{
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
    parts.push(tint(new T.TubeGeometry(curve,path.length*3,r,9,false),()=>col));
  };
  tube([[0,.019,-.07],[0,.078,-.081],[0,.126,-.062],[0,.142,-.032],[0,.142,.032],
    [0,.126,.062],[0,.078,.081],[0,.019,.07]],.0038,ash);
  parts.push(tint(new T.CylinderGeometry(.0053,.0053,.086,12).rotateX(Math.PI/2)
    .translate(0,.142,0),()=>fired));
  for(const sign of [-1,1]){
    parts.push(tint(new T.TorusGeometry(.012,.004,7,16).translate(0,.021,.076*sign),()=>earth));
    parts.push(tint(new T.TorusGeometry(.0054,.0011,6,14).translate(0,.142,.036*sign),()=>glaze));
  }
  tube([[-.055,-.014,0],[-.089,-.001,0],[-.111,.049,0],[-.141,.082,0]],.012,earth);
  parts.push(tint(new T.TorusGeometry(.012,.002,7,22).rotateY(-Math.PI/2).rotateZ(-.685)
    .translate(-.141,.082,0),()=>soot));
  parts.push(tint(new T.CircleGeometry(.011,22).rotateY(-Math.PI/2).rotateZ(-.685)
    .translate(-.141,.082,0),()=>'#1c130e'));
  const g=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.77}));
}

function stream(){
  const segments=14,sides=7,index:number[]=[];
  const p=new T.Float32BufferAttribute(new Float32Array((segments+1)*sides*3),3);
  p.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    index.push(a,b,a+sides,a+sides,b,b+sides);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',p);g.setIndex(index);
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:'#a54320',roughness:.18,side:T.DoubleSide}));
  mesh.name='tea-stream';mesh.frustumCulled=false;
  function update({spout,flow,bowl}:ReturnType<typeof teaAt>,water:number,t:number){
    mesh.visible=flow>0;
    if(!mesh.visible)return;
    const [x,y,z]=spout;
    for(let i=0;i<=segments;i++){
      const u=i/segments,r=.0048*(1-.36*u)*flow*(1+.133*Math.sin(11*u-72*t));
      const cx=x+(bowl[0]-x)*u-.009*u*(1-u);
      const cy=y-(y-water+.003)*u*(.13+.87*u);
      const cz=z+(bowl[2]-z)*u;
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides;
        p.setXYZ(i*sides+j,cx+r*Math.cos(a),cy,cz+r*Math.sin(a));
      }
    }
    p.needsUpdate=true;g.computeVertexNormals();
  }
  return {mesh,update};
}

export function visitVessels(){
  const cup=earthenBowl(),kettle=blackKettle(),jet=stream();
  const tea=new T.Mesh(new T.CircleGeometry(1,48).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:'#7e2416',roughness:.174,metalness:.026}));
  const ripple=new T.Mesh(new T.RingGeometry(.927,1,40).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#e29d58',transparent:true,depthWrite:false}));
  const root=new T.Group();
  root.add(cup,kettle,tea,ripple,jet.mesh);
  cup.name='coarse-tea-bowl';kettle.name='black-sand-kettle';tea.name='dark-red-tea';ripple.name='impact-wave';
  function update(beat:string,t:number){
    const state=teaAt(beat,t),{bowl,heading,tilt,level,pot,roll,flow}=state;
    cup.position.fromArray(bowl);cup.rotation.set(-tilt,heading,0,'YXZ');
    kettle.position.fromArray(pot);kettle.rotation.z=roll;
    const depth=.064*(1-level);
    const r=Math.sqrt(Math.max(0,.064**2-depth**2));
    tea.position.set(bowl[0],bowl[1]-depth,bowl[2]);
    tea.visible=r>.001;tea.scale.setScalar(r);
    ripple.visible=flow>0&&tea.visible;
    if(ripple.visible){
      const spread=t*21%1;
      ripple.material.opacity=.47*(1-spread)*flow;
      ripple.position.copy(tea.position);ripple.position.y+=.00051;
      ripple.scale.setScalar(r*(.123+.83*spread));
    }
    jet.update(state,tea.position.y,t);
  }
  function dispose(){
    for(const item of [cup,kettle,tea,ripple,jet.mesh]){item.material.dispose();item.geometry.dispose()}
  }
  return {root,cup,kettle,tea,ripple,jet:jet.mesh,update,dispose};
}

export default function VisitTea({score,phase}:StageShot){
  const set=useMemo(visitVessels,[]);
  useEffect(()=>set.dispose,[set]);
  useFrame(()=>set.update(score.beat.id,phase.current));
  return <primitive object={set.root} dispose={null}/>;
}
