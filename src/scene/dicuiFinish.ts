import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';

// One finish for the two merged batches. Paper fibres, grain and the shadow
// of each muntin are evaluated in the closed leaf's own coordinates. The
// turning sash carries those details with it, including on the reverse.
export function dicuiFinish(material:MeshStandardMaterial,hinge:number){
  material.customProgramCacheKey=()=>'dicui-joinery-1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.uSashLift={value:hinge};
    shader.vertexShader='varying vec3 vCasement;\nuniform float uSashLift;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCasement=position+vec3(0.,uSashLift,0.);');
    shader.fragmentShader='varying vec3 vCasement;\n'+stoneTools+shader.fragmentShader
      .replace('#include <color_fragment>',`
#include <color_fragment>
vec3 panel=diffuseColor.rgb;
float paper=step(.36,panel.r)*step(.73*panel.r,panel.b);
float bronze=step(.31,panel.r)*step(panel.b,.62*panel.g);
vec3 grainWidth=fwidth(vCasement);
float fibreWeight=1.-smoothstep(.004,.018,max(grainWidth.x,grainWidth.y));
float detailWeight=1.-smoothstep(8.,22.,length(vViewPosition));
if(detailWeight>.0){
  vec2 sheet=vCasement.xy;
  if(paper>.5){
    vec2 q=vec2(abs(sheet.x)-(abs(sheet.x)>1.35?2.046:.635),sheet.y-1.529);
    float recess=min(.611-abs(q.x),.668-abs(q.y));
    float edge=1.-smoothstep(.0,.13,recess);
    float bar=min(abs(fract((q.x+.004)/.228+.5)-.5)*.228,
        min(abs(abs(q.y)-.358),abs(abs(q.y)-.408)));
    float circle=abs(length(q)-.172);
    float ribs=1.-smoothstep(.006,.037,min(circle,bar));
    float wash=gateGrain(sheet*vec2(5.1,3.9));
    float pulp=gateGrain(sheet*vec2(55.,107.));
    float fleck=gateGrain(sheet*vec2(183.,39.)+.53*wash);
    vec3 fibre=mix(vec3(.82,.886,.858),vec3(1.116,1.062,1.01),wash);
    fibre*=1.+fibreWeight*(.143*(pulp-.5)+.102*(fleck-.5));
    fibre*=1.-.27*edge-.255*ribs;
    diffuseColor.rgb*=mix(vec3(1.),fibre,detailWeight);
  }else{
    vec2 face=vec2(sheet.x+.76*vCasement.z,sheet.y);
    if(sheet.y>3.36)face=vCasement.xz+.43*sheet.y;
    float curl=gateGrain(face*vec2(7.3,1.9));
    float streak=gateGrain(face*vec2(93.,4.7)+2.8*curl);
    float worn=gateGrain(face*vec2(125.,71.)+.39*streak);
    float patina=.86+.21*curl+fibreWeight*(.28*(streak-.5)+.18*(worn-.5));
    diffuseColor.rgb*=mix(1.,patina,detailWeight);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.152,.236,.158),bronze*detailWeight*.51*smoothstep(.58,.91,curl));
  }
}
`).replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
roughnessFactor=mix(mix(.624,.413,bronze),.971,paper);
`).replace('#include <metalnessmap_fragment>',`
#include <metalnessmap_fragment>
metalnessFactor=mix(.016,.437,bronze);
`);
  };
}
