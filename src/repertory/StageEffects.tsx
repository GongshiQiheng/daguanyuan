import {CreekRock} from '../scene/CreekRockProp';
import {StudyVisits} from './StudyVisits';
import {FestivalProps} from './FestivalProps';
import {TowerProps} from './TowerProps';
import {PictureProps} from './PictureProps';
import {VisitBamboo} from './VisitBamboo';
import {BranchBird} from './BranchBird';
import VisitObjects from './VisitScene';
import WitnessProps from './WitnessProps';
import {FishingScene} from './FishingScene';
import {splash,splashAt} from './fishing';
import {Smartweed} from './Smartweed';
import {paintPanorama,type ViewSeason} from './panorama';
import {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
import {windowCloth} from './viewpoint';
import {WinterProps} from './WinterProps';
import {RainProps} from './RainProps';
import {ChamberProps} from './ChamberProps';
import {IdentityProps} from './IdentityProps';
import {Crane} from './WhiteCrane';
import {GardenPoetry} from './GardenPoetry';
import {RequiemProps} from './RequiemProps';
import {ErrandProps} from './ErrandProps';
import {PeriodObjects} from './PeriodObjects';
import {RidingHorse} from './RidingHorse';
import {StageObjects} from './StageObjects';
import {writingAtDesk} from './blocking';
import {BrushModel} from './Props';
import {fallingSilk} from './fallingSilk';
import {brushTip,crease,eggAt} from './movement';
import {ease} from './director';
import {Flutter} from './JadeButterfly';
import type {StageShot} from './stagePhase';

export {Flutter};

type Props=StageShot&{inscription?:string};
const pi=Math.PI;
function rand(index:number) {
  const v=Math.sin(index*17.359+2.465)*4131.1;
  return v-Math.floor(v);
}

/** A shallow screen-independent lake. Reflection, moon path and wavefront all
 * use metre coordinates; rewinding the shot also rewinds the disturbance. */
function Waters({score,phase}:Props){
  const material = useRef<THREE.ShaderMaterial>(null);
  const night=score.night;
  const bank=useMemo(()=>({
    now:{value:0},moon:{value:night?1:0},beam:{value:night?new THREE.Color('#dae4dd'):new THREE.Color('#ffefcb')},
    shallow:{value:new THREE.Color(night?'#487b85':'#7da594')},deep:{value:new THREE.Color(night?'#172f43':'#3f7975')},
    front:{value:-1},centre:{value:new THREE.Vector2(-1.83,-3.03)},
  }),[night]);
  useFrame(()=>{
    if(!material.current)return;
    const u=material.current.uniforms;
    const t=phase.current;
    u.now.value=(score.beat.durationMs*.001)*t;
    const fishing=score.scene.id==='cheng120.081.revisit';
    const falling=fishing&&score.beat.id==='moment';
    if(fishing){
      u.centre.value.set(falling?splash[0]:-.258,falling?splash[2]:3.141);
      u.front.value=falling?(t-splashAt)*3.4:score.beat.id==='catch'?(t-.496)*4.1:-1;
    }else{
      u.centre.value.set(-1.83,-3.03);
      u.front.value=score.beat.id==='water' ? (t-.64)*3 : score.beat.id==='crane'?1.1+t*3:-1;
    }
  });
  return <mesh rotation-x={-pi/2} position={[0,-.296,0]}>
    <planeGeometry args={[53,53,1,1]}/>
    <shaderMaterial ref={material} uniforms={bank} vertexShader={`
    varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`} fragmentShader={`
    varying vec3 world;uniform float now,moon,front;uniform vec3 shallow,deep,beam;uniform vec2 centre;
    float g(vec2 p){return fract(sin(dot(p,vec2(31.9,44.1)))*4651.483);}
    float n(vec2 p){
      vec2 i=floor(p),f=smoothstep(0.,1.,fract(p));
      return mix(mix(g(i),g(i+vec2(1.,0.)),f.x),mix(g(i+vec2(0.,1.)),g(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p = world.xz;
      float swells=n(p*vec2(1.3,9.)+vec2(now*.44,now*.52));
      float foam=n(p*vec2(4.7,35.)-now*vec2(.23,.72));
      float facets=n(p*vec2(17.,86.)+now*.67);
      float glints=smoothstep(.68,.90,.23*swells+.37*foam+.40*facets);
      float width=abs(p.x-1.9+.44*(foam-.5));
      float fall=exp(-width*width*.94);
      vec3 base=mix(deep,shallow,.16+.51*swells+.14*foam+.18*facets);
      float spread=length((p-centre)*vec2(1.,1.07));
      float ring=(front>0.?1.:0.)*(1.-smoothstep(1.3,3.5,front))*
        exp(-12.*abs(spread-front))*(.69+.31*cos((spread-front)*49.));
      float spreadAway=smoothstep(4.,18.,length(p));
      base=mix(base,deep,.21+.24*spreadAway);
      vec3 c=base+(fall*(.09+.91*glints)+glints*.115+ring*.41)*beam*(.64+moon*.67);
      c=mix(c,mix(shallow,beam,.31),spreadAway*.32);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}/>
  </mesh>;
}

function Particles({score,phase}:Props) {
  const mesh=useRef<THREE.InstancedMesh>(null);
  const snow=score.set==='snow'||score.set==='boat'||score.set==='shore',count=snow?370:score.set==='gate'?32:113;
  const item=useMemo(()=>new THREE.Object3D(),[]);
  useFrame(()=>{
    const m=mesh.current;if(!m)return;
    const t=phase.current;
    for(let i=0;i<count;i++){
      const v=(rand(37*i+1)+t*(.47+.86*rand(23*i+5)))%1;
      const wind=t*6+rand(i)*19;
      item.position.set(-3.45+6.9*rand(i+24)+.42*Math.sin(wind+v*4),4.71*(1-v)-.08,
        (score.set==='gate'?1.39:3.9)*(.63-rand(i*7+3)));
      item.rotation.set(v*27+i,wind+i*.82,v*12+wind);
      item.scale.setScalar((snow?.008:.02)*(.42+rand(i+9)));
      item.updateMatrix();m.setMatrixAt(i,item.matrix);
    }
    m.instanceMatrix.needsUpdate=true;
  });
  return <instancedMesh ref={mesh} args={[undefined,undefined,count]} frustumCulled={false}>
    <sphereGeometry args={[1,6,4,0,pi*2,0,snow?pi:.84]}/>
    <meshStandardMaterial color={snow?'#fcfafa':'#ffc6bd'} side={THREE.DoubleSide} emissive={snow?'#fff4f0':'#d3969b'} emissiveIntensity={.32}/>
  </instancedMesh>;
}

function Moon() {
  return <group position={[1.96,3.376,-6.61]}>
    <mesh><sphereGeometry args={[.407,40,21]}/><meshBasicMaterial fog={false} color="#fff8dc"/></mesh>
    <mesh><planeGeometry args={[4,4]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
      vertexShader="varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
      fragmentShader="varying vec2 v;void main(){float a=length(v-.5)*2.;gl_FragColor=vec4(.94,.86,.65,.34*pow(max(0.,1.-a),3.));}"/></mesh>
  </group>;
}

function Brush({score,phase}:Props){
  const root=useRef<THREE.Group>(null);
  useFrame(()=>{if(root.current)root.current.position.fromArray(brushTip(score,phase.current))});
  return <group ref={root} rotation={[.036,0,-.176]} name="writing-brush"><BrushModel/></group>;
}
function Keepsake({score,phase}:Props) {
  const root=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!root.current)return;
    if(score.set==='pavilion'){
      root.current.position.fromArray(windowCloth(phase.current).position);return;
    }
    const {position,owner}=crease(phase.current);
    root.current.position.fromArray(position);
    root.current.userData.owner=owner;
  });
  return <group ref={root} name="handkerchief">
    {[0,1,2,3].map(i=><group key={i} position={[i*.019-.037,0,.017*Math.sin(i)]} rotation-z={(i-1.5)*.089}>
      <mesh position-y={-.104}><boxGeometry args={[.031,.214,.019]}/><meshStandardMaterial color={i%2?'#bbdee0':'#e9eee6'}/></mesh>
      <mesh position-y={-.186}><boxGeometry args={[.032,.014,.021]}/><meshStandardMaterial color="#b75f66"/></mesh>
    </group>)}
  </group>;
}
function Garments({score,phase}:Props){
  const silk=useMemo(fallingSilk,[]);
  useEffect(()=>silk.dispose,[silk]);
  useFrame(()=>silk.update(score.beat.id==='empty'?phase.current:0));
  return <>
    <mesh name="silk-garments" frustumCulled={false} geometry={silk.geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.689}/>
    </mesh>
    <mesh name="silk-contact" frustumCulled={false} geometry={silk.shade}>
      <meshBasicMaterial vertexColors transparent depthWrite={false}/>
    </mesh>
  </>;
}
function Egg({phase}:Props){
  const root=useRef<THREE.Mesh>(null),chopsticks=useRef<THREE.Group>(null);
  useFrame(()=>{
    const t=phase.current;
    if(!root.current||!chopsticks.current)return;
    root.current.position.fromArray(eggAt(t));
    const tip=root.current.position.clone();
    if(t>.512)tip.fromArray(eggAt(.512));
    const handle=new THREE.Vector3(.19,1.084+.11*ease(t,.21,.52),.534);
    chopsticks.current.visible=t>.12&&t<.81;
    chopsticks.current.position.copy(handle);
    chopsticks.current.scale.z=handle.distanceTo(tip);
    chopsticks.current.lookAt(chopsticks.current.parent?.localToWorld(tip)??tip);
  });
  return <>
    <mesh ref={root} scale={[.034,.044,.034]}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#fff1cc"/></mesh>
    <group ref={chopsticks}>{[-1,1].map(s=><mesh key={s} position={[s*.026,0,.5]} rotation-x={pi/2}>
      <cylinderGeometry args={[.006,.008,1,9]}/><meshStandardMaterial color="#82442c"/>
    </mesh>)}</group>
  </>;
}

const outdoors=new Set(['lunargate','gate','peach','stream','peonies','wall','shore','boat','bridge','snow','pavilion','crossing','bamboo','moss','roses','rockery','threshold','sedan']);
function Distance({season}:{season:ViewSeason}){
  const geometry=useMemo(()=>paintPanorama(season),[season]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} name="far-bank" renderOrder={870}>
    <meshBasicMaterial vertexColors fog={false} side={THREE.DoubleSide} toneMapped={false}/>
  </mesh>;
}

// These cues can be repeated inside a real courtyard. The local stage
// remains in metres, the building and its ambient effects stay outside.
export function TableEffects(props:Props) {
  const {score}=props;
  return <>
    <StageObjects {...props}/>
    <VisitBamboo {...props}/>
    <StudyVisits {...props}/>
    <PictureProps {...props}/>
    <PeriodObjects {...props}/>
    {writingAtDesk(score)&&<Brush {...props}/>}
    {score.scene.id==='original80.074.search-chest'&&<Garments {...props}/>}
    {score.beat.id==='egg'&&<Egg {...props}/>}
  </>;
}

export default function StageEffects(props:Props) {
  const {score}=props;
  return <>
    {outdoors.has(score.set)&&<Distance season={score.night?'moon':['snow','shore','boat'].includes(score.set)?'cold':'warm'}/>}
    {score.set==='lunargate'&&<BranchBird {...props}/>}
    <TableEffects {...props}/>
    {score.scene.id==='original80.076.miaoyu-arrives'&&<CreekRock/>}
    <FestivalProps {...props}/>
    <TowerProps {...props}/>
    <VisitObjects {...props}/>
    {score.scene.id==='cheng120.081.revisit'&&<FishingScene {...props}/>}
    <WitnessProps {...props}/>
    {score.set==='bridge'&&score.scene.id==='original80.079.match'&&<Smartweed {...props}/>}
    <ErrandProps {...props}/>
    <RequiemProps {...props}/>
    <GardenPoetry {...props}/>
    <WinterProps {...props}/>
    <RainProps {...props}/>
    <ChamberProps {...props}/>
    <IdentityProps {...props}/>
    {score.set==='crossing'&&score.visible.some(a=>a.id==='xuepan')&&<RidingHorse phase={props.phase}/>}
    {(score.scene.id.endsWith('026.handkerchief')||score.set==='pavilion'&&score.side==='inner'&&score.beat.id==='hear')&&<Keepsake {...props}/>}
    {['pavilion','stream','snow','peach','bridge','crossing','boat','vision'].includes(score.set)&&<Waters {...props}/>}
    {score.set==='pavilion'&&score.side!=='inner'&&score.beat.id==='chase'&&[0,1].map(i=><Flutter {...props} index={i} key={i}/>)}
    {score.beat.id==='crane'&&<Crane {...props}/>}
    {score.set==='stream'&&score.night&&<Moon/>}
    {['peach','gate','snow','wall','boat','shore','peonies','vision'].includes(score.set)&&<Particles {...props}/>}
  </>;
}
