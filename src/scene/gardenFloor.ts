import {MeshStandardMaterial} from 'three';
import {applySeasonSurface} from './seasonMaterials';

const vertex=`
varying vec3 vBorder;
`;
const noise=vertex+`
float stoneSeed(vec2 p) {
  vec3 n=fract(vec3(p.xyx)*vec3(.107,.115,.097));
  n+=dot(n,n.zxy+34.532);
  return fract((n.x+n.y)*n.z);
}
float grainAt(vec2 p) {
  vec2 i=floor(p),q=fract(p);
  q=q*q*(3.-2.*q);
  return mix(mix(stoneSeed(i),stoneSeed(i+vec2(1,0)),q.x),
    mix(stoneSeed(i+vec2(0,1)),stoneSeed(i+1.),q.x),q.y);
}
`;
function glaze(m:MeshStandardMaterial,code:string,key:string){
  m.onBeforeCompile=shader=>{
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBorder=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=noise+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n'+code);
  };
  m.customProgramCacheKey=()=>key;
  applySeasonSurface(m);
}

// Interleave light flecks and darker seams across the low-poly forms.
// Limit the grain to the near view so distant stones cannot shimmer.
export function weatherStones(m:MeshStandardMaterial){
  glaze(m,`
  float nearFactor=1.-smoothstep(13.,31.,length(vViewPosition));
  if(nearFactor>.0){
    vec2 p=vBorder.xz+vBorder.y*vec2(.33,2.48);
    float vein=grainAt(p*5.93),grain=grainAt(p*59.7);
    float seam=grainAt(p*vec2(7.,16.)+.7*vein+.173*grain);
    float line=smoothstep(.491,.52,seam)-smoothstep(.52,.57,seam);
    float k=.437+.54*vein+.32*grain+.24*seam-.132*line;
    diffuseColor.rgb*=mix(vec3(1.),vec3(k,k*.984,k*.93),nearFactor);
  }`,'border-stone-1');
}

const bamboo=`
  float centre=1.82+.21*sin(p.y*1.14)+.069*p.y;
  float along=abs(p.x-centre);
  float path=1.-smoothstep(.295,.457,along+.115*(lump-.5));
  float shape=1.-smoothstep(.235,.845,length((p-vec2(2.8,5.1))*vec2(.29,.208)));
  float bed=smoothstep(2.68,3.92,abs(p.x)+lump*.438);
  float lane=smoothstep(.28,2.,p.y)*(1.-smoothstep(8.4,9.96,p.y));
  float age=.5+.61*(mottle-.5)+.77*(lump-.5)+.4*(fibre-.5);
  float slip=1.-smoothstep(.68,.96,length((p-vec2(3.06,5.57))*vec2(.915,1.42)));
  float growth=clamp(.21+.68*shape+.72*bed+.41*slip+age-.56*path,0.,1.);
  float edge=smoothstep(.33,.68,growth);
  float amount=mix(.19,.92,edge);
  float crumbs=mix(.073,.248,grit);
  vec3 moss=mix(vec3(.034,.059,.021),vec3(.156,.21,.048),clamp(.58*age+.5*fibre,0.,1.));
  vec3 stones=vec3(1.19,1.066,.86)*crumbs;
  vec3 tone=mix(stones,moss,smoothstep(.64,1.11,growth+.69*age)*(.98-.96*path));
  tone*=1.-.43*bed;
  diffuseColor.a=lane*max(path*.87,amount)*smoothstep(.61,1.38,abs(p.x))*(1.-smoothstep(6.,6.83,abs(p.x)));
  diffuseColor.rgb=tone;
  courtyardGloss=mix(.931,.413,slip*(.55+.41*fibre));
`;
const shoreline=`
  float nearShore=p.y-.065*p.x;
  float wet=smoothstep(5.01,6.37,nearShore+.225*lump);
  float grass=smoothstep(.53,.79,.37*lump+.38*mottle+.25*fibre+wet*.41);
  vec3 turf=vec3(.089,.112,.055)*(.41+.67*mottle+.34*grit+.54*fibre);
  vec3 sand=vec3(.233,.199,.124)*(.38+.41*grit+.32*fibre+.24*lump);
  diffuseColor.rgb=mix(sand,turf,grass)*(.946-.53*wet);
  diffuseColor.a=smoothstep(4.24,4.96,p.y)*(1.-smoothstep(8.,9.,abs(p.x)))*
    (1.-smoothstep(6.62,7.12,nearShore));
`;

export function gardenFloor(id:string){
  const m=new MeshStandardMaterial({name:'earth',transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const site=id==='xiaoxiangguan';
  const origin=site?'-101.,62.':'54.,-105.';
  const layer=`
  float courtyardGloss=.971;
  vec2 p=vBorder.xz-vec2(${origin});
  float mottle=grainAt(p*2.37);
  float lump=grainAt(p*7.12+.52*mottle);
  vec2 grainSize=fwidth(p);
  float pixel=max(grainSize.x,grainSize.y);
  float fibre=mix(.5,grainAt(p*38.+lump*.74),1.-smoothstep(.011,.033,pixel));
  float grit=mix(.5,grainAt(p*86.1+fibre*.42),1.-smoothstep(.003,.013,pixel));
  ${site?bamboo:shoreline}
  `;
  // Set roughness before calculating lighting. Keep the near layer below
  // the contact shadows; the authored model remains the collision floor.
  glaze(m,layer,'garden-footing-'+id);
  const before=m.onBeforeCompile;
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=courtyardGloss;');
  };
  return m;
}
