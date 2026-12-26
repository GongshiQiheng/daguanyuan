import {morningLight} from './morningLight';
import {viewResources} from './viewResources';
import * as THREE from 'three';

export function finishSet(source: THREE.Group, night: boolean, dawn?:'gate'|'study') {
  const model = source.clone(true);
  const handles=viewResources();
  const light=dawn&&morningLight(dawn==='study');
  const materials = new Map<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();
  function paint(src: THREE.MeshStandardMaterial) {
    const prior = materials.get(src);
    if (prior) return prior;
    const m = src.clone();
    materials.set(src,m);
    m.name = src.name;
    if (m.name === 'lamp') {
      m.emissive.set('#ff8e39');
      m.emissiveIntensity=night ? 2.25 : .28;
    }
    if (m.name === 'paper' && night) {
      m.emissive.set('#ffb468');
      m.emissiveIntensity=.40;
    }
    if (m.name === 'petal') m.emissive.setScalar(night ? .043 : .037);
    const grain = ['cedar','plaster','masonry','silk'].includes(m.name);
    const wood = m.name === 'cedar';
    if (grain) {
      m.customProgramCacheKey=()=> 'copse-grain-'+m.name;
      m.onBeforeCompile = shader => {
        shader.vertexShader='varying vec3 woodPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwoodPos=position;');
        shader.fragmentShader=`
varying vec3 woodPos;
float mottling(vec2 uv){
 vec2 i=floor(uv), f=fract(uv); f=f*f*(3.-2.*f);
 vec4 h = fract(sin(vec4(0.,13.17,78.23,91.4)+dot(i,vec2(13.17,78.23)))*43758.5);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`+shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
vec2 grainSpace=vec2(woodPos.x+woodPos.z*.67,woodPos.y+woodPos.z*.81);
float grain=mottling(grainSpace*${wood ? 'vec2(114.,5.)' : '28.'});
float grain2=mottling(grainSpace*${wood ? 'vec2(42.,1.38)' : '6.2'});
float veins=mottling(grainSpace*282.);
diffuseColor.rgb*=.838+.114*grain+.133*grain2+.078*veins;
`);
      };
    }
    light?.apply(m);
    return m;
  }
  model.traverse(o=>{
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry=handles.geometry(o.geometry);
    o.material=Array.isArray(o.material)?o.material.map(paint):paint(o.material);
    o.castShadow = !['lamp','petal'].includes(o.material.name);
    o.receiveShadow = true;
  });
  return {model,light,dispose:()=>{light?.dispose();handles.dispose();materials.forEach(m=>m.dispose())}};
}
