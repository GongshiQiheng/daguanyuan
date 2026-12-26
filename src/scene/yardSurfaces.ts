import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';

// The path mesh runs through every gate and is shared by the detailed
// courtyards and the panorama. Use its world position so neither the slab
// joints nor the scuffed edges change when the courtyard is streamed.
export const gardenSlabs=`
vec2 course=vPigment.xz/vec2(.872,.458);
vec2 blur=max(fwidth(course),vec2(.001));
course.x+=.5*mod(floor(course.y),2.);
float joint=gateJoint(course,blur);
float seed=gateHash(floor(course));
float walkNear=1.-smoothstep(15.,47.,length(vViewPosition));
float edgeRead=1.-smoothstep(.042,.22,max(blur.x,blur.y));
float dirt=.5+.23*sin(dot(vPigment,vec3(1.05,.77,.34)))+.21*sin(dot(vPigment,vec3(.38,1.78,1.49)));
float wear=.67+.165*seed+.139*dirt;
vec2 bevel=vec2(0.);
if(walkNear>.0){
 vec2 slabPoint=fract(course)-.5;
 float cloud=gateGrain(vPigment.xz*1.49);
 float pits=gateGrain(vPigment.xz*10.7+.82*cloud);
 float fine=1.-smoothstep(.009,.036,max(blur.x,blur.y));
 float dust=.5;
 if(fine>0.)dust=mix(.5,gateGrain(vPigment.xz*74.3+.54*pits),fine);
 float chip=.009*(pits-.5);
 vec2 roundEdge=smoothstep(vec2(.466+chip,.439+chip),vec2(.494),abs(slabPoint));
 bevel=roundEdge*sign(slabPoint)*edgeRead*walkNear;
 float stain=.33*(cloud-.5)+.28*(pits-.5)+.35*(dust-.5);
 wear*=1.+walkNear*stain-.12*length(bevel);
}
vec2 shoreTile=vPigment.xz-vec2(54.,-105.);
float waterStain=smoothstep(2.18,5.74,shoreTile.y+.31*dirt)*(1.-smoothstep(6.,12.,abs(shoreTile.x)));
waterStain*=1.-smoothstep(7.,9.,shoreTile.y);
vec3 courseTint=mix(vec3(1.02,.871,.837),vec3(.926,.931,.921),seed);
courseTint*=mix(vec3(1.),vec3(.55,.617,.516),waterStain);
diffuseColor.rgb*=courseTint*wear*(1.-(.38+.21*edgeRead)*joint);
`;

// Pigments on the supplementary architecture can be packed as batch
// colours. Age them after colour_fragment, once per surface in both tiers.
export function shadeOrnaments(material:MeshStandardMaterial){
 const role=material.userData.architecturalRole;
 const stone=role==='stone';
 if(material.map||(!stone&&!/^(jade|wood|blue|dark|gold|pink)$/.test(role)))return;
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 const tone=stone?`
 vec3 block=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 vec3 width=fwidth(block);
 float nearSill=1.-smoothstep(14.,38.,length(vViewPosition));
 float grain=.5;
 if(nearSill>0.){
  vec2 q=vec2(block.x+.72*block.z,block.y+.19*block.z);
  float soft=gateGrain(q*5.34);
  float fine=1.-smoothstep(.006,.031,length(width));
  grain+=nearSill*(.85*(soft-.5)+.77*(gateGrain(q*21.+soft)-.5)+fine*.93*(gateGrain(q*97.+soft)-.5));
 }
 float ring=abs(abs(block.y-.376)-.235);
 float cut=1.-smoothstep(.006,.013+.6*width.y,ring);
 float base=smoothstep(.039,.381,block.y+.086*(grain-.5));
 float cap=smoothstep(.63,.674,block.y);
 float groove=cut*(1.-smoothstep(.012,.062,width.y));
 diffuseColor.rgb*=mix(vec3(.187,.22,.203),vec3(.522,.531,.56),base)
   *(.783+.357*grain+.173*cap-.392*groove);
`:`
 float luma=dot(diffuseColor.rgb,vec3(.24,.65,.11));
 float brass=smoothstep(.26,.51,luma);
 vec3 faded=mix(diffuseColor.rgb,vec3(luma),.125-.075*brass);
 diffuseColor.rgb=faded*mix(vec3(.78,.742,.704),vec3(.91,.84,.72),brass);
 // Match the separate fretwork layer to the Chapter 17 unpainted gate.
 vec3 joinery=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 if(abs(joinery.x)<11.3&&abs(joinery.z-137.)<2.97&&joinery.y<5.3)
   diffuseColor.rgb=vec3(.159,.074,.038)*(.67+1.69*luma);
`;
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.fragmentShader=(stone?stoneTools:'')+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{'+tone+'}\n');
 };
 material.customProgramCacheKey=()=>key+(stone?'-porch-stone':'-beam-pigment-unpainted');
}
