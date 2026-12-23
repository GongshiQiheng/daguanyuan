import {weatherRock} from './stonePatina';
import {applySeasonSurface} from './seasonMaterials';
import * as THREE from 'three';
import {finishLeafMaterial} from './leafMaterial';
import {curvedPetals} from './courtPetals';
export function finishMaterials(scene:THREE.Object3D,landscapeLight?:THREE.Texture,soil?:THREE.Texture,zones?:THREE.Texture){
 scene.traverse(object=>{if(!(object instanceof THREE.Mesh))return;for(const m of Array.isArray(object.material)?object.material:[object.material]){
  if(!(m instanceof THREE.MeshStandardMaterial)||m.userData.referenceFinished)continue;m.userData.referenceFinished=true;
  m.name=m.userData.sunwenRole??m.userData.sunwenSurface?.role??m.name;
  if(m.name==='earth'||m.name==='Sunwen21_Root_Surface'){
   if(m.name==='Sunwen21_Root_Surface')m.vertexColors=false;
   m.color.set('#ffffff');m.roughness=1;
   m.bumpMap=null;m.bumpScale=.018;
   m.onBeforeCompile=shader=>{
    shader.uniforms.gardenLight={value:landscapeLight};shader.uniforms.gardenSoil={value:soil};shader.uniforms.gardenZones={value:zones};
    shader.vertexShader='varying vec3 vGround;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vec4 gardenWorld=vec4(transformed,1.0);\n#ifdef USE_BATCHING\ngardenWorld=batchingMatrix*gardenWorld;\n#endif\n#ifdef USE_INSTANCING\ngardenWorld=instanceMatrix*gardenWorld;\n#endif\nvGround=(modelMatrix*gardenWorld).xyz;\n#include <project_vertex>');
    shader.fragmentShader=`varying vec3 vGround;
uniform sampler2D gardenLight;
uniform sampler2D gardenSoil;
uniform sampler2D gardenZones;
float groundHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float groundNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+vec2(1.,1.)),f.x),f.y);}
`+shader.fragmentShader;
    const shadow=landscapeLight?'float gardenShade=texture2D(gardenLight,vec2((vGround.x+360.0)/720.0,(330.0-vGround.z)/720.0)).r;':'float gardenShade=1.0;';
    const zonesCode=zones?'vec3 groundZones=texture2D(gardenZones,vec2((vGround.x+384.0)/768.0,(384.0-vGround.z)/768.0)).rgb;':'vec3 groundZones=vec3(0.0);';
    const blend=soil?`diffuseColor.rgb=texture2D(gardenSoil,vec2((vGround.x+384.0)/768.0,(384.0-vGround.z)/768.0)).rgb;
vec2 courses=vGround.xz/vec2(1.48,.88);
vec2 slabWidth=clamp(fwidth(courses),vec2(.001),vec2(.24));
courses.x+=mod(floor(courses.y),2.0)*.5;
vec2 tile=fract(courses);
vec2 edge=abs(tile-.5);
vec2 grout=smoothstep(vec2(.489)-slabWidth*.65,vec2(.499)+slabWidth*.45,edge);
float joint=max(grout.x,grout.y)*(1.-smoothstep(.075,.19,max(slabWidth.x,slabWidth.y)));
float stoneVariation=.79+.27*groundHash(floor(courses));
float gravel=.93+.13*groundNoise(vGround.xz*9.0);
float leaves=.91+.17*groundNoise(vGround.xz*6.2);
diffuseColor.rgb*=mix(gravel,leaves,groundZones.r);
float weatherClose=1.-smoothstep(14.,30.,distance(cameraPosition,vGround));
if(groundZones.g>.2&&weatherClose>.001){
 float mottled=groundNoise(vGround.xz*6.)-.5;
 float grain=groundNoise(vGround.xz*44.)-.5;
 float wear=groundNoise(vGround.xz*vec2(2.,9.)+mottled*.5+grain*.15);
 float bevel=smoothstep(.455,.49,max(edge.x,edge.y));
 stoneVariation*=1.+weatherClose*(.19*mottled+.28*grain+.14*(wear-.5)+.085*bevel);
}
diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,1.,.975)*mix(stoneVariation,.39,joint),groundZones.g);
float gardenMoss=groundNoise(vGround.xz*.57)+.48*groundNoise(vGround.xz*1.92);
vec3 turf=mix(vec3(.46,.65,.40),vec3(.99,1.12,.73),smoothstep(.12,1.28,gardenMoss));
float greenness=smoothstep(.008,.08,diffuseColor.g-diffuseColor.b);
diffuseColor.rgb*=mix(vec3(1.),turf,max(groundZones.r,greenness)*(1.-groundZones.g));
// The bamboo courtyard uses a gravel walk between planted beds. Keep the
// step edges dark and let moss creep along joints on the shaded margins.
vec2 bambooCourt=vGround.xz-vec2(-101.,62.);
if(abs(bambooCourt.x)<16.&&abs(bambooCourt.y-3.)<10.&&weatherClose>.001){
 float border=groundNoise(bambooCourt*3.3)-.5;
 float coarse=groundNoise(bambooCourt*57.);
 float dx=abs(bambooCourt.x);
 float sideBed=smoothstep(3.1,5.3,dx+border*.85)*smoothstep(-2.4,.75,bambooCourt.y);
 float foot=(1.-smoothstep(.035,.93,abs(bambooCourt.y+1.62)+.08*border))*(1.-smoothstep(6.3,7.1,dx));
 float fernRow=clamp(floor((10.-bambooCourt.y)/.93+.5),0.,11.);
 vec2 fernCentre=vec2(5.2+.55*sin(fernRow*2.1),10.-fernRow*.93);
 float root=1.-smoothstep(.06,.52,distance(vec2(dx,bambooCourt.y),fernCentre));
 float along=1.-smoothstep(.78,1.2,dx+.12*border);
 float lane=along*smoothstep(-2.7,-1.9,bambooCourt.y);
 vec3 gravelTone=vec3(.27,.245,.19)*(.63+.82*coarse);
 float shade=clamp(.34*foot+.40*root+.22*lane,0.,.68);
 float moss=clamp((.25+joint*.42+border*.51)*foot+sideBed*(.58+.48*border+joint*.28)+root*.46,0.,.92);
 vec3 shadeLeaf=vec3(.085,.13,.049)*(.48+coarse+.43*border);
 vec3 planted=mix(mix(diffuseColor.rgb,gravelTone,lane),shadeLeaf,moss)*(1.-shade);
 diffuseColor.rgb=mix(diffuseColor.rgb,planted,weatherClose*(1.-smoothstep(11.,15.,dx))*(1.-smoothstep(8.,10.,abs(bambooCourt.y-3.))));
}
// Keep bare fill between the stone terrace and the foreground reeds
// in the same damp ochre range as the gravel bordering the water.
vec2 bankEdge=vGround.xz-vec2(54.,-105.);
if(abs(bankEdge.x)<13.&&abs(bankEdge.y-6.)<5.){
 float flecks=groundNoise(bankEdge*92.);
 float h=groundNoise(bankEdge*vec2(11.,7.)+flecks*.355);
 float moss=groundNoise(bankEdge*.68+.61*h);
 vec3 ochre=mix(vec3(.138,.12,.085),vec3(.068,.103,.045),smoothstep(.48,.71,moss+.13*h));
 vec3 earth=ochre*(.29+.82*flecks+.48*h);
 float belt=smoothstep(2.2,4.51,bankEdge.y+h*.27)*(1.-smoothstep(9.,12.9,abs(bankEdge.x)));
 diffuseColor.rgb=mix(diffuseColor.rgb,earth,belt*weatherClose);
}
// Contact directly under the masonry plinths, independent of sun direction.
if(abs(vGround.x)<40.&&vGround.z> -46.&&vGround.z<30.){
 vec2 yard=abs(vGround.xz-vec2(0.,27.));
 float longWall=max(abs(yard.x-37.),max(vGround.z-27.,(vGround.x<0.?-24.:-45.)-vGround.z));
 float frontWall=max(yard.y,max(14.-yard.x,yard.x-37.));
 float footing=1.-smoothstep(.28,1.21,min(longWall,frontWall)+.13*(gardenMoss-.72));
 diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.47,.38),footing);
}
`:'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+shadow+'\n'+zonesCode+'\n'+blend+'\ndiffuseColor.rgb*=mix(vec3(.49,.54,.57),vec3(1.),pow(gardenShade,1.12));');
   };
   m.customProgramCacheKey=()=> 'garden-ground-tended-sunwen-r21-'+Boolean(landscapeLight)+Boolean(soil)+Boolean(zones);
  }
  if(m.name==='plaster'){if(!m.userData.deliveryPigment)m.color.set('#ffffff');m.roughness=.84}
  if(['wood','darkwood','floorwood','latticewood','furniture','roof','tile','tilelight','tiledark','paving','courtbase','cutstone','bankstone','gardenstone','stone','litter'].includes(m.name)){if(!m.userData.deliveryPigment)m.color.set('#ffffff');if(m.map)m.map.anisotropy=4}

  if(m.name==='plaster'&&m.map){m.bumpMap=m.map;m.bumpScale=.004}
  if(m.name==='limestone'){m.color.set('#d4d8d0');m.roughness=.85}
  if(['bankstone','limestone','gardenstone'].includes(m.name))weatherRock(m);
   if(['leaf','lightleaf','leafdark','canopy_light','canopy_shadow','Living_Foliage'].includes(m.name)){m.side=THREE.DoubleSide;m.roughness=.94}
   if(m.name.startsWith('botanical_')){m.side=THREE.DoubleSide;if(!m.userData.deliveryPigment)m.color.set('#ffffff');m.roughness=m.name==='botanical_banana'?.78:.88;if(m.map)m.map.anisotropy=4}
   if(m.name==='botanical_bamboo')finishLeafMaterial(m,.46);
   if(m.name==='botanical_banana')finishLeafMaterial(m,.22);
   if(!m.userData.deliveryPigment&&/^garden_(moss|bean|jade)$/.test(m.name)){
    m.color.multiply(new THREE.Color(.48,.56,.32));finishLeafMaterial(m,.25);
   }
   if(!m.userData.deliveryPigment&&m.userData.sunwenProfile==='bamboo'&&['leaf','leafdark'].includes(m.name)){
    const refined=curvedPetals(object.geometry,true);
    if(refined){
     // Share the refined buffer with the decoded scene and its normal LRU.
     // This pass runs once, before the mesh has a GPU allocation.
     object.geometry.copy(refined);
     m.vertexColors=true;
     finishLeafMaterial(m,.29);
    }
   }
  if(m.userData.deliveryPigment)paintDistantSurface(m);
  else paintCloseSurface(m);
  applySeasonSurface(m);
  m.needsUpdate=true;
 }});
}

