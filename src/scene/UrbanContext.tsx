import {useEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {placements,model} from '../../config/urban-instances-fast.json';
import {cityCulling,urbanBlock} from './urbanVisibility';
import {gardenSeason} from './seasonMaterials';
import {shelterUniforms} from './gardenShelter';
import {gatePaving,gatePots,gateStreet} from './gateSurfaces';

const shaded=new WeakSet<THREE.MeshStandardMaterial>();

// Every house uses the existing instanced street layout. Pigment and window
// variation depend on its position, never the transient visibility order.
export function shadeTown(material:THREE.MeshStandardMaterial){
 if(shaded.has(material))return;
 shaded.add(material);
 const name=material.userData.urbanRole;
 const role=new THREE.Vector3(Number(/roof|tile/.test(name)),Number(name==='paper'),
   Number(name==='paving'||name==='courtstone'));
 material.onBeforeCompile=shader=>{
  shader.uniforms.uTownRole={value:role};
  shader.uniforms.uTownLight=shelterUniforms.gardenLightSlope;
  shader.uniforms.uTownSeason=gardenSeason;
  shader.uniforms.uGatePots=gatePots;
  shader.vertexShader='varying vec4 vStreet;\n'+shader.vertexShader.replace('#include <project_vertex>',`
#include <project_vertex>
vec2 centre=instanceMatrix[3].xz;
float streetSeed=fract(sin(dot(centre,vec2(.1281,.9427)))*435.13);
vStreet=vec4(centre,transformed.y,streetSeed);`);
  shader.fragmentShader=`varying vec4 vStreet;
uniform vec3 uTownRole;
uniform vec4 uTownLight;
uniform float uTownSeason;
uniform float uGatePots;
${gatePaving}
`+shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
float laneDamp=1.-smoothstep(.1,1.72,vStreet.z);
float doorway=.5+.5*cos(vStreet.z*1.68-3.8);
float dusk=uTownLight.z;
float occupied=smoothstep(.5,.75,vStreet.w);
float warmth=mix(.74,1.04,vStreet.w);
float slopeWear=mix(.91,.63,laneDamp*(1.-uTownRole.z));
diffuseColor.rgb*=vec3(warmth, .85+.14*vStreet.w,1.)*slopeWear;
diffuseColor.rgb*=1.-.24*uTownRole.z;
diffuseColor.rgb*=1.-uTownRole.y*(.49-.27*doorway);
totalEmissiveRadiance+=vec3(.59,.29,.094)*dusk*occupied*doorway*uTownRole.y;
${gateStreet}
// The small houses behind the garden share a few simple roof shapes.
// Break up long runs of tile and let the eaves shade the street below.
float roofWear=.5+.23*sin(gatePoint.x*.42+gatePoint.z*.53)+.18*sin(gatePoint.z*1.7+gatePoint.x*.86);
float houseFoot=smoothstep(.09,.97,gatePoint.y);
float lintel=smoothstep(2.72,3.87,vStreet.z)*(1.-smoothstep(4.1,5.19,vStreet.z));
float woodShade=(1.-uTownRole.x)*(1.-uTownRole.z)*(.26*lintel+.19*(1.-houseFoot));
diffuseColor.rgb*=1.-woodShade;
float ridgeLight=smoothstep(3.71,5.06,vStreet.z);
vec3 slate=vec3(.78,.86,.849)*(.714+.266*roofWear+.21*ridgeLight);
diffuseColor.rgb*=mix(vec3(1.),slate,uTownRole.x);
if(uTownSeason>2.5){
 float settled=max(uTownRole.x*.71,uTownRole.z*.54);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.68,.76)*warmth,settled);
}`).replace('#include <fog_fragment>',`
#ifdef USE_FOG
 // Atmospheric perspective begins on the streets outside the garden.
 float townEdge=max(abs(vStreet.x),abs(vStreet.y));
 float distanceMix=smoothstep(24.,123.,length(vViewPosition));
 float cityMist=distanceMix*(.175+.291*smoothstep(130.,248.,townEdge));
 vec3 distantLight=mix(fogColor,vec3(.694,.79,.759),.43*(1.-dusk));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,distantLight,cityMist);
#endif
#include <fog_fragment>`);
 };
 material.customProgramCacheKey=()=>'capital-streets-r2';
 material.needsUpdate=true;
}

/** Keep every authored placement. Submit just the instances that can
 * contribute to this view, and to a pending shadow-map update. */
export default function UrbanContext({onTrees}:{onTrees:(rows:number[][])=>void}){
  const gltf=useGLTF(import.meta.env.BASE_URL+model);
  // The street placements travel only with this lazy chunk. Publish the
  // real tree locations once their matching timber trunks are available.
  useEffect(()=>{
    onTrees(placements.tree);
    return ()=>onTrees([]);
  },[onTrees]);
  const {scene,refresh}=useMemo(()=>{
    const group=new THREE.Group();group.name='宁荣府邸与京城街坊';
    const transforms:Record<string,number[][]>=placements;
    const types=new Map<string,Parameters<typeof urbanBlock>[0]>();
    gltf.scene.updateMatrixWorld(true);
    const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),position=new THREE.Vector3(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    const leafMatrix=new THREE.Matrix4().makeScale(.57,.57,.57).setPosition(0,2.13,0);
    const leafColor=new THREE.Color(.56,.69,.59);
    gltf.scene.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||Array.isArray(object.material))return;
      const kind=object.userData.urbanPrototype,rows=transforms[kind];if(!rows?.length)return;
      if(object.material instanceof THREE.MeshStandardMaterial)shadeTown(object.material);
      const mesh=new THREE.InstancedMesh(object.geometry,object.material,rows.length);
      mesh.name=object.name;mesh.userData.urbanContext=true;mesh.userData.urbanRole=object.material.userData.urbanRole;
      mesh.userData.urbanPrototype=kind;
      const foliage=kind==='tree'&&['leaf','lightleaf'].includes(mesh.userData.urbanRole);
      const basis=foliage?leafMatrix.clone().multiply(object.matrixWorld):object.matrixWorld;
      const parts=types.get(kind)??[];
      const shared=parts.find(p=>p.basis.equals(basis));
      if(shared)mesh.instanceMatrix=shared.mesh.instanceMatrix;
      else rows.forEach((row,i)=>{
        position.fromArray(row);scale.fromArray(row,4);rotation.setFromAxisAngle(up,row[3]);
        matrix.compose(position,rotation,scale).multiply(basis);mesh.setMatrixAt(i,matrix);
      });
      if(foliage){
        if(shared?.mesh.instanceColor)mesh.instanceColor=shared.mesh.instanceColor;
        else for(let i=0;i<rows.length;i++)mesh.setColorAt(i,leafColor);
      }
      mesh.castShadow=!['paving','courtstone','water'].includes(mesh.userData.urbanRole);mesh.receiveShadow=true;
      // Broad-phase bounds stay valid when an orbit changes the active prefix.
      mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
      parts.push({mesh,basis});types.set(kind,parts);
    });
    const blocks=Array.from(types,([kind,parts])=>urbanBlock(parts,transforms[kind]));
    return {scene:group,refresh:cityCulling(blocks)};
  },[gltf]);
  useFrame(({camera,gl,scene:world})=>{
    const shadows=gl.shadowMap.enabled&&(gl.shadowMap.autoUpdate||gl.shadowMap.needsUpdate);
    refresh(camera,shadows?world.getObjectByName('garden-sun'):undefined);
  });
  useEffect(()=>()=>{scene.traverse(object=>{if(object instanceof THREE.InstancedMesh)object.dispose()})},[scene]);
  return <primitive object={scene}/>;
}
