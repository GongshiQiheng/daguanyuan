import {MeshStandardMaterial,type Material,type Vector3} from 'three';

// The handmade yokes have no UV islands. Their Blender rest pose is in
// metres, with Z pointing forward. Follow the slope over both shoulders.
// Sleeves and fitted robes have an unwrapped circumference in U instead.
const clothRest=`
  vec2 panel=vec2(position.x,position.y-.5*abs(position.z));
  if(uv.y<-.01) panel=vec2(uv.x*.40,position.y);
  // Woven silk is also used on books, shoes and hair ornaments. Keep the
  // weave on the body and sleeves, away from those prop-local frames.
  float garment=step(.20,position.y)*step(position.y,1.56)*
    step(max(abs(position.x),abs(position.z)),.36);
  vCostumeRest=vec3(panel,garment);
`;

// A small four-petal lozenge in the weave. Work in metres before skinning,
// and filter the repeat *before* wrapping it so seams never light up.
const damask=`
  vec2 cell=vec2(panel.x+panel.y,panel.x-panel.y)*16.;
  vec2 petal=abs(fract(cell+.5)-.5);
  float radius=length(petal);
  float lobes=1.-2.*petal.x*petal.y/max(dot(petal,petal),.0001);
  float flower=1.-smoothstep(.011,.048,abs(radius-.142-.139*lobes));
  float heart=1.-smoothstep(.016,.049,radius);
  float seed=1.-smoothstep(.018,.047,abs(max(petal.x,petal.y)-.38)+min(petal.x,petal.y));
  float satin=flower+.75*heart+.6*seed-.126;
  diffuseColor.rgb*=1.+.094*satin*detail;
  roughnessFactor+=detail*(.032-.047*satin);
`;

function silk(printed:boolean){
  return `
  vec2 panel=vCostumeRest.xy;
  vec2 footprint=fwidth(panel);
  float detail=vCostumeRest.z*(1.-smoothstep(.0017,.0045,max(footprint.x,footprint.y)));
  if(detail>0.){
    ${printed?'':damask}
    vec2 pitch=vec2(235.,157.);
    vec2 yarn=(1.-smoothstep(vec2(.16),vec2(.45),footprint*pitch))*
      sin(6.2831853*pitch*panel);
    float thread=yarn.x*(.55+.45*yarn.y);
    float glancing=1.-abs(dot(normal,normalize(vViewPosition)));
    diffuseColor.rgb*=1.+detail*thread*(.033+.055*glancing);
    roughnessFactor-=detail*thread*.029;
  }
`;
}

// The combed locks have no UVs. Bend the fibres around the part and let
// them fall vertically below the temples. The tangent of each contour is
// reconstructed in view space, so the sheen turns with the actor and light.
const hair=`
  vec3 p=vCostumeRest;
  float across=length(vec2(p.x,max(p.y-26.,0.)))+.12*p.z;
  float lock=across*.225+.28*sin(dot(p,vec3(.031,.049,.026)));
  vec2 slope=vec2(dFdx(lock),dFdy(lock));
  vec3 along=dFdx(vViewPosition)*slope.y-dFdy(vViewPosition)*slope.x;
  float chroma=max3(diffuseColor.rgb)+max3(-diffuseColor.rgb);
  // The cap already has sculpted fibres running up to the knot.
  float crown=smoothstep(94.,143.,p.y)*smoothstep(-27.,32.,p.z);
  float detail=(1.-.83*crown)*(1.-smoothstep(.22,.485,length(slope)))*
    (1.-smoothstep(.065,.17,chroma));
  if(detail>0.){
    vec3 halfRay=normalize(vViewPosition);
    #if NUM_DIR_LIGHTS > 0
      halfRay=normalize(halfRay+directionalLights[0].direction);
    #endif
    float sheen=saturate(1.-5.*pow2(dot(along,halfRay))/max(dot(along,along),1.e-12));
    float strand=.67*sin(6.2831853*lock+.93*sin(2.34*lock))+.33*sin(3.95*lock);
    diffuseColor.rgb*=1.+detail*(.16+.13*sheen)*strand;
    roughnessFactor+=detail*(.035-.063*sheen-(.042+.047*sheen)*strand);
  }
`;

// The neck mount stays fixed under the nod pivot. Measure the contact in
// rest space so the soft shadow cannot slide with the gaze. Fade it out
// before the neck is too small to resolve. No extra texture or shadow pass.
const neckContact=`
  float radius=length(vNeckOffset.xz*vec2(1.,1.04));
  float band=smoothstep(-.015,.01,vNeckOffset.y)*(1.-smoothstep(.036,.056,vNeckOffset.y));
  float shade=band*(1.-smoothstep(.034,.063,radius))*
    (1.-smoothstep(.005,.014,length(fwidth(vNeckOffset))));
  diffuseColor.rgb*=1.-vec3(.36,.42,.45)*shade;
  roughnessFactor+=.072*shade;
`;

const surfaces={
  silk:{rest:clothRest,finish:silk(false)},
  // The imported Ming panels already have a printed motif and normal map.
  // Use their cutting layout, with only directional thread highlights.
  printed:{rest:'vCostumeRest=vec3(uv*2.55,1.);',finish:silk(true)},
  hair:{rest:'vCostumeRest=position*1000.;',finish:hair},
};

function surfaceFor(m:MeshStandardMaterial){
  if(m.name==='Combed dark hair')return 'hair';
  if(m.name==='Woven silk')return 'silk';
  if(/^11_front1(?:\.\d+)?$/.test(m.name)&&m.map&&m.normalMap)return 'printed';
}

const applied=new WeakSet<Material>();
const common='#include <common>';
const declare=common+'\nvarying vec3 vCostumeRest;';
const begin='#include <begin_vertex>';
const maps='#include <normal_fragment_maps>';

/** Install once on a disposable actor material, sharing the original maps. */
export function applyCostumeSurface(material:Material,neckMount?:Vector3):void{
  if(!(material instanceof MeshStandardMaterial)||applied.has(material))return;
  const kind=surfaceFor(material);
  if(!kind)return;
  const collar=kind==='silk'?neckMount?.clone():undefined;
  const varying=collar?'\nvarying vec3 vNeckOffset;':'';
  const uniform=collar?'\nuniform vec3 uNeckMount;':'';
  const rest=surfaces[kind].rest+(collar?'vNeckOffset=position-uNeckMount;':'');
  const finish=surfaces[kind].finish+(collar?neckContact:'');
  const before=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const {vertexShader:v,fragmentShader:f}=shader;
    if(!v.includes(common)||!f.includes(common)||!v.includes(begin)||!f.includes(maps))return;
    if(collar)shader.uniforms.uNeckMount={value:collar};
    shader.vertexShader=v.replace(common,declare+varying+uniform).replace(begin,begin+'\n{'+rest+'}\n');
    shader.fragmentShader=f.replace(common,declare+varying).replace(maps,maps+'\n{'+finish+'}\n');
  };
  material.customProgramCacheKey=()=>key+'|costume-v1-'+kind+(collar?'-collar':'');
  material.needsUpdate=true;
  applied.add(material);
}
