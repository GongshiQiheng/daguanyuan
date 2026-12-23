import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Performance} from './director';
import type {StageShot as Props} from './stagePhase';
import {ease,type XYZ} from './staging';
import {listeningStones} from '../scene/bambooCourtStones';
import {giftsDesk,lampDesk,rainMoment,readingLight} from './rainActions';

type Update=(t:number)=>void;
const pi=Math.PI,wood='#6e3727',dark='#452520',reed='#bb9051',brass='#daa75d';
const rand=(i:number)=>.5+.5*Math.sin(i*259.31+Math.cos(i*719.11)*193);
const up=new T.Vector3(0,1,0);

// Batch the reedwork, carvings, stone facets and paper folds by motion.
function workshop(){
  const parts:T.BufferGeometry[]=[];
  function put(c:string,g:T.BufferGeometry,p:XYZ){
    const part=g.index?g.toNonIndexed():g;
    if(part!==g)g.dispose();
    part.deleteAttribute('uv');
    part.translate(...p);
    const colors=new Float32Array(part.attributes.position.count*3),tint=new T.Color(c);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    part.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(part);
  }
  function block(c:string,p:XYZ,s:XYZ,roll=0){put(c,new T.BoxGeometry(...s).rotateZ(roll),p)}
  function shaft(c:string,from:XYZ,to:XYZ,r:number,end=r){
    const a=new T.Vector3(...from),b=new T.Vector3(...to);
    const g=new T.CylinderGeometry(end,r,a.distanceTo(b),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()));
    put(c,g,a.lerp(b,.5).toArray());
  }
  function lathe(c:string,profile:number[][],n=24){
    put(c,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),[0,0,0]);
  }
  function mesh(name:string,roughness=.82,metalness=.037){
    const result=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide}));
    parts.forEach(g=>g.dispose());
    result.name=name;
    result.receiveShadow=true;
    return result;
  }
  return {put,block,shaft,lathe,mesh};
}
function stand(at:XYZ){
  const w=workshop(),h=at[1];
  w.block(wood,[0,h-.024,0],[.799,.048,.368]);
  w.block(dark,[0,h-.063,0],[.713,.046,.303]);
  w.block(brass,[0,h-.037,0],[.801,.004,.37]);
  for(const s of [-1,1]){
    const z=s*.124;
    w.block(wood,[0,.259,z],[.655,.03,.02]);
    for(const i of [-1,1]){
      const x=i*.322;
      w.block(wood,[x,h/2-.019,z],[.047,h-.044,.047]);
      w.block(brass,[x,.048,z],[.049,.018,.049]);
      w.block(wood,[x*.841,h-.119,z],[.144,.029,.031],i*.744);
    }
  }
  const desk=w.mesh('side-table');
  desk.position.set(at[0],0,at[2]);
  return desk;
}
function rushCape(){
  const rack=workshop();
  rack.block(dark,[0,.756,0],[.052,1.511,.054]);
  rack.block(wood,[0,1.422,0],[.613,.044,.064]);
  rack.block(dark,[0,.041,0],[.42,.061,.283]);
  for(let i=0;i<83;i++){
    const u=i/82-.5;
    const x=u*.464,h=.718+.124*rand(i)+.248*Math.abs(u),z=.035+.057*rand(i+2);
    const color=['#937046','#785632','#bc9354','#a37840'][i%4];
    rack.shaft(color,[x,1.465-Math.abs(u)*.12,.035],[x*1.328,h,z],.014,.004);
    rack.shaft(color,[x,1.445-Math.abs(u)*.12,.073],[x*1.239,h+.277,z+.046],.013,.002);
  }
  const woven=workshop();
  woven.lathe('#a98040',[[0,.152],[.054,.138],[.326,0],[.328,-.009],[.276,-.008],[0,.12]],32);
  for(let i=0;i<36;i++){
    const a=i*2*pi/36;
    woven.shaft(i%3?reed:'#7a592d',[0,.16,0],[.327*Math.sin(a),.001,.327*Math.cos(a)],.003);
  }
  for(let i=0;i<13;i++){
    const r=.045+i*.0234;
    woven.put(i%4?'#c49e61':'#795429',new T.TorusGeometry(r,i===12?.007:.002,5,36).rotateX(pi/2),[0,.165-.49*r,0]);
  }
  const root=rack.mesh('shed-straw-cape'),hat=woven.mesh('rain-hat');
  root.position.set(-1.086,0,-.367);
  hat.position.set(-.033,1.409,.129);
  hat.rotation.set(1.175,.32,-.324);
  root.add(hat);
  return root;
}

