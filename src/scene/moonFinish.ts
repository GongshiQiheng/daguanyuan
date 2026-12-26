import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';
import {archCentre} from './moonStone';

// Surface coordinates stay fixed to the performance even as the camera
// changes side. Grain and mortar are filtered in metres, without bitmaps.
type Paint=MeshStandardMaterial['onBeforeCompile'];
export const moonFinish:Paint=shader=>{
  const local='varying vec3 vMoonPoint;\nvarying float vMoonPart;\n';
  shader.vertexShader=local+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvMoonPoint=position;vMoonPart=uv.x;');
  shader.fragmentShader=local+stoneTools+shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 m=vMoonPoint;
vec3 face=abs(cross(dFdx(m),dFdy(m)));
vec3 pix=max(fwidth(m),vec3(.0001));
vec2 pixel=max(pix.xy,pix.zz);
float dust=1.-smoothstep(.004,.026,max(pixel.x,pixel.y));
float gateLamp=0.;
float edge=0.;
float x=abs(m.x);
if(vMoonPart>1.5){
  bool topFace=face.y>max(face.x,face.z);
  vec2 q=topFace?m.xz:vec2(face.x>face.z?m.z:m.x,m.y);
  float body=gateGrain(q*2.36);
  float worn=gateGrain(q*9.82+.37*body);
  float speck=gateGrain(q*62.7+worn);
  float grain=(body-.5)*.139+(worn-.5)*.201+(speck-.5)*.29*dust;
  if(vMoonPart<2.5){
    // Slate flagstones. Separate the slightly polished centre from the
    // wet bed edging and gather a soft occlusion beneath the door leaves.
    vec2 tile=(q+vec2(.343,.024))/vec2(.678,.435);
    tile.x+=.5*mod(floor(tile.y),2.);
    float seam=gateJoint(tile,pix.xz/vec2(.678,.435));
    float fleck=gateHash(floor(tile));
    vec3 slab=mix(vec3(.126,.141,.143),vec3(.256,.239,.204),.74*fleck+.26*body);
    float under=1.-smoothstep(.025,.37,abs(m.z+.032));
    float bank=1.-smoothstep(.016,.59,abs(x-2.436)+.14*worn);
    float strip=1.-smoothstep(.025,.106,abs(x-1.4));
    float root=1.-smoothstep(.1,.46,length(vec2(x-2.39,m.z-.424)));
    float polish=1.-smoothstep(.14,1.31,x+.083*body);
    edge=seam;
    diffuseColor.rgb=slab*(.928+.22*polish+grain-.46*seam)
      *(1.-.59*under)*(1.-.45*bank)*(1.-.47*root)*(1.-.33*strip*step(.0,m.z));
    gateLamp=.068*(1.-smoothstep(.21,1.581,length(vec2(x-1.23,m.z-.48))));
  }else if(vMoonPart<3.5){
    // Limewash with a cooler damp edge under the coping. The faint
    // dapple here and on the stones is fixed to the planted wall.
    float damp=1.-smoothstep(.31,1.046+.31*body,m.y+.148*speck);
    float cap=smoothstep(2.18+.14*worn,2.484,m.y);
    float ring=abs(length(vec2(m.x,m.y-${archCentre}))-1.985);
    float shade=(1.-smoothstep(.013,.113,ring))*.43;
    float twigs=smoothstep(.51,.82,gateGrain(q*vec2(3.82,5.86)+body*.94)+.15*(worn-.5));
    float post=1.-smoothstep(.088,.36,abs(x-2.39));
    diffuseColor.rgb=mix(vec3(.425,.385,.305),vec3(.576,.529,.444),body)
      *(1.+.65*grain-.32*damp-.32*cap-.18*post-.21*twigs)*(1.-shade);
    gateLamp=.19*exp(-1.5*length(vec2(x-1.42,m.y-1.98)));
  }else if(vMoonPart<4.5){
    vec2 polar=vec2(m.x,m.y-${archCentre});
    float r=length(polar);
    float ring=atan(polar.y,polar.x)*4.456338+.5;
    float w=clamp(length(pixel)*2.68,.003,.09);
    float groove=1.-smoothstep(.001,.004+.72*w,abs(fract(ring)-.5));
    float tile=gateHash(vec2(floor(ring),4.));
    float damp=1.-smoothstep(.064,.486,m.y+.068*worn);
    float returnShade=1.-smoothstep(.06,.339,abs(m.z+.026));
    float line=1.-smoothstep(.002,.008,abs(r-1.738));
    vec3 dressed=mix(vec3(.236,.242,.225),vec3(.352,.316,.26),.51*tile+.49*body);
    diffuseColor.rgb=dressed*(1.023+grain-.43*groove-.28*line-.39*damp-.35*returnShade);
    edge=groove;
    gateLamp=.37*exp(-2.38*length(vec2(x-1.41,m.y-2.01)));
  }else if(vMoonPart<5.5){
    vec2 piece=q/vec2(.601,.257);
    piece.x+=.5*mod(floor(piece.y),2.);
    float footing=1.-smoothstep(.0,.18,m.y);
    float joint=gateJoint(piece,pixel/.36);
    diffuseColor.rgb*=.927+grain+.155*gateHash(floor(piece))-.29*joint-.35*footing;
  }else if(vMoonPart<6.5){
    diffuseColor.rgb*=.61+.3*body+grain;
  }else if(vMoonPart>7.5){
    float post=gateGrain(vec2(m.x+m.z*.69,m.y)*vec2(92.,5.)+body*.85);
    diffuseColor.rgb*=.925+.23*(post-.5)+.074*(worn-.5);
    gateLamp=.086*exp(-1.32*abs(m.y-1.972));
  }
}else{
  float wash=gateGrain(m.xy*vec2(2.64,.86));
  float vein=gateGrain(m.xy*vec2(66.,4.)+1.11*wash);
  float corner=1.-smoothstep(.016,.093,abs(m.y-1.196));
  float damp=1.-smoothstep(.0,.42,m.y+.071*wash);
  diffuseColor.rgb*=.953+.111*(wash-.5)+.196*(vein-.5)*dust-.37*damp-.15*corner;
  gateLamp=.133*exp(-2.66*length(vec2(x-1.34,m.y-2.02)));
}
`).replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+edge*.117,.57,.99);')
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=gateLamp*vec3(1.,.446,.148);
`);
};

export const silkFinish:Paint=shader=>{
  const local='varying vec3 vSilkPoint;\n';
  shader.vertexShader=local+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSilkPoint=position;');
  shader.fragmentShader=local+shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 silk=vSilkPoint;
vec2 roundLamp=abs(silk.xz)-(silk.z<0.?vec2(1.37,.552):vec2(1.35,.57));
float y=silk.y-(silk.z<0.?2.026:2.019);
float wick=1.-smoothstep(.0,.19,abs(y-.012));
float spoke=pow(.5+.5*cos(12.*atan(roundLamp.x,roundLamp.y)),9.);
float thread=.027*sin(y*493.)*(1.-smoothstep(.002,.007,fwidth(y)));
diffuseColor.rgb=mix(vec3(.74,.172,.024),vec3(1.,.697,.286),wick*.79+.148)
  *(.984-.18*spoke+thread);
`);
};
