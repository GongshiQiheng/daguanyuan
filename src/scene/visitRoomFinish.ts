import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';
import {surface,teaBoard} from './visitRoomBatch';

const light=`
float visitSun(vec3 p) {
  // Trace towards the six by three lights in the west paper window.
  // Widen their penumbra as the projected light travels into the room.
  float travel=p.x+2.071;
  vec2 ray=p.zy+travel*vec2(.772,.35);
  vec2 pane=(ray-vec2(-.51,1.01))/vec2(1.88,1.18);
  float blur=.016+.013*max(travel,0.);
  vec2 edge=smoothstep(vec2(.0),vec2(blur),min(pane,1.-pane));
  vec2 mullion=abs(fract(pane*vec2(6.,3.)+.5)-.5);
  vec2 mask=smoothstep(vec2(.018),vec2(.061+blur*1.66),mullion);
  return edge.x*edge.y*(.34+.66*mask.x*mask.y);
}
float visitShadow(vec2 p,vec2 span,float fall){
  return 1.-smoothstep(0.,fall,length(max(abs(p)-span,vec2(0.))));
}
`;

const finish=`
vec3 visitBounce;
{
vec3 pos=visitPoint.xyz;
float kind=floor(visitPoint.w+.5);
vec3 facet=abs(cross(dFdx(pos),dFdy(pos)));
vec3 delta=max(fwidth(pos),vec3(.00002));
bool level=facet.y>max(facet.x,facet.z);
vec2 q=level?pos.xz:vec2(facet.x>facet.z?pos.z:pos.x,pos.y);
float fine=1.-smoothstep(.004,.017,length(delta));
float thread=1.-smoothstep(.001,.008,length(fwidth(visitYarn)));
float mottled=gateGrain(q*2.83);
float wash=gateGrain(q*13.46+.79*mottled);
float wear=gateGrain(q*108.6+wash);
float dim=.915+.163*(mottled-.5)+.147*(wash-.5)+fine*.154*(wear-.5);
float paperGlow=.0;
float doorLight=visitSun(pos);
if(kind==${surface.clay}.){
  float under=1.-smoothstep(.26,.97,pos.y+.17*wash);
  float dry=smoothstep(.349,.417,gateGrain(q*6.35+.63*wash)+.51*(mottled-.5));
  float flake=gateGrain(q*28.14+.57*wash);
  float scar=smoothstep(.641,.786,flake+.23*(wear-.5))*(1.-dry);
  float soot=visitShadow(vec2(pos.x-.443,pos.y-.648),vec2(.264,.279),.586);
  float drip=gateGrain(q*vec2(31.,3.68)+.13*wash);
  dim*=1.-.19*under-.147*scar-.11*(1.-dry)-.37*soot*step(pos.z,-1.87)
           +.083*(drip-.5);
  if(pos.z< -2.0){
    vec2 frame=abs(pos.xy-vec2(-1.308,1.562));
    float sill=visitShadow(frame,vec2(.559,.528),.117);
    dim*=1.-.45*sill-.31*smoothstep(2.09,2.42,pos.y);
  }
}else if(kind==${surface.floor}.){
  float shade=visitShadow(q-vec2(-.773,-.851),vec2(.832,.929),.418);
  shade=max(shade,visitShadow(q-vec2(.419,-1.596),vec2(.364,.425),.279));
  shade=max(shade,visitShadow(q-vec2(${teaBoard.x},.229),vec2(.338,.302),.287));
  dim*=.91-.52*shade+.137*(wash-.5);
}else if(kind==${surface.brick}.){
  vec2 tile=q/vec2(.246,.082);
  tile.x+=.5*mod(floor(tile.y),2.);
  float seam=gateJoint(tile,vec2(length(delta))/.123);
  dim*=.84+.226*gateHash(floor(tile))-.4*seam;
}else if(kind>=${surface.wood}.&&kind<=${surface.table}.){
  vec2 grain=kind==${surface.post}.?q.yx:q;
  float curve=gateGrain(grain*vec2(2.94,17.7));
  float ring=gateGrain(grain*vec2(6.19,144.6)+curve*2.);
  dim*=1.+.312*(curve-.5)+.394*(ring-.5)*fine+.07*sin(26.*curve);
  if(kind==${surface.table}.&&level){
    // A wet ring and a small plaited rush trivet let the kettle sit
    // flush in the worn boards at exactly the same height as the bowl.
    float wet=abs(length((pos.xz-vec2(.168,.448))*vec2(.89,1.03))-.052);
    dim*=1.-.37*(1.-smoothstep(.0,.004,wet+.0014*ring));
    float line=1.-smoothstep(.0005,.0026,abs(pos.z-.531));
    float dowel=length(abs(pos.xz-vec2(${teaBoard.x},${teaBoard.z}))-vec2(${teaBoard.width*.5-.039},.109));
    dim*=1.-.42*line-.67*(1.-smoothstep(.0034,.006,dowel));
    vec2 pad=pos.xz-vec2(${teaBoard.matX},${teaBoard.matZ});
    float r=length(pad);
    if(r<.091){
      float braid=sin(1046.*r+.934*sin(36.*atan(pad.y,pad.x+.00001)));
      diffuseColor.rgb=vec3(.338,.218,.101)*(.91+.196*braid*fine-.32*smoothstep(.081,.089,r));
    }
  }
}else if(kind==${surface.paper}.){
  float shadow=gateGrain(q*vec2(6.17,4.24)+mottled);
  dim=.386+.063*shadow;
  paperGlow=.321+.168*shadow+.079*wash;
}else if(kind==${surface.blind}.){
  float lath=visitYarn.y*88.;
  float rib=abs(fract(lath)-.5);
  float straw=gateHash(vec2(floor(lath),2.));
  float split=gateGrain(visitYarn*vec2(4.63,111.));
  dim*=.95+.32*(split-.5)+fine*(.26*(straw-.5)-.33*smoothstep(.31,.5,rib));
}else if(kind==${surface.reed}.){
  vec2 cane=(q.xy+vec2(q.y,-q.x))*65.;
  vec2 along=abs(fract(cane)-.5);
  float crossOver=mod(floor(cane.x)+floor(cane.y),2.);
  float rib=mix(along.x,along.y,crossOver);
  dim*=.96+fine*(.15*crossOver-.39*smoothstep(.289,.5,rib));
  float pillow=visitShadow(q-vec2(-.819,-.137),vec2(.204,.157),.089);
  float ticking=visitShadow(q-vec2(-.774,-.952),vec2(.612,.655),.091);
  dim*=1.-.55*max(pillow,ticking)-.25*visitShadow(q-vec2(-.365,.001),vec2(.178,.084),.071);
}else if(kind==${surface.quilt}.||kind==${surface.linen}.){
  vec2 yarn=visitYarn;
  vec2 fiber=sin(yarn*vec2(913.,838.));
  dim*=1.+.13*thread*fiber.x*fiber.y;
  if(kind==${surface.quilt}.){
    float rim=min(min(yarn.y,1.-yarn.y),min(yarn.x,1.-yarn.x));
    vec2 repeatCell=yarn*vec2(9.,10.);
    repeatCell.x+=.5*mod(floor(repeatCell.y),2.);
    vec2 bloom=fract(repeatCell)-.5;
    float petal=abs(length(bloom)-.187-.048*cos(5.*atan(bloom.y,bloom.x+.00001)));
    float stitch=1.-smoothstep(.015,.047,petal);
    diffuseColor.rgb+=vec3(.072,.042,.016)*stitch;
    if(rim<.079)diffuseColor.rgb=mix(vec3(.283,.208,.142),vec3(.398,.359,.266),smoothstep(.012,.063,rim));
    if(rim<.019)dim*=.638;
  }
}
if(pos.z< -1.211&&pos.y>.68&&pos.y<.774){
  float ash=1.-smoothstep(.166,.268,length(pos.xz-vec2(.415,-1.581))+.074*(wash-.5));
  doorLight*=1.-.946*ash;
  dim*=1.-.617*ash;
}
float envelope=smoothstep(.0,.627,min(pos.y,2.72-pos.y)+.18);
float edgeShade=smoothstep(.05,.734,2.15-abs(pos.x));
float pool=1.-smoothstep(.37,1.817,length((pos.xz-vec2(-.271,-.126))*vec2(.831,.521)));
diffuseColor.rgb*=dim*(.74+.26*envelope)*(.796+.204*edgeShade);
diffuseColor.rgb*=mix(vec3(.584,.621,.658),vec3(.93,.934,.936),pool);
diffuseColor.rgb*=1.+vec3(.973,.703,.31)*doorLight;
visitBounce=paperGlow*vec3(1.,.785,.524)+doorLight*vec3(.092,.059,.021);
}
`;

export const visitRoomFinish:MeshStandardMaterial['onBeforeCompile']=shader=>{
  const varyings='varying vec4 visitPoint;\nvarying vec2 visitYarn;\n';
  shader.vertexShader='attribute float visitKind;\n'+varyings+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvisitPoint=vec4(position,visitKind);visitYarn=uv;');
  shader.fragmentShader=varyings+stoneTools+light+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+finish)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=visitBounce;
    `);
};
