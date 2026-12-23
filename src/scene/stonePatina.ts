import type {MeshStandardMaterial} from 'three';

// World-space veining crosses the old UV seams. Triplanar projection
// prevents the vertical sides of tall rocks from stretching into streaks.
const pigment=`
varying vec3 vBank;
float gritHash(vec2 p) {
 vec3 v=fract(p.xyx*vec3(.1071,.1137,.1093));
 v+=dot(v,v.yzx+13.17);
 return fract((v.x+v.y)*v.z);
}
float grit(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(gritHash(i),gritHash(i+vec2(1,0)),f.x),mix(gritHash(i+vec2(0,1)),gritHash(i+1.),f.x),f.y);
}
float mineral(vec3 p,vec3 weight){
 return dot(weight,vec3(grit(p.zy),grit(p.xz),grit(p.xy)));
}
`;
const wash=`
float dryBank=smoothstep(-.19,.70,vBank.y+.06*sin(vBank.x*5.7+vBank.z*3.9));
float nearStone=1.-smoothstep(26.,52.,length(vViewPosition));
vec3 facets=cross(dFdx(vBank),dFdy(vBank));
vec3 face=abs(facets)/max(length(facets),.0000001);
vec3 mask=face*face;
float chisel=0.;
if(nearStone>.0){
 vec3 p=vBank*vec3(1.92,2.78,1.82);
 float patchTone=mineral(p*.719,mask);
 float flint=mineral(p*3.96+.79*patchTone,mask);
 float grains=mineral(p*24.92+.78*flint,mask);
 float layer=mineral(p*vec3(1.42,3.4,1.42)+.933*patchTone+.16*grains,mask);
 float line=smoothstep(.425,.502,layer)-smoothstep(.502,.555,layer);
 chisel=(.04*patchTone+.027*layer+.012*flint+.0027*grains-.0032*line)*nearStone;
 float k=.196+.635*patchTone+.453*flint+.226*layer+.45*(grains-.5)-.159*line;
 vec3 mottled=mix(vec3(.132,.17,.16),vec3(.346,.345,.286),smoothstep(.36,.72,layer));
 vec3 lichen=mix(vec3(.109,.133,.058),vec3(.17,.218,.079),grains);
 float damp=1.-smoothstep(.087,1.36,vBank.y);
 float cover=smoothstep(.59,.82,patchTone*.43+flint*.22+grains*.12+face.y*.211+.128*damp);
 vec3 stone=mix(mottled,lichen,cover*.937)*max(.218,k);
 diffuseColor.rgb=mix(diffuseColor.rgb,stone*mix(.69,1.,face.y),nearStone);
}
diffuseColor.rgb*=mix(vec3(.37,.425,.362),vec3(1.),dryBank);
`;

// Unlike a normal map, these derivatives use the three projections above.
// Clamp the slope where a large triangle crosses an edge of the screen.
const relief=`
vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
vec3 r1=cross(v,normal),r2=cross(normal,u);
float det=dot(u,r1);
vec3 bevel=sign(det)*(dFdx(chisel)*r1+dFdy(chisel)*r2)/max(abs(det),.0000001);
normal=normalize(normal-bevel*min(1.,.46/max(length(bevel),.001)));
`;

export function weatherRock(material:MeshStandardMaterial){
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
  shader.fragmentShader=pigment+shader.fragmentShader
   .replace('#include <map_fragment>','#include <map_fragment>\n'+wash)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=mix(.41,1.,dryBank);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
 };
 material.customProgramCacheKey=()=> 'garden-karst-r1';
}
