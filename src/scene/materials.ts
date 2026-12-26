import {groundSampler} from './groundSampler';
import {unpaintedGate} from './entranceFinish';
import {weatherRock} from './stonePatina';
import {trailFloor} from './trailFloor';
import {gatePaving,gateGarden,gateStairs,stoneTools} from './gateSurfaces';
import {gardenSlabs} from './yardSurfaces';
import {completeThatch,fitRusticWindows} from './gardenThatch';
import {completeGallery} from './gardenGallery';
import {fitGardenFragments,paperLights} from './gardenFragments';
import {terraceHill} from './gardenSlope';
import {fitCourtJoinery,fitGateScreens} from './gateScreens';
import {applySeasonSurface} from './seasonMaterials';
import * as THREE from 'three';
import {finishLeafMaterial} from './leafMaterial';
import {curvedPetals} from './courtPetals';
export function finishMaterials(scene:THREE.Object3D,landscapeLight?:THREE.Texture,soil?:THREE.Texture,zones?:THREE.Texture){
 scene.traverse(object=>{if(!(object instanceof THREE.Mesh))return;for(const m of Array.isArray(object.material)?object.material:[object.material]){
  if(m.name==='thatch'&&m.userData.deliveryPigment)object.geometry=completeThatch(object);
  if(m.name==='Baked_Mobile_landscape'&&m.userData.deliveryPigment)object.geometry=completeGallery(object.geometry);
  if(object.name.includes('luxuean')||object.name==='Mobile_landscape_paving'||object.name==='Mobile_landscape_bankstone'||
    m.userData.deliveryPigment&&(m.name==='lantern'||m.name==='Mobile_VertexColor'))
   object.geometry=fitGardenFragments(object.geometry,object.name);
  if(m.name==='earth'&&object.name==='Urban_Clipped_Garden_Earth')object.geometry=terraceHill(object.geometry);
  if(!m.userData.deliveryPigment&&object.name.includes('daguanyuan_gate')&&/^(latticewood|wood)$/.test(m.name))
   fitGateScreens(object.geometry,m.name==='latticewood');
  if(!m.userData.deliveryPigment)fitCourtJoinery(object.geometry,object.name,m.name);
  if(m.name==='rusticwood'||m.name==='screen')fitRusticWindows(object);
  if(!(m instanceof THREE.MeshStandardMaterial)||m.userData.referenceFinished)continue;m.userData.referenceFinished=true;
  m.name=m.userData.sunwenRole??m.userData.sunwenSurface?.role??m.name;
  if(m.name==='earth'||m.name==='Sunwen21_Root_Surface'){
   if(m.name==='Sunwen21_Root_Surface')m.vertexColors=false;
   m.color.set('#ffffff');m.roughness=1;
   m.bumpMap=null;m.bumpScale=.018;
   m.onBeforeCompile=shader=>{
    shader.uniforms.gardenLight=groundSampler(landscapeLight);
    shader.uniforms.gardenSoil=groundSampler(soil);
    shader.uniforms.gardenZones=groundSampler(zones);
    shader.vertexShader='varying vec3 vGround;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vec4 gardenWorld=vec4(transformed,1.0);\n#ifdef USE_BATCHING\ngardenWorld=batchingMatrix*gardenWorld;\n#endif\n#ifdef USE_INSTANCING\ngardenWorld=instanceMatrix*gardenWorld;\n#endif\nvGround=(modelMatrix*gardenWorld).xyz;\n#include <project_vertex>');
    shader.fragmentShader=`${soil?'#define GARDEN_LANDSCAPE\n':''}varying vec3 vGround;
uniform sampler2D gardenLight;
uniform sampler2D gardenSoil;
uniform sampler2D gardenZones;
${soil?gatePaving:''}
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
float gravel=groundNoise(vGround.xz*9.0);
float leaves=groundNoise(vGround.xz*6.2);
float herbDetail=1.-smoothstep(.07,.22,max(slabWidth.x,slabWidth.y));
diffuseColor.rgb*=1.+herbDetail*mix(.26*(gravel-.5),.33*(leaves-.5),groundZones.r);
float weatherClose=1.-smoothstep(14.,30.,distance(cameraPosition,vGround));
if(groundZones.g>.2&&weatherClose>.001){
 float mottled=groundNoise(vGround.xz*6.)-.5;
 float grain=groundNoise(vGround.xz*44.)-.5;
 float wear=groundNoise(vGround.xz*vec2(2.,9.)+mottled*.5+grain*.15);
 float bevel=smoothstep(.455,.49,max(edge.x,edge.y));
 stoneVariation*=1.+weatherClose*(.19*mottled+.28*grain+.14*(wear-.5)+.085*bevel);
}
diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,1.,.975)*mix(stoneVariation,.39,joint),groundZones.g);
// A broad change of soil follows the contours. Small clumps become a
// much quieter secondary texture from a high camera, not a spotted lawn.
mat2 rake=mat2(.8,-.6,.6,.8);
float meadow=groundNoise(rake*vGround.xz*.057+vGround.y*.073);
float lawn=groundNoise(vGround.xz*vec2(.168,.119)+.77*meadow);
float clumps=groundNoise(rake*vGround.xz*.95+vec2(.7*meadow,.8*lawn));
float gardenMoss=clumps+.48*lawn;
float growth=smoothstep(.14,.88,.38*meadow+.46*lawn+.16*clumps);
vec3 turf=mix(vec3(.49,.66,.49),vec3(.92,.99,.64),growth);
// Cool, denser plant beds occupy the measured root zones. The broad colour
// variation stays legible beyond the distance where individual blades alias.
turf*=.93+.13*clumps;
float greenness=smoothstep(.008,.08,diffuseColor.g-diffuseColor.b);
float bed=max(groundZones.r,greenness)*(1.-max(groundZones.g,groundZones.b));
diffuseColor.rgb*=mix(vec3(1.),turf,bed);
// The blue zone includes a soft shoulder on both sides of each stone walk.
// Loose aggregate and moss meet the grass at a broken, damp edge.
float shoulder=smoothstep(.08,.79,groundZones.b+.26*(clumps-.5));
float grassEdge=smoothstep(.21,.71,.82*groundZones.r+.29*clumps+.21*lawn);
vec3 aggregate=mix(vec3(.148,.161,.132),vec3(.256,.224,.17),.64*lawn+.36*clumps);
aggregate=mix(aggregate,vec3(.083,.129,.057),grassEdge);
aggregate*=.77+.37*gravel+.18*leaves;
diffuseColor.rgb=mix(diffuseColor.rgb,aggregate,.92*shoulder);
float moonGrass=gardenLightSlope.z*bed;
diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.24,.64,.12))*vec3(.81,.89,1.),.47*moonGrass);
// Only the authored pebble paths receive a small rounded river-stone course.
// Use world units, vary each pebble and fade the relief before the Nyquist limit.
if(groundZones.b>.08&&weatherClose>.001){
 vec2 pathCell=rake*vGround.xz/vec2(.087,.062)+.43*vec2(clumps,lawn)+.18*vec2(gravel,leaves);
 float px=max(slabWidth.x*1.48/.087,slabWidth.y*.88/.062);
 float finePath=(1.-smoothstep(.105,.29,px))*weatherClose;
 pathCell.x+=.5*mod(floor(pathCell.y),2.);
 float seedStone=groundHash(floor(pathCell));
 vec2 pebble=fract(pathCell)-.5+.137*vec2(seedStone-.5,fract(17.*seedStone)-.5);
 pebble+=vec2(pebble.y,-pebble.x)*(.72*seedStone-.36);
 float pebbleEdge=dot(pebble,pebble*vec2(.85+.33*seedStone,1.03));
 float bedrock=1.-smoothstep(.12,.239+.051*seedStone,pebbleEdge);
 float glimmer=bedrock*(.79+.39*seedStone+.31*pebble.y-.29*pebble.x);
 diffuseColor.rgb*=mix(1.,.79+.34*glimmer,finePath*groundZones.b);
}
${trailFloor}
${gateGarden}
// The bamboo courtyard uses a gravel walk between planted beds. Keep the
// step edges dark and let moss creep along joints on the shaded margins.
vec2 bambooCourt=vGround.xz-vec2(-101.,62.);
if(abs(bambooCourt.x)<16.&&abs(bambooCourt.y-3.)<10.&&weatherClose>.001){
 float border=groundNoise(bambooCourt*3.3)-.5;
 float coarse=mix(.5,groundNoise(bambooCourt*57.),1.-smoothstep(.01,.028,max(slabWidth.x,slabWidth.y)));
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
// The ground mask is a plan view. Never take its rectangular paving up
// the hill between Tubi and the west side of the lower pavilion.
vec2 bankEdge=vGround.xz-vec2(54.,-105.);
if(bankEdge.x<0.&&bankEdge.x> -59.&&abs(bankEdge.y+4.)<16.){
 float hill=smoothstep(.093,.69,vGround.y)*(1.-smoothstep(6.81,8.,vGround.y));
 float outcrop=smoothstep(.45,.86,clumps*.5+lawn*.4+.10*leaves);
 vec3 granite=mix(vec3(.079,.122,.068),vec3(.223,.225,.172),outcrop);
 vec3 bankGrass=mix(granite,vec3(.127,.181,.065),meadow*.78);
 diffuseColor.rgb=mix(diffuseColor.rgb,bankGrass*(.76+.45*clumps+.13*leaves),hill);
}
if(abs(bankEdge.x)<25.&&abs(bankEdge.y-6.)<6.){
 float flecks=mix(.5,groundNoise(bankEdge*92.),1.-smoothstep(.004,.013,max(slabWidth.x,slabWidth.y)));
 float h=groundNoise(bankEdge*vec2(11.,7.)+flecks*.355);
 float moss=groundNoise(bankEdge*.68+.61*h);
 vec3 ochre=mix(vec3(.187,.171,.131),vec3(.073,.112,.058),smoothstep(.48,.71,moss+.13*h));
 vec3 earth=ochre*(.44+.66*flecks+.48*h);
 float rim=bankEdge.y-.065*bankEdge.x+.0021*bankEdge.x*bankEdge.x;
 float belt=smoothstep(2.68,5.91,rim+.33*h+.54*moss)*(1.-smoothstep(17.,24.7,abs(bankEdge.x)));
 diffuseColor.rgb=mix(diffuseColor.rgb,earth,belt);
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
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+shadow+'\n'+zonesCode+'\n'+blend+'\ndiffuseColor.rgb*=mix(vec3(.32,.41,.49),vec3(1.),pow(gardenShade,1.25));');
   };
   m.customProgramCacheKey=()=> 'garden-ground-tended-sunwen-r21-'+Boolean(landscapeLight)+Boolean(soil)+Boolean(zones);
  }
  if(m.name==='plaster'){if(!m.userData.deliveryPigment)m.color.set('#ffffff');m.roughness=.84}
  if(['wood','darkwood','floorwood','latticewood','furniture','roof','tile','tilelight','tiledark','paving','courtbase','cutstone','bankstone','gardenstone','stone','litter'].includes(m.name)){if(!m.userData.deliveryPigment)m.color.set('#ffffff');if(m.map)m.map.anisotropy=4}

  if(m.name==='plaster'&&m.map){m.bumpMap=m.map;m.bumpScale=.004}
  if(m.name==='limestone'){if(!m.userData.deliveryPigment)m.color.set('#9b9e95');m.roughness=.85}
  if(['bankstone','limestone','gardenstone'].includes(m.name))weatherRock(m,!!m.userData.deliveryPigment);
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
  if(m.name==='thatch')paintThatch(m);
  else if(m.userData.deliveryPigment)paintDistantSurface(m);
  else paintCloseSurface(m);
  if(m.userData.deliveryPigment||object.name.includes('daguanyuan_gate'))unpaintedGate(m);
  applySeasonSurface(m);
  m.needsUpdate=true;
 }});
}

// Both farmhouses use the same local coordinates in the overview and close
// model. Keep bundles and individual straw aligned when switching LOD.
function paintThatch(m:THREE.MeshStandardMaterial){
 m.roughness=.94;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vThatch;\n'+shader.vertexShader.replace('#include <project_vertex>',
    'vThatch=transformed;\n#include <project_vertex>');
  shader.fragmentShader='varying vec3 vThatch;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
float stemX=vThatch.x+.037*sin(.9*vThatch.z+vThatch.x*2.8);
float stemPixel=fwidth(stemX);
float bunch=.5+.5*cos(stemX*15.+.8*sin(stemX*4.74));
float stalk=sin(stemX*139.+.8*vThatch.z)*sin(stemX*257.);
float bound=.5+.5*cos(vThatch.y*15.8+.9*bunch);
float sheath=.84+.12*sin(stemX*3.6+vThatch.z*.56);
sheath+=.27*(bunch-.5)*(1.-smoothstep(.07,.19,stemPixel));
sheath+=.32*stalk*(1.-smoothstep(.004,.012,stemPixel));
sheath-=.14*pow(bound,6.)*(1.-smoothstep(.06,.19,fwidth(vThatch.y)));
diffuseColor.rgb*=mix(vec3(1.),sheath*vec3(1.,.95,.84),smoothstep(2.58,2.95,vThatch.y));
`);
 };
 m.customProgramCacheKey=()=>'garden-thatch';
}

// The far model has no UV maps. Project restrained details at a world scale
// instead, fading periodic work before its spacing drops below two pixels.
function paintDistantSurface(m:THREE.MeshStandardMaterial){
 const roof=/^(gold)?(roof|tile|tiledark|tilelight)$/.test(m.name);
 const kind=m.name==='goldroof'?'glazed':roof?'roof':m.name==='screen'?'screen':
  m.name==='plaster'?(m.userData.sunwenProfile==='vermillion-wall'?'vermilion':'wall'):
  /^(paving|courtbase)$/.test(m.name)?'paving':
  /^(stone|cutstone)$/.test(m.name)?'ashlar':
  m.name==='Baked_Mobile_landscape'?'gallery':
  m.name==='lantern'?'hanging':
  /^(wood|darkwood|rusticwood|latticewood)$/.test(m.name)?'timber':null;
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
float kiln=sin(dot(vPigment,vec3(.41,.72,.28)))+.46*sin(2.3*courses.x+1.86*courses.y);
float clay=.869+.109*kiln+.047*sin(5.34*lane)*laneDetail;
float glaze=clay*(1.+laneDetail*(.15*rib-.47*channel))*(1.-.36*overlap*rowDetail);
glaze*=1.-.197*hipFace;
diffuseColor.rgb*=mix(vec3(.71,.57,.516),vec3(1.,1.,1.23),.63+.36*rib*laneDetail)*glaze;
`:kind==='vermilion'?`
float foot=smoothstep(.28,1.08,vPigment.y);
float brow=1.-smoothstep(2.06,2.65,vPigment.y);
float limeWash=sin(2.3*vPigment.x+1.4*vPigment.z)*sin(4.18*vPigment.y+vPigment.x+.62*vPigment.z);
diffuseColor.rgb*=vec3(.83,.79,.77)*(.52+.46*foot*brow+.069*limeWash);
`:kind==='ashlar'?`
// Grey-white dressed stone, with sawn joints in the terrace and bridge.
// Columns keep their unbroken shafts above the plinths.
vec3 plane=abs(cross(dFdx(vPigment),dFdy(vPigment)));
float deckFace=step(max(plane.x,plane.z),plane.y);
vec2 blockFace=mix(vec2(mix(vPigment.x,vPigment.z,step(plane.z,plane.x)),vPigment.y),vPigment.xz,deckFace);
vec2 stones=blockFace/vec2(1.86,mix(.52,1.09,deckFace));
vec2 stoneWidth=clamp(fwidth(stones),vec2(.001),vec2(.6));
stones.x+=.5*mod(floor(stones.y),2.);
vec2 seam=smoothstep(vec2(.483)-.55*stoneWidth,vec2(.50),abs(fract(stones)-.5));
seam*=1.-smoothstep(vec2(.13),vec2(.34),stoneWidth);
float faceWear=sin(dot(vPigment,vec3(2.6,3.17,.63)))*sin(dot(vPigment,vec3(.42,1.13,1.82)));
float seams=max(seam.x,seam.y)*max(deckFace,1.-smoothstep(.85,1.52,vPigment.y));
float wetBase=1.-smoothstep(.12,.96+.11*faceWear,vPigment.y);
float age=.88+.055*faceWear-.39*seams;
diffuseColor.rgb*=mix(vec3(.89,.92,.95),vec3(.36,.45,.43),wetBase)*age;
`:kind==='hanging'?paperLights:kind==='gallery'?`
vec2 courtWing=abs(vPigment.xz-vec2(74.,-59.5));
vec3 galleryPixel=fwidth(vPigment);
float closeWing=1.-smoothstep(10.,28.,length(vViewPosition));
// The compact landscape batches all the walls with the gallery, losing
// their lime finish and the distinction between the plinth and the wall.
// Use the boundary and heights from spatial_world and build_modules.wall.
vec2 enclosure=abs(vec2(abs(vPigment.x)-147.,abs(vPigment.z+5.)-142.));
bool boundaryWall=min(enclosure.x,enclosure.y)<.312&&vPigment.y>.14&&vPigment.y<3.006;
if(boundaryWall){
 vec2 stucco=vec2(enclosure.x<enclosure.y?vPigment.z:vPigment.x,vPigment.y);
 float grain=gateGrain(stucco*4.37);
 float patina=gateGrain(stucco*.793+grain*.145);
 float rain=smoothstep(.478,1.965,vPigment.y);
 vec3 plaster=mix(vec3(.418,.387,.309),vec3(.739,.676,.553),rain);
 vec3 plinth=vec3(.139,.148,.132);
 diffuseColor.rgb=mix(plinth,plaster,smoothstep(.38,.411,vPigment.y))*(.83+.24*patina+.109*grain);
}
if(courtWing.x<36.8&&courtWing.y<6.4&&vPigment.y<4.17){
 float wet=1.-smoothstep(-.13,.52,vPigment.y);
 vec3 redTimber=vec3(.204,.061,.035);
 vec3 deck=vec3(.138,.075,.045);
 vec3 support=vec3(.119,.14,.128);
 float handle=smoothstep(1.2,1.66,vPigment.y);
 vec3 wing=mix(support,mix(deck,redTimber,handle),smoothstep(.84,.98,vPigment.y));
 diffuseColor.rgb=wing*(.83+.09*sin(dot(vPigment,vec3(2.7,1.87,1.53)))-.43*wet);
 if(closeWing>.001){
   float boarding=step(1.08,vPigment.y)*(1.-step(1.11,vPigment.y));
   vec2 woodFace=mix(vec2(vPigment.x+.7*vPigment.z,vPigment.y),vPigment.xz,boarding);
   float annual=gateGrain(woodFace*vec2(7.,.73));
   float fibres=gateGrain(woodFace*vec2(81.,2.5)+annual);
   float seam=gateJoint(vPigment.xz/vec2(.243,2.15)+.5,galleryPixel.xz/vec2(.243,2.15));
   float grain=.2*(annual-.5)+.31*(fibres-.5)*(1.-smoothstep(.006,.021,length(galleryPixel)));
   diffuseColor.rgb*=1.+closeWing*(grain-.45*seam*boarding);
 }
}
vec3 stairFace=cross(dFdx(vPigment),dFdy(vPigment));
bool landing=abs(vPigment.x+36.)<2.05&&abs(abs(vPigment.z-67.)-8.)<1.76;
if(landing||(vPigment.x>33.5&&vPigment.x<57.6&&abs(vPigment.z+114.5)<5.5&&vPigment.y<8.38)){
 float grain=sin(dot(vPigment,vec3(1.9,3.1,2.24)))*sin(vPigment.x*.61+.79*vPigment.y);
 float face=smoothstep(.34,.72,abs(stairFace.y)/max(length(stairFace),.000001));
 diffuseColor.rgb=mix(vec3(.123,.14,.117),vec3(.246,.269,.246),face)*(.94+.14*grain);
 if(closeWing>.001){
   vec2 slab=vPigment.xz+vPigment.y*vec2(.49,1.02);
   float pits=gateGrain(slab*6.2);
   float chips=gateGrain(slab*51.+pits);
   float marks=.31*(pits-.5)+.32*(chips-.5)*(1.-smoothstep(.009,.026,length(galleryPixel)));
   float seam=landing?gateJoint(vPigment.xz/vec2(.872,.458),galleryPixel.xz/vec2(.872,.458)):0.;
   float lip=fract(dot(vPigment.xz-vec2(35.,-111.),vec2(.878,-.479))/.696);
   if(!landing&&vPigment.x<46.)marks+=face*(.175*smoothstep(.83,.99,lip)-.25*(1.-smoothstep(.0,.18,lip)));
   diffuseColor.rgb*=1.+closeWing*(marks-.52*seam);
 }
}
`:kind==='timber'?`
float stain=sin(dot(vPigment,vec3(.64,1.82,1.07)))*sin(dot(vPigment,vec3(1.31,.31,2.36)));
float foot=smoothstep(.26,1.58,vPigment.y);
float tone=dot(diffuseColor.rgb,vec3(.31,.57,.12));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(tone),.095)*(.65+.27*foot+.074*stain);
`:kind==='roof'?`
vec3 roofNormal=abs(cross(dFdx(vPigment),dFdy(vPigment)));
float hipFace=step(roofNormal.z,roofNormal.x);
vec2 courses=mix(vPigment.xz,vPigment.zx,hipFace);
float lane=courses.x/.31;
float rib=cos(6.2831853*lane);
float row=(courses.y+vPigment.y*.32)/.43;
float foot=cos(6.2831853*row);
float laneDetail=1.-smoothstep(.24,.58,fwidth(lane));
float glaze=.94+.23*rib*laneDetail;
glaze*=1.-.14*foot*(1.-smoothstep(.24,.58,fwidth(row)));
diffuseColor.rgb*=glaze*(.93+.09*sin(dot(vPigment,vec3(.13,.57,.21))));
`:kind==='screen'?`
vec3 facade=abs(cross(dFdx(vPigment),dFdy(vPigment)));
vec2 cell=vec2(mix(vPigment.x,vPigment.z,step(facade.z,facade.x)),vPigment.y)/vec2(.42,.51);
vec2 aa=max(fwidth(cell),vec2(.002));
vec2 bars=(1.-smoothstep(vec2(.18),vec2(.53),aa))*(1.-smoothstep(vec2(.035),vec2(.035)+aa*.70,abs(fract(cell)-.5)));
diffuseColor.rgb*=mix(vec3(.93,.96,.94),vec3(.30,.35,.31),max(bars.x,bars.y));
totalEmissiveRadiance*=1.-.74*max(bars.x,bars.y);
`:kind==='paving'?gardenSlabs:`
float patina=sin(dot(vPigment,vec3(1.78,.68,.89)))*sin(dot(vPigment,vec3(.52,2.43,.38)));
float risingDamp=1.-smoothstep(.42,1.54+.22*patina,vPigment.y);
float fleck=sin(dot(vPigment,vec3(4.82,.77,3.3))+.8*patina);
diffuseColor.rgb*=mix(vec3(.90,.92,.95),vec3(.53,.56,.525),risingDamp)*(.95+.058*patina+.022*fleck);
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
  if(kind==='gallery')shader.fragmentShader=stoneTools+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
#include <normal_fragment_begin>
vec3 outerNormal=mat3(viewMatrix)*stairFace;
if(boundaryWall&&dot(outerNormal,outerNormal)>1.e-12)normal=normalize(outerNormal);`);
  if(kind==='paving'){
   shader.fragmentShader=stoneTools+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
#include <normal_fragment_maps>
normal=normalize(normal+.23*mat3(viewMatrix)*vec3(bevel.x,0.,bevel.y));`);
  }
  if(kind==='glazed'||kind==='roof'){
   if(kind==='glazed')shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
roughnessFactor=clamp(.43+.13*channel*laneDetail-.038*kiln,.34,.65);
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
#include <normal_fragment_begin>
vec3 across=mat3(viewMatrix)*mix(vec3(1.,0.,0.),vec3(0.,0.,1.),hipFace);
float flute=sin(6.2831853*lane)*${kind==='glazed'?'.46':'.29'}*laneDetail;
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
${kind==='stone'?gateStairs:''}
${kind==='roof'&&!m.name.startsWith('gold')?`
float paleClay=smoothstep(.109,.48,dot(diffuseColor.rgb,vec3(.24,.65,.11)));
diffuseColor.rgb*=mix(vec3(.89,.94,.96),vec3(.42,.537,.581),paleClay);
`:''}
if(craftWeight>.001){${tint}}
`);
 };
 m.customProgramCacheKey=()=>'garden-close-'+kind+(kind==='roof'&&m.name.startsWith('gold')?'-gold':'');
}