// The far model has no UV maps. Project restrained details at a world scale
// instead, fading periodic work before its spacing drops below two pixels.
function paintDistantSurface(m:THREE.MeshStandardMaterial){
 const roof=/^(gold)?(roof|tile|tiledark|tilelight)$/.test(m.name);
 const kind=m.name==='goldroof'?'glazed':roof?'roof':m.name==='screen'?'screen':
  m.name==='plaster'?(m.userData.sunwenProfile==='vermillion-wall'?'vermilion':'wall'):m.name==='paving'?'paving':null;
 if(!kind)return;
 const finish=kind==='glazed'?`
vec3 roofNormal=abs(cross(dFdx(vPigment),dFdy(vPigment)));
float hipFace=step(roofNormal.z,roofNormal.x);
vec2 courses=mix(vPigment.xz,vPigment.zx,hipFace);
float lane=courses.x/.344;
float row=courses.y/.435;
float laneDetail=1.-smoothstep(.28,.57,fwidth(lane));
float rowDetail=1.-smoothstep(.22,.56,fwidth(row));
float rib=cos(6.2831853*lane);
float channel=pow(max(-rib,0.),3.);
float overlap=pow(max(cos(6.2831853*row),0.),4.);
float clay=.94+.045*sin(dot(vPigment,vec3(.41,.72,.28)))+.035*sin(2.3*courses.x+1.86*courses.y);
float glaze=clay*(1.+laneDetail*(.105*rib-.32*channel))*(1.-.20*overlap*rowDetail);
glaze*=1.-.13*hipFace;
diffuseColor.rgb*=mix(vec3(.88,.74,.64),vec3(1.),.65+.35*rib*laneDetail)*glaze;
`:kind==='vermilion'?`
float foot=smoothstep(.28,1.08,vPigment.y);
float brow=1.-smoothstep(2.06,2.65,vPigment.y);
float limeWash=sin(2.3*vPigment.x+1.4*vPigment.z)*sin(4.18*vPigment.y+vPigment.x+.62*vPigment.z);
diffuseColor.rgb*=vec3(.90,.78,.76)*(.66+.35*foot*brow+.042*limeWash);
`:kind==='roof'?`
vec3 roofNormal=abs(cross(dFdx(vPigment),dFdy(vPigment)));
vec2 courses=mix(vPigment.xz,vPigment.zx,step(roofNormal.z,roofNormal.x));
float lane=courses.x/.31;
float rib=cos(6.2831853*lane);
float row=(courses.y+vPigment.y*.32)/.43;
float foot=cos(6.2831853*row);
float glaze=1.+.17*rib*(1.-smoothstep(.24,.58,fwidth(lane)));
glaze*=1.-.10*foot*(1.-smoothstep(.24,.58,fwidth(row)));
diffuseColor.rgb*=glaze*(.95+.06*sin(dot(vPigment,vec3(.13,.57,.21))));
`:kind==='screen'?`
vec3 facade=abs(cross(dFdx(vPigment),dFdy(vPigment)));
vec2 cell=vec2(mix(vPigment.x,vPigment.z,step(facade.z,facade.x)),vPigment.y)/vec2(.42,.51);
vec2 aa=max(fwidth(cell),vec2(.002));
vec2 bars=(1.-smoothstep(vec2(.18),vec2(.53),aa))*(1.-smoothstep(vec2(.035),vec2(.035)+aa*.70,abs(fract(cell)-.5)));
diffuseColor.rgb*=mix(vec3(.93,.96,.94),vec3(.30,.35,.31),max(bars.x,bars.y));
`:kind==='paving'?`
vec2 course=vPigment.xz/vec2(1.95,1.21);
course.x+=.5*mod(floor(course.y),2.);
vec2 edge=abs(fract(course)-.5);
vec2 blur=max(fwidth(course),vec2(.001));
vec2 joint=(1.-smoothstep(vec2(.18),vec2(.50),blur))*smoothstep(vec2(.49)-.55*blur,vec2(.50),edge);
float variation=fract(sin(dot(floor(course),vec2(1.71,3.13)))*351.92);
diffuseColor.rgb*=vec3(1.12,1.,.90)*(.90+.18*variation)*(1.-.29*max(joint.x,joint.y));
vec2 shoreTile=vPigment.xz-vec2(54.,-105.);
if(abs(shoreTile.x)<12.&&abs(shoreTile.y-5.)<4.){
 float weather=smoothstep(1.68,4.16,shoreTile.y)*(1.-smoothstep(8.,12.,abs(shoreTile.x)));
 float gravel=fract(sin(dot(floor(shoreTile*108.),vec2(17.13,38.33)))*7348.);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.255,.324,.27)*(.65+.7*gravel),weather);
}
`:`
float patina=sin(dot(vPigment,vec3(1.78,.68,.89)))*sin(dot(vPigment,vec3(.52,2.43,.38)));
diffuseColor.rgb*=vec3(1.,.993,.975)*(.98+.027*patina);
`;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vPigment;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
vec4 paintPoint=vec4(transformed,1.);
#ifdef USE_BATCHING
paintPoint=batchingMatrix*paintPoint;
#endif
vPigment=(modelMatrix*paintPoint).xyz;
#include <project_vertex>`);
  shader.fragmentShader='varying vec3 vPigment;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+finish);
  if(kind==='glazed'){
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
#include <normal_fragment_begin>
vec3 across=mat3(viewMatrix)*mix(vec3(1.,0.,0.),vec3(0.,0.,1.),hipFace);
float flute=sin(6.2831853*lane)*.35*laneDetail;
normal=normalize(normal+flute*(across-normal*dot(normal,across)));
`);
  }
 };
 m.customProgramCacheKey=()=>'garden-distant-paint-'+kind;
}

// Use the existing local timber and plaster maps first. The small-scale finish
// follows the dominant face in model space, so turning the camera never moves it.
export function paintCloseSurface(m:THREE.MeshStandardMaterial){
 const kind=/^(?:wood|cedar|darkwood|latticewood|rusticwood)$/.test(m.name)?'wood':
  /^(?:plaster|paper|screen)$/.test(m.name)?'wall':
  /^(?:stone|cutstone|courtbase|paving|garden_edge)$/.test(m.name)?'stone':
  /^(?:gold)?(?:roof|tile|tilelight|tiledark)$/.test(m.name)?'roof':null;
 if(!kind)return;
 const tint=kind==='wood'?`
 float wave=craftNoise(gardenSurface*vec2(1.8,.55));
 float vein=craftNoise(gardenSurface*vec2(57.,2.2)+wave*2.);
 float fibre=craftNoise(gardenSurface*vec2(138.,6.)+wave);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.84+.18*wave+.23*(vein-.5)+.14*(fibre-.5)),craftWeight);
 `:kind==='wall'?`
 float lime=craftNoise(gardenSurface*vec2(7.,4.));
 float speckle=craftNoise(gardenSurface*105.);
 float plasterDust=craftNoise(gardenSurface*22.);
 float damp=1.-smoothstep(.35,.98+lime*.25,vCraftLocal.y);
 vec3 age=mix(vec3(1.),vec3(.73,.76,.70),damp*(.45+.55*lime));
 float fibres=.94+.11*lime+.15*(speckle-.5)+.10*(plasterDust-.5);
 diffuseColor.rgb*=mix(vec3(1.),age*fibres,craftWeight);
 `:kind==='stone'?`
 float rockgrain=craftNoise(gardenSurface*69.);
 float limestoneGrain=craftNoise(gardenSurface*6.);
 float strata=craftNoise(gardenSurface*vec2(3.,12.)+limestoneGrain);
 float weathered=.77+.24*limestoneGrain+.27*(rockgrain-.5)+.18*(strata-.5);
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.985,.955)*weathered,craftWeight);
 `:`
 float fire=craftNoise(vCraftLocal.xz*vec2(3.1,4.3)+vCraftLocal.y);
 float tileGrain=craftNoise(gardenSurface*55.);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.88+.23*fire+.10*(tileGrain-.5)),craftWeight);
 `;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vCraftLocal;\n'+shader.vertexShader.replace('#include <project_vertex>','vCraftLocal=transformed;\n#include <project_vertex>');
  shader.fragmentShader=`varying vec3 vCraftLocal;
float craftHash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float craftNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(craftHash(i),craftHash(i+vec2(1.,0.)),f.x),mix(craftHash(i+vec2(0.,1.)),craftHash(i+vec2(1.,1.)),f.x),f.y);
}
`+shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
vec3 craftFace=abs(cross(dFdx(vCraftLocal),dFdy(vCraftLocal)));
vec2 gardenSurface=craftFace.y>max(craftFace.x,craftFace.z)?vCraftLocal.xz:vec2(craftFace.x>craftFace.z?vCraftLocal.z:vCraftLocal.x,vCraftLocal.y);
float craftWeight=1.-smoothstep(15.,40.,length(vViewPosition));
if(craftWeight>.001){${tint}}
`);
 };
 m.customProgramCacheKey=()=>'garden-close-'+kind;
}