function glow(r:number,c:string){
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(c)},width:{value:r}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:'varying vec2 v;uniform float width;void main(){v=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*width;gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){float f=1.-smoothstep(0.,.5,length(v-.5));gl_FragColor=vec4(tint,f*f*.43);}'
  }));
}

function lamp(root:T.Group):Update{
  const w=workshop();
  w.lathe('#925b2e',[[0,0],[.067,0],[.069,.009],[.062,.018],[.037,.025],[.024,.04],[.016,.046],[.011,.123],[.029,.134],[0,.14]]);
  w.lathe(brass,[[0,.122],[.047,.133],[.069,.154],[.067,.162],[.06,.156],[.045,.143],[0,.14]]);
  for(const h of [.012,.039,.114,.125])w.lathe(brass,[[.019,h],[.022,h+.005],[.017,h+.011]]);
  w.lathe('#8d3528',[[0,.144],[.054,.15],[.054,.152],[0,.152]]);
  w.shaft('#4e3425',[0,.151,0],[.004,.175,0],.003);
  for(let i=0;i<16;i++){
    const a=pi*i/8;
    w.put(i%2?'#53938b':brass,new T.SphereGeometry(1,8,4).scale(.005,.005,.005),[.059*Math.sin(a),.145,.059*Math.cos(a)]);
  }
  const stand=w.mesh('indoor-lamp',.357,.424);
  const fire=new T.Mesh(new T.LatheGeometry([[0,0],[.013,.008],[.015,.019],[.012,.029],[.004,.052],[0,.069]].map(([x,y])=>new T.Vector2(x,y)),12),
    new T.MeshBasicMaterial({color:'#fff5b2',toneMapped:false}));
  fire.position.set(.005,.168,0);
  const halo=glow(.386,'#ffab53'),light=new T.PointLight('#ffb26a',.217,.914,2);
  halo.position.set(.006,.202,0);
  light.position.copy(halo.position);
  stand.add(fire,halo,light);
  root.add(stand,rushCape());
  return t=>{
    const {foot,cover}=readingLight(t);
    stand.position.set(...foot);
    fire.rotation.z=.109*Math.sin(37*t)+.058*Math.cos(63*t);
    fire.scale.y=.941+.058*Math.sin(t*95);
    // A small unshadowed light avoids six additional shadow maps. Model
    // the loss of direct light as the open hand crosses the lamp instead.
    light.intensity=(.222-.142*cover)*fire.scale.y;
    halo.material.uniforms.width.value=.389-.158*cover;
  };
}

function parcels(){
  const w=workshop();
  for(const s of [-1,1]){
    const big=s===-1,x=big?-.121:.157,a=big?.149:.092,b=big?.118:.087,h=big?.179:.119;
    const c=big?'#dcbb83':'#ede1bf',cord=big?'#98402e':'#827558';
    w.block(c,[x,h/2,0],[2*a,h,2*b]);
    for(const i of [-1,1]){
      w.shaft(big?'#b39062':'#c8b892',[x+i*a,h-.002,b],[x+i*a*.31,h*.455,b],.0024);
      w.block(cord,[x+i*a*.501,h/2,0],[.008,h+.006,b*2+.005]);
      w.put(cord,new T.TorusGeometry(.029,.003,6,11).rotateX(1.072).rotateY(i*.44),[x+i*.021,h+.016,0]);
      w.shaft(cord,[x,h+.007,0],[x+i*.056,h+.006,.053],.003);
    }
    w.block(cord,[x,h*.53,0],[2*a+.006,.008,2*b+.009]);
    w.block(cord,[x,h+.002,0],[a*2,.004,.008]);
    w.block('#ad503c',[x,h*.662,b+.003],[.043,.043,.003],pi/4);
    w.block('#efcd86',[x,h*.662,b+.005],[.018,.018,.003],pi/4);
  }
  const packages=w.mesh('two-sealed-parcels');
  packages.position.set(...giftsDesk);
  return packages;
}

