import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';
import {booksShot,drapePoint,gauzeShot,silkPoint,trayAt,trayRadius} from './visitBambooMoves';

// The covered tea bowl, foot, lid and two inlaid rings move as a single
// piece on the lacquer tray. Its lower surface is y=0 in tray coordinates.
function teaService(){
  const b=new Inlay();
  const lathe=(c:string,profile:number[][])=>b.add(new T.LatheGeometry(
    profile.map(([r,h])=>new T.Vector2(r,h)),36),c);
  const blue='#2e5673',ivory='#faf5df',gold='#e6b35d',r=trayRadius;
  lathe('#712819',[[0,0],[r-.013,0],[r,.015],[r,.029],[r-.008,.029],[r-.011,.012],[0,.012]]);
  lathe(gold,[[r+.001,.018],[r+.001,.024]]);
  lathe(blue,[[0,.012],[.058,.012],[.089,.023],[.09,.028],[0,.028]]);
  lathe(ivory,[[0,.028],[.035,.028],[.035,.037],[.048,.042],[.064,.064],[.074,.094],[0,.094]]);
  lathe(blue,[[.072,.086],[.075,.094],[.071,.096],[.069,.094]]);
  lathe(ivory,[[0,.094],[.069,.094],[.059,.103],[.044,.113],[.012,.12],[0,.12]]);
  lathe(blue,[[.012,.118],[.022,.131],[.021,.137],[.016,.137],[0,.127]]);
  for(let i=0;i<10;i++){
    const a=i*Math.PI*.2;
    b.add(new T.SphereGeometry(1,7,5).scale(.005,.011,.002),blue,
      [.064*Math.sin(a),.064,.064*Math.cos(a)],[.553,a,.091]);
  }
  return b.mesh('covered-tea',.29,.07);
}

function rail(){
  const b=new Inlay(),wood='#713e28',gold='#ce9553';
  b.line([[1.092,2.475,.073],[1.789,2.475,-.181]],.027,wood);
  b.line([[1.783,0,-.179],[1.783,2.584,-.179]],.034,wood);
  b.line([[1.129,2.466,.059],[1.129,3.37,.059]],.021,wood);
  b.bead([1.082,2.475,.076],[.043,.042,.044],gold);
  for(let k=0;k<5;k++){
    const [x,,z]=drapePoint(k/4,0,0);
    b.add(new T.TorusGeometry(.04,.006,5,14),gold,[x,2.452,z],[0,-1.117,0]);
  }
  return b.mesh('curtain-rail');
}

// The small repeated five-petal sprigs and woven border are scenic detail.
// Keep them on the fabric's UVs so the decoration follows the folds.
function brocade(silk:boolean){
  const size=128,data=new Uint8Array(size*size*4);
  const base=silk?0xe57887:0x779784,hem=silk?0xa84b60:0x3f6359;
  const thread=silk?0xffe3ba:0xb5c898;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size,v=(j+.5)/size;
    const y=(v*(silk?3:9))%1-.5;
    const x=(u*3+Math.floor(v*(silk?3:9))%2*.5)%1-.5;
    const r=Math.hypot(x,y),angle=Math.atan2(y,x);
    const edge=Math.min(u,1-u,(silk?1:3)*Math.min(v,1-v));
    const flower=r<.176+.041*Math.cos(angle*5);
    const c=edge<.021?hem:edge<.036?0xf6d18b:edge<.054?hem:
      r<.047?hem:flower?thread:base;
    const k=(j*size+i)*4;
    data[k]=c>>16;data[k+1]=c>>8;data[k+2]=c;data[k+3]=255;
  }
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function fabric(silk:boolean){
  const g=new T.PlaneGeometry(1,1,20,28);
  const m=new T.MeshStandardMaterial({map:brocade(silk),side:T.DoubleSide,roughness:.79,
    transparent:silk,opacity:silk?.88:1,depthWrite:!silk});
  const mesh=new T.Mesh(g,m),point=silk?silkPoint:drapePoint;
  mesh.name=silk?'silver-red-sample':'lifted-curtain';
  mesh.frustumCulled=false;
  const {uv,position}=g.attributes;
  (position as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
  let previous=-1;
  function update(t:number){
    if(t===previous)return;
    previous=t;
    for(let i=0;i<uv.count;i++)position.setXYZ(i,...point(uv.getX(i),1-uv.getY(i),t));
    position.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {mesh,update};
}

export function bambooProps(score:StageShot['score']){
  const root=new T.Group();
  const visible=(id:string)=>score.visible.some(a=>a.id===id);
  const tea=score.id===booksShot&&visible('daiyu')?teaService():null;
  const cloth=score.id===gauzeShot&&visible('wangxifeng')?fabric(true):
    score.id===booksShot&&visible('zijuan')?fabric(false):null;
  if(tea)root.add(tea);
  if(cloth)root.add(cloth.mesh);
  if(cloth&&score.id===booksShot)root.add(rail());
  if(score.id===gauzeShot){
    // Behind the study set's round tracery throughout the demonstration.
    // The courtyard has its own fixed pane in front of this plane.
    const old=new T.Mesh(new T.CircleGeometry(1.035,42),
      new T.MeshBasicMaterial({color:'#719d74',transparent:true,opacity:.43,depthWrite:false}));
    old.position.set(.31,1.698,-2.432);
    old.name='old-green-gauze';
    root.add(old);
  }
  function update(t:number){
    if(tea)tea.position.set(...trayAt(t));
    cloth?.update(t);
  }
  return {root,update,dispose(){
    for(const obj of root.children)if(obj instanceof T.Mesh){
      obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose();
    }
  }};
}

function StudyObjects({score,phase}:StageShot){
  const objects=useMemo(()=>bambooProps(score),[score]);
  const update=()=>objects.update(phase.current);
  useLayoutEffect(update);
  useFrame(update,-1);
  useLayoutEffect(()=>()=>objects.dispose(),[objects]);
  return <primitive object={objects.root} dispose={null}/>;
}

export function VisitBamboo(props:StageShot){
  const id=props.score.id;
  return id===booksShot||id===gauzeShot?<StudyObjects {...props}/>:null;
}
