import {lampFinish,lanternWork} from './lanternWork';
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {AdditiveBlending,DoubleSide,InstancedMesh,Matrix4} from 'three';
import type {Manifest} from '../data/types';

// Match the linked lantern poles in blender/spatial_world.py exactly,
// collapsing coincident start nodes at the north/south ends of a route.
export function pathLamps(nodes:Manifest['pathNodes']){
  const occupied=new Set<string>();
  return nodes.flatMap(({id,position},i)=>{
    const key=position.join(',');
    if(i%5||/^(ou|moonsteps)/.test(id)||occupied.has(key))return [];
    occupied.add(key);
    return [position];
  });
}

const vertex=`
  varying vec2 area;
  varying float fade;
  uniform float ground;
  void main(){
    area=position.xy*2.;
    vec4 spot=modelMatrix*instanceMatrix*vec4(0.,mix(2.4,.032,ground),0.,1.);
    vec4 mv=viewMatrix*spot;
    fade=(1.-smoothstep(132.,322.,-mv.z))*mix(.43,.92,smoothstep(5.,32.,-mv.z));
    if(ground>.5)mv+=viewMatrix*vec4(position.x*5.7,0.,position.y*5.7,0.);
    else {
      float size=length(instanceMatrix[0].xyz);
      mv.xyz+=vec3(position.xy*2.62,.27)*size;
      if(size<.999)fade=.79;
    }
    gl_Position=projectionMatrix*mv;
  }`;
const fragment=`
  varying vec2 area;
  varying float fade;
  uniform float ground;
  void main(){
    float radius=length(area);
    float light=pow(max(0.,1.-radius),2.1);
    float shine=.33*light+.68*pow(light,4.);
    gl_FragColor=vec4(1.,.63,.26,fade*mix(shine,.39*light,ground));
  }`;

export function Glow({places,ground,local=false}:{places:number[][];ground:number;local?:boolean}){
  const root=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const m=new Matrix4();
    places.forEach(([x,y,z,r=1],i)=>{
      if(local)m.makeScale(r,r,r).setPosition(x,y-2.4*r,z);
      else m.makeTranslation(x+2,y,z);
      root.current!.setMatrixAt(i,m);
    });
    root.current!.instanceMatrix.needsUpdate=true;
  },[places,local]);
  return <instancedMesh ref={root} args={[undefined,undefined,places.length]} name={ground?'灯下石路':'路灯光晕'} frustumCulled={false}>
    <planeGeometry/>
    <shaderMaterial uniforms={{ground:{value:ground}}} vertexShader={vertex} fragmentShader={fragment}
      transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} forceSinglePass/>
  </instancedMesh>;
}
function Lanterns({places,night}:{places:number[][];night:boolean}){
  const frame=useRef<InstancedMesh>(null),paper=useRef<InstancedMesh>(null);
  const pair=useMemo(lanternWork,[]);
  useEffect(()=>()=>{pair.frame.dispose();pair.paper.dispose()},[pair]);
  useLayoutEffect(()=>{
    const transform=new Matrix4();
    for(const mesh of [frame.current!,paper.current!]){
      places.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,transform.makeTranslation(x+2,y,z)));
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  },[places]);
  return <>
    <instancedMesh ref={frame} args={[pair.frame,undefined,places.length]} name="八角路灯 · 朱漆木骨" castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.76} onBeforeCompile={lampFinish}/>
    </instancedMesh>
    <instancedMesh ref={paper} args={[pair.paper,undefined,places.length]} name="八角路灯 · 糊纸" receiveShadow>
      <meshStandardMaterial vertexColors roughness={.85} emissive="#ffad52" emissiveIntensity={night?1.56:0}/>
    </instancedMesh>
  </>;
}
export default function Lamplight({manifest,night}:{manifest:Manifest;night:boolean}){
  const places=useMemo(()=>pathLamps(manifest.pathNodes),[manifest]);
  return <>
    <Lanterns places={places} night={night}/>
    {night&&<><Glow places={places} ground={0}/><Glow places={places} ground={1}/></>}
  </>;
}
