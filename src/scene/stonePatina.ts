import type {MeshStandardMaterial} from 'three';

// Samples of a single continuous mineral field, in world metres. Four corners
// of a height slice are evaluated together. This avoids flattening the side
// of a pocket onto a UV plane or painting the same stripe on adjoining faces.
const pigment=`
varying vec3 vBank;
vec4 karstCorners(vec4 x,vec4 y,float z){
 vec4 h=x*(y+17.13)+y*(z+13.31)+z*(x+19.19);
 return fract((x+y+2.*h)*(z+h));
}
float limestoneNoise(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec2 x=fract((i.xx+vec2(0.,1.))*.1031);
 vec2 y=fract((i.yy+vec2(0.,1.))*.11369);
 vec2 z=fract((i.zz+vec2(0.,1.))*.13787);
 vec4 stones=mix(karstCorners(x.xyxy,y.xxyy,z.x),karstCorners(x.xyxy,y.xxyy,z.y),f.z);
 vec2 band=mix(stones.xz,stones.yw,f.x);
 return mix(band.x,band.y,f.y);
}
`;
const wash=`
float dryBank=smoothstep(-.17,.67,vBank.y+.047*sin(vBank.x*5.7+vBank.z*3.9));
float nearStone=1.-smoothstep(21.,48.,length(vViewPosition));
float grainWidth=max(length(dFdx(vBank)),length(dFdy(vBank)));
#ifdef FLAT_SHADED
 vec3 stoneFacing=cross(dFdx(vBank),dFdy(vBank));
 float upperStone=abs(stoneFacing.y)/max(length(stoneFacing),.0000001);
#else
 float upperStone=max(0.,inverseTransformDirection(vNormal,viewMatrix).y);
#endif
float chisel=0.;
#ifndef GARDEN_STEP
 if(nearStone<1.){
  float pocket=limestoneNoise(vBank*1.24);
  vec3 ash=mix(vec3(.084,.113,.085),vec3(.227,.232,.212),.73*pocket+.27*dryBank);
  diffuseColor.rgb=mix(ash,diffuseColor.rgb,nearStone);
 }
#endif
if(nearStone>.0){
 // Rotate each scale away from the previous one. The close mottling and
 // tiny pores disappear before a single grain becomes smaller than a pixel.
 mat3 turn=mat3(.8,.6,0.,-.48,.64,.6,.36,-.48,.8);
 vec3 p=turn*vBank;
 float body=limestoneNoise(p*1.73);
 vec3 bent=turn*p+vec3(.085,-.061,.087)*(body-.5);
 float weather=limestoneNoise(bent*6.2);
 float skin=1.-smoothstep(.012,.033,grainWidth);
 float chip=.5;
 if(skin>0.)chip=mix(.5,limestoneNoise(p*40.9+weather*.57),skin);
 float fine=1.-smoothstep(.0026,.0082,grainWidth);
 float pore=.5;
 #ifndef GARDEN_COMPACT_ROCK
 if(fine>0.)pore=mix(.5,limestoneNoise((turn*bent)*134.+.43*chip),fine);
 #endif
 float cloud=limestoneNoise(vBank*vec3(2.23,4.57,3.19)+vec3(weather*.51,.27*body,.35*chip));
 float trace=(1.-smoothstep(.006,.056+grainWidth*2.,abs(cloud-.51)))*smoothstep(.35,.71,weather)*skin;
 float damp=1.-smoothstep(.08,1.26+.4*body,vBank.y);
 float patina=smoothstep(.49,.75,.51*body+.34*weather+.15*chip+.125*damp+.055*upperStone);
 vec3 limestone=mix(vec3(.137,.166,.164),vec3(.285,.276,.225),.14+.65*body+.21*cloud);
 vec3 moss=mix(vec3(.046,.078,.037),vec3(.143,.173,.066),.52*weather+.48*chip);
 float flint=.83+.21*weather+.30*(chip-.5)+.29*(pore-.5)+.083*trace;
 #ifdef GARDEN_STEP
  // Foot traffic polishes the top. Let moss gather along the lower bevel.
  patina*=1.-.9*upperStone;
  limestone=mix(vec3(.115,.128,.116),vec3(.201,.187,.155),body);
  flint*=.48+.55*smoothstep(.071,.132,vBank.y);
 #endif
 vec3 stone=mix(limestone,moss,.77*patina)*flint*(.80+.2*upperStone);
 diffuseColor.rgb=mix(diffuseColor.rgb,stone,nearStone);
 chisel=nearStone*(.012*body+.009*weather+.0038*chip+.00072*pore-.00089*trace);
}
diffuseColor.rgb*=mix(vec3(.44,.49,.418),vec3(1.),dryBank);
#ifdef GARDEN_RIM
 // The exposed lip is warmer than the facing stone below the waterline.
 // Apply this wash after the batch colour, once for the whole revetment.
 float ledge=smoothstep(-.075,.24,vBank.y+.071*sin(vBank.x*1.37+vBank.z*.7));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.198,.196,.142),.18+.27*ledge);
#endif
`;

// Derivatives of the same field supply a soft relief without loading a normal map.
const relief=`
vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
vec3 r1=cross(v,normal),r2=cross(normal,u);
float det=dot(u,r1);
vec3 bevel=sign(det)*(dFdx(chisel)*r1+dFdy(chisel)*r2)/max(abs(det),.0000001);
normal=normalize(normal-bevel*min(1.,.26/max(length(bevel),.001)));
#ifdef FLAT_SHADED
 // Leave the close sculpted faces intact. The coarsest distant shell
 // has no vertex normals and otherwise flips abruptly in direct sun.
 vec3 sky=mat3(viewMatrix)*vec3(0.,1.,0.);
 normal=normalize(normal+sky*.33*(1.-nearStone));
#endif
`;

export function weatherRock(material:MeshStandardMaterial,compact=false){
 const step=material.name==='paving';
 const rim=material.name==='bankstone';
 if(rim)material.roughness=.89;
 const flags=(compact?'#define GARDEN_COMPACT_ROCK\n':'')+(step?'#define GARDEN_STEP\n':'')+(rim?'#define GARDEN_RIM\n':'');
 const layer=rim?'#include <color_fragment>':'#include <map_fragment>';
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vBank;\n'+shader.vertexShader.replace('#include <project_vertex>',`
vec4 bankWorld=vec4(transformed,1.);
#ifdef USE_BATCHING
bankWorld=batchingMatrix*bankWorld;
#endif
#ifdef USE_INSTANCING
bankWorld=instanceMatrix*bankWorld;
#endif
vBank=(modelMatrix*bankWorld).xyz;
#include <project_vertex>`);
  shader.fragmentShader=flags+pigment+shader.fragmentShader
   .replace(layer,layer+'\n'+wash)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+
    (rim?'':'roughnessFactor*=mix(.57,1.,dryBank);'))
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
 };
 material.customProgramCacheKey=()=> 'garden-karst-r5-'+Number(step)+'-'+Number(compact)+'-'+Number(rim);
}
