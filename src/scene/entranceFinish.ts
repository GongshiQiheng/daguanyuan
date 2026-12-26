import type {MeshStandardMaterial} from 'three';

// Chapter 17 specifies unpainted carved joinery and pale dressed walls.
// The exported "ceremonial" palette is also used for the reception halls.
// Restrict this correction to the gate, even on a batched overview material.
export function unpaintedGate(m:MeshStandardMaterial){
 const wall=m.name==='plaster';
 if(!wall&&!/^(?:darkwood|wood|latticewood)$/.test(m.name))return;
 const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
 const pigment=wall?'vec3(.692,.632,.512)':m.name==='darkwood'?'vec3(.115,.061,.036)':
   m.name==='latticewood'?'vec3(.138,.064,.027)':'vec3(.222,.113,.057)';
 m.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 gatePos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
if(abs(gatePos.x)<12.4 && abs(gatePos.z-137.)<5.12 && gatePos.y<9.8){
 float wear=clamp(dot(diffuseColor.rgb,vec3(.61,.27,.12)),.015,.58);
 float streak=sin(gatePos.x*21.+.29*sin(gatePos.y*2.)+gatePos.z*17.);
 float height=gatePos.y;
 ${wall?`
 float foot=1.-smoothstep(.51,1.24+.12*streak,height);
 float lintel=smoothstep(4.3,6.45,height);
 float face=1.-smoothstep(1.3,1.9,abs(gatePos.x));
 float overhang=smoothstep(3.89,4.36,height)*face;
 diffuseColor.rgb=${pigment}*(.76+.44*wear-.24*foot-.31*lintel-.066*overhang);
 `:`
 float grain=sin(gatePos.x*192.+gatePos.z*165.+2.6*streak+.43*sin(3.67*gatePos.y));
 grain*=1.-smoothstep(.009,.055,length(fwidth(gatePos.xz)));
 diffuseColor.rgb=${pigment}*(.62+1.33*wear+.084*grain+.053*streak);
 `}
}
`);
 };
 m.customProgramCacheKey=()=>key+'-unpainted-'+m.name;
}