// A passing umbrella seen through paper. The messenger is heard off
// stage, never substituted by a member of the onstage cast.
function doorway(root:T.Group):Update{
  const w=workshop();
  for(const x of [-.91,.91])w.block(wood,[x,1.279,0],[.066,2.56,.075]);
  for(const y of [.27,.412,2.308,2.402])w.block(dark,[0,y,0],[1.84,.034,.052]);
  for(let i=-3;i<=3;i++)w.block(wood,[i*.219,1.337,0],[.014,2.116,.026]);
  w.block(wood,[0,.187,0],[1.884,.374,.119]);
  const screen=w.mesh('paper-screen');
  screen.position.set(-1.28,0,-1.113);
  const paper=new T.Mesh(new T.PlaneGeometry(1.82,2.362),new T.MeshStandardMaterial({color:'#c1c6b2',transparent:true,opacity:.483,depthWrite:false}));
  paper.position.set(0,1.21,-.017);
  screen.add(paper);
  const rainShade=workshop();
  rainShade.lathe('#20262a',[[0,.281],[.242,.224],[.584,.076],[.717,0],[.69,-.01],[0,.183]],24);
  rainShade.shaft('#372b2a',[0,.347,0],[0,-1.127,0],.012);
  for(let i=0;i<24;i++)rainShade.shaft('#241d1c',[0,.302,0],[.716*Math.cos(i*pi/12),0,.716*Math.sin(i*pi/12)],.005);
  const umbrella=rainShade.mesh('umbrella-shadow');
  umbrella.rotation.z=.174;
  const rib=workshop();
  for(const y of [-.153,.153])rib.block(dark,[0,y,0],[.192,.034,.164]);
  for(const s of [-1,1]){
    rib.shaft(wood,[s*.086,.157,0],[0,.284,0],.006);
    rib.shaft(wood,[s*.083,-.142,.06],[s*.083,.142,.06],.005);
  }
  const lantern=rib.mesh('door-lantern');
  lantern.add(new T.Mesh(new T.CylinderGeometry(.096,.096,.284,8),new T.MeshBasicMaterial({color:'#ffc367',toneMapped:false})),glow(.76,'#fe9133'));
  const light=new T.PointLight('#ffaa5b',.55,1.42,1.5);
  lantern.add(light);light.position.z=.11;
  screen.add(umbrella,lantern);
  root.add(screen,parcels());
  return t=>{
    const step=ease(t,0,.317)-ease(t,.699,1);
    umbrella.position.set(-.297+.284*step,1.746+.027*Math.cos(28*t),-.832);
    lantern.position.set(.049+.288*step,1.23+.031*Math.cos(28*t),-.364);
    lantern.rotation.z=.093*Math.sin(18*t);
  };
}

// Every line remains on the garden side of the round window (z=-2.41).
// A single indexed time makes rain replayable at any speed and seekable.
function drizzle(root:T.Group):Update{
  const count=348,g=new T.BufferGeometry();
  const point=new T.Float32BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',point);
  const streaks=new T.LineSegments(g,new T.LineBasicMaterial({color:'#b7deef',transparent:true,opacity:.237,depthWrite:false}));
  streaks.name='rain-outside';streaks.frustumCulled=false;
  root.add(streaks);
  const positions=Array.from({length:count},(_,i)=>({
    x:-1.574+rand(7*i)*3.878,z:-2.529-1.106*rand(7*i+1),start:rand(i*7+2),
    speed:6.432+rand(i*7+3)*2.31,length:.054+.128*rand(i*7+4),
  }));
  return t=>{
    for(let i=0;i<count;i++){
      const {x,z,start,speed,length}=positions[i];
      const y=3.25*(1-(start+t*speed)%1),u=x+y*.114;
      point.setXYZ(2*i,u,y,z);point.setXYZ(2*i+1,u+.114*length,y+length,z);
    }
    point.needsUpdate=true;
  };
}

export function createRainProps(p:Performance){
  const kind=rainMoment(p);
  const root=new T.Group();
  const play:Update[]=[];
  if(kind==='lamp'||kind==='parcels'){
    root.add(stand(kind==='lamp'?lampDesk:giftsDesk));
    play.push(drizzle(root),kind==='lamp'?lamp(root):doorway(root));
  }
  if(kind==='listen')root.add(listeningStones());
  const update=(t:number)=>play.forEach(f=>f(t));
  const dispose=()=>root.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.LineSegments){
      o.geometry.dispose();o.material.dispose();
    }
  });
  return {root,update,dispose};
}
function RainScene({score,phase}:Props){
  const parts=useMemo(()=>createRainProps(score),[score]);
  const update=()=>parts.update(phase.current);
  useLayoutEffect(update);
  useLayoutEffect(()=>()=>parts.dispose(),[parts]);
  useFrame(update,-1);
  return <primitive object={parts.root} dispose={null}/>;
}

export function RainProps(p:Props){
  const kind=rainMoment(p.score);
  return kind==='lamp'||kind==='parcels'||kind==='listen'?<RainScene {...p}/>:null;
}
