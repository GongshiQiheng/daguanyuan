import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';
import {surface} from './visitRoomBatch';

const shade=`
{
vec3 p=yardPoint.xyz;
float kind=floor(yardPoint.w+.5);
vec3 facet=abs(cross(dFdx(p),dFdy(p)));
vec2 q=facet.y>max(facet.x,facet.z)?p.xz:vec2(facet.z>facet.x?p.x:p.z,p.y);
vec2 pixel=max(vec2(.0001),fwidth(q));
float cloud=gateGrain(q*2.36);
float fleck=gateGrain(q*17.9+cloud);
float stain=.95+.19*(cloud-.5)+.16*(fleck-.5);
if(kind==${surface.floor}.){
  vec2 tile=q/vec2(.652,.388);
  tile.x+=.5*mod(floor(tile.y),2.);
  float edging=1.-smoothstep(.168,.187,abs(q.y-2.134));
  stain*=1.-.219*edging;
  float joint=gateJoint(tile,pixel/vec2(.652,.388));
  float light=gateGrain(.87*q+cloud*.37);
  stain*=(.96+.183*(gateHash(floor(tile))-.5)-.41*joint)*(.61+.44*smoothstep(.22,.71,light+.098*fleck));
  vec2 edge=max(abs(q-vec2(.974,-1.312))-vec2(.447,.178),vec2(0.));
  stain*=.488+.512*smoothstep(.0,.45,length(edge));
  stain*=.46+.54*smoothstep(.15,.63,length(q-vec2(-.93,-1.54)));
  stain*=.65+.35*smoothstep(.94,2.48,abs(p.z+3.));
}else if(kind==${surface.brick}.){
  vec2 offset=p.xy-vec2(0.,1.53);
  float angle=atan(offset.x,offset.y)*7.639437;
  float join=smoothstep(.475,.5,abs(fract(angle)-.5));
  stain*=.92+.139*gateHash(vec2(floor(angle),9.28))-.23*join+.124*(fleck-.5);
  stain*=.73+.27*smoothstep(.15,1.51,p.y);
}else if(kind==${surface.clay}.){
  stain*=.69+.33*smoothstep(.21,.84,p.y+.19*cloud);
}else if(kind==${surface.table}.){
  float vein=gateGrain(q*vec2(7.,13.)+.94*cloud);
  stain*=1.-.19*smoothstep(.619,.782,vein);
}else if(kind==${surface.wood}.||kind==${surface.post}.){
  vec2 grain=kind==${surface.post}.?q.yx:q;
  stain*=.896+.221*gateGrain(grain*vec2(6.4,86.)+1.921*cloud);
}else if(kind==${surface.paper}.){
  vec2 marks=yardText*vec2(10.,8.);
  float seal=1.-smoothstep(.041,.058,max(abs(yardText.x-.139),abs(yardText.y-.73)));
  float margin=step(.193,yardText.x)*step(yardText.x,.891)*step(abs(yardText.y-.485),.348);
  float ink=smoothstep(.45,.61,gateGrain(marks*2.5))*step(abs(fract(marks.x)-.5),.346);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.076,.035),seal);
  stain*=1.-.667*margin*ink;
}
diffuseColor.rgb*=stain;
}
`;

export const courtyardFinish:MeshStandardMaterial['onBeforeCompile']=shader=>{
  const vary='varying vec4 yardPoint; varying vec2 yardText;\n';
  shader.vertexShader=vary+'attribute float visitKind;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nyardPoint=vec4(position,visitKind);yardText=uv;');
  shader.fragmentShader=vary+stoneTools+shader.fragmentShader.replace(
    '#include <color_fragment>','#include <color_fragment>\n'+shade);
};
