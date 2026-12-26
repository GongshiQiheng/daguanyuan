import * as THREE from 'three';
import {applyShelter} from './gardenShelter.ts';

export type GardenSeason='spring'|'summer'|'autumn'|'winter';
// A single WebGL garden reuses decoded materials across views. A shared uniform
// changes the visible season even on resources arriving after the switch.
export const gardenSeason={value:0};
export const seasonIndex:Record<GardenSeason,number>={summer:0,spring:1,autumn:2,winter:3};

export function applySeasonSurface(material:THREE.MeshStandardMaterial){
 const name=material.userData.architecturalRole??material.name;
 const roof=/^(?:gold)?(?:roof|tile|tiledark|tilelight|ridge|thatch)$/.test(name);
 const ground=['earth','Sunwen21_Root_Surface','paving','courtbase','bankstone','gardenstone','garden_edge','limestone','Baked_Mobile_landscape'].includes(name);
 const plant=/^(botanical_|canopy|garden_|Sunwen21_|sunwen_|leaf|lightleaf|Living_Foliage|Mobile_VertexColor)/.test(name)
   &&!/^sunwen_(bark|twig)$/.test(name);
 if(!roof&&!ground&&!plant)return applyShelter(material);
 const kind=roof?'roof':ground?'ground':'plant';
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.uGardenSeason=gardenSeason;
  shader.fragmentShader='uniform float uGardenSeason;\n'+shader.fragmentShader;
  const winter=kind==='plant'?`
   float desat=dot(diffuseColor.rgb,vec3(.24,.65,.11));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.76,.72)*desat,.72);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.82,.87),pow(seasonUp,3.)*.75);
  `:`
   vec3 seasonWorld=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
   float weather=sin(dot(seasonWorld,vec3(1.4,.8,.54)))+sin(dot(seasonWorld,vec3(.32,.9,1.27)));
   float settled=smoothstep(.25,.74,seasonUp+.08*weather);
   ${roof?'':`
   // The two farmhouses reuse the paving mesh under their roofs.
   // Keep the dry floor right up to the sill in both levels of detail.
   vec2 hall=abs(seasonWorld.xz-(seasonWorld.z< -60.?vec2(-62.,-115.):vec2(-105.,-5.)));
   float shelter=min(1.-smoothstep(8.35,8.57,hall.x),1.-smoothstep(2.39,2.61,hall.y));
   settled*=1.-shelter*(1.-step(1.,seasonWorld.y));
   // Cover all the other porches and halls as soon as the shell has been
   // projected. Opening a cutaway for inspection should not let snow in.
   float eaveHeight=25.5*texture2D(gardenShelterMap,shelterUV(seasonWorld.xz)).r;
   settled*=1.-gardenLightSlope.w*smoothstep(.38,1.73,eaveHeight-seasonWorld.y);
   // Sweep the approach between the screen and the threshold. Preserve
   // snow in the recesses beside the travelled way.
   float route=(1.-smoothstep(2.,5.,abs(seasonWorld.x)+weather*.17))
     *(1.-smoothstep(9.,13.,abs(seasonWorld.z-124.)));
   settled*=1.-.59*route*(1.-smoothstep(.25,.74,seasonWorld.y));
   `}
   // Keep the paving visible through trampled snow. The first-view ground
   // already supplies a path mask and tree shadows, retained beneath the snow.
   vec3 snowLayer=vec3(.593,.686,.772)+weather*.036;
   #ifdef GARDEN_LANDSCAPE
     float swept=max(groundZones.g,.66*groundZones.b);
     settled*=1.-.46*swept;
     snowLayer*=mix(vec3(.43,.54,.68),vec3(1.),gardenShade);
   #endif
   float grainLight=dot(diffuseColor.rgb,vec3(.24,.65,.11));
   snowLayer*=mix(vec3(.59,.66,.736),vec3(1.),smoothstep(.04,.37,grainLight));
   diffuseColor.rgb=mix(diffuseColor.rgb,snowLayer,settled*${roof?'.81':'.77'});
   roughnessFactor=mix(roughnessFactor,.87,settled);
  `;
  const warm=kind==='roof'?'':kind==='plant'?`
  else if(uGardenSeason>1.5){
   float lightness=dot(diffuseColor.rgb,vec3(.24,.65,.11));
   diffuseColor.rgb=mix(diffuseColor.rgb,lightness*vec3(1.58,.88,.36),.61);
  }
  else if(uGardenSeason>.5)diffuseColor.rgb*=vec3(1.06,1.10,.93);
  `:`
  else if(uGardenSeason>1.5)diffuseColor.rgb*=vec3(1.12,.98,.81);
  else if(uGardenSeason>.5)diffuseColor.rgb*=vec3(1.02,1.06,1.);
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
#include <normal_fragment_begin>
if(uGardenSeason>2.5){
 float seasonUp=max(0.,inverseTransformDirection(normal,viewMatrix).y);
 ${winter}
}
${warm}`);
 };
 material.customProgramCacheKey=()=>key+'-season-'+kind;
 applyShelter(material);
}

export function canopyPalette(season:GardenSeason,species:number):[string,number]{
 if(season==='winter')return species===2?['#799288',.50]:['#dee7e7',.84];
 if(season==='spring'){
  if(species===5)return ['#fb98b1',.69];
  if(species===6)return ['#ffe1db',.55];
  return ['#a2c969',.24];
 }
 if(season==='autumn'){
  if(species===2)return ['#567665',.16];
  if(species===1)return ['#efb63e',.89];
  if(species===7||species===5)return ['#c74423',.79];
  return species===4?['#a49646',.53]:['#d89532',.62];
 }
 return ['#ffffff',0];
}

/** Recolour the actual eight species atlases while preserving their alpha,
 * tonal variation, viewing angle and separate moonlit presentation. */
export function tintCanopy(material:THREE.MeshBasicMaterial|THREE.MeshStandardMaterial,season:GardenSeason,species:number){
 if(season==='summer')return;
 const [hex,strength]=canopyPalette(season,species);
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.uniforms.seasonTone={value:new THREE.Color(hex)};
  shader.uniforms.seasonWeight={value:strength};
  shader.fragmentShader='uniform vec3 seasonTone;\nuniform float seasonWeight;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
float canopyLight=dot(diffuseColor.rgb,vec3(.24,.65,.11));
float crownWeight=seasonWeight;
#ifdef GARDEN_CROWN
// Leave the trunk and low bare boughs dark, even beneath winter snow.
crownWeight*=smoothstep(.18,.53,vCrownLight.x);
#endif
diffuseColor.rgb=mix(diffuseColor.rgb,seasonTone*min(1.15,.105+1.35*canopyLight)*diffuse,crownWeight);`);
 };
 material.customProgramCacheKey=()=>key+'-season-canopy';
 material.needsUpdate=true;
}
