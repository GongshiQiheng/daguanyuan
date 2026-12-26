import {Mesh,MeshStandardMaterial,Uint8BufferAttribute,Vector4,type Object3D} from 'three';

// Rest-space measurements in the cranium frame, in mm. The centre of
// the mouth comes from the jaw target, not the painted lip landmark.
// The lower-resolution heads have slightly different landmarks.
interface Portrait {
  lips:[halfWidth:number,centre:number,rise:number,rouge:number];
  compactShift:number;
  lowerLid:number;
  lift:number;
}
const portraits=new Map<string,Portrait>([
  ['daiyu',     {lips:[14.18, .13,-.67,   0],compactShift: .29,lowerLid:4.72,lift:1.52}],
  ['wangxifeng',{lips:[17.55,-.73,1.56,   1],compactShift: .42,lowerLid:4.48,lift:1.27}],
  ['baochai',   {lips:[16.25, .91,2.06, .26],compactShift:-.06,lowerLid:4.44,lift:1.23}],
  ['baoyu',     {lips:[15.74, .64,2.12,-.61],compactShift:-.04,lowerLid:6.23,lift:1.43}],
]);

const profile=`
uniform vec4 lipProfile;
float lipSeam(float x){
  float change=smoothstep(.12,.82,x/lipProfile.x);
  return lipProfile.y+lipProfile.z*change+.31*exp(-.074*(x-5.7)*(x-5.7));
}
`;

const form=`
{
  vec3 p=position*1000.;
  float x=abs(p.x);
  float u=x/lipProfile.x;
  float lipY=p.y-features.x-lipSeam(x);
  if(u<1.18&&abs(lipY)<12.&&p.z>76.){
    float area=(1.-smoothstep(.67,1.18,u))*smoothstep(76.,91.,p.z);
    float bow=exp(-.135*(x-4.8)*(x-4.8))-.52*exp(-.23*x*x);
    float upper=exp(-.112*(lipY-2.8)*(lipY-2.8));
    float lower=exp(-.083*(lipY+3.7)*(lipY+3.7));
    float cupid=.53+.36*min(lipProfile.w,0.);
    transformed.y+=.001*area*(upper*(.25+cupid*bow)-.38*lower);
    transformed.z+=.001*area*(.36*upper+.65*lower-.21*exp(-lipY*lipY));
  }
  // The original profile runs almost horizontally from the tip of
  // the chin to the throat. Round the turn above the fixed collar.
  if(p.y< -35.&&p.y> -96.&&p.z>15.&&x<42.){
    vec3 q=(p-vec3(0.,-61.,51.))/vec3(28.,14.,19.);
    float jaw=exp(-dot(q,q));
    transformed.y-=.0035*jaw;
    transformed.z-=.0031*jaw;
  }
}
`;

const pigment=`
{
  float definition=closeUp*(1.-smoothstep(1.85,4.15,pixel));
  vec2 eye=vec2(abs(vRestFace.x),vRestFace.y)-faceLandmarks.xy;
  if(definition>0.&&abs(eye.x)<29.&&abs(eye.y)<19.){
    float lower=eye.y+lowerLid-.054*eye.x-.013*eye.x*eye.x;
    float tired=wash(vec2(eye.x/19.,(eye.y+lowerLid+1.3)/5.9));
    float hollow=wash(vec2((eye.x+1.)/19.,(eye.y-4.1)/8.));
    float awake=definition*(1.-.71*samplerFeeling.x);
    // Return reflected light to the socket. The fine waterline is
    // fixed to the lower lid and disappears under the blink.
    diffuseColor.rgb*=1.+awake*(vec3(.081,.19,.151)*tired+vec3(.049,.108,.092)*hollow);
    float lid=wash(vec2(eye.x/11.7,lower/(.48+.36*pixel)));
    float light=definition*(1.-samplerFeeling.z)*lid;
    diffuseColor.rgb+=light*vec3(.072,.049,.042);
    roughnessFactor=max(.36,roughnessFactor-.11*light);
  }
  float x=abs(vRestFace.x);
  float u=x/lipProfile.x;
  float d=vRestFace.y-features.x-lipSeam(x);
  if(definition>0.&&u<1.51&&abs(d)<13.){
    float bow=wash(vec2((x-4.8)/2.83,0.))-.45*wash(vec2(x/2.67,0.));
    float rise=sqrt(max(0.,1.-u*u));
    float plain=max(0.,-lipProfile.w);
    float distanceToEdge=max(d-(3.22+.76*bow*(1.-plain))*rise,-d-(5.35-.94*plain)*rise);
    float aa=.79+.31*pixel;
    float width=1.-smoothstep(.78,1.045,u);
    float inside=(1.-smoothstep(-aa,aa,distanceToEdge))*width;
    float closed=1.-smoothstep(.018,.21,samplerJaw);
    float seam=wash(vec2(.62*u,d/(.54+.26*pixel)))*closed;
    float halo=wash(vec2(.87*u,d/8.))*(1.-inside);
    float red=smoothstep(.35,.67,1.-diffuseColor.g/max(.01,diffuseColor.r));
    vec3 skin=max(diffuseColor.rgb,diffuseColor.r*vec3(1.04,.56,.38));
    diffuseColor.rgb=mix(diffuseColor.rgb,skin,definition*halo*red*.76);
    vec3 upper=vec3(.426,.104,.093);
    vec3 lower=vec3(.499,.135,.126);
    vec3 rose=mix(upper,lower,1.-smoothstep(-1.34,.18,d));
    rose*=1.-lipProfile.w*vec3(.064,.18,.128);
    rose+=plain*vec3(.013,.053,.016);
    rose=mix(rose,vec3(.158,.028,.026),.72*seam);
    float glaze=wash(vec2((x-3.5)/5.2,(d+3.26)/(.64+.31*pixel)));
    rose+=glaze*vec3(.104,.065,.055);
    diffuseColor.rgb=mix(diffuseColor.rgb,rose,inside*definition*(.49+.26*closed));
    roughnessFactor=max(.4,roughnessFactor-.09*definition*glaze);
  }
}
`;

function defineFeatures(material:MeshStandardMaterial,fit:Portrait,compact:boolean){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const arc=new Vector4(...fit.lips);
  if(compact)arc.y+=fit.compactShift;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    if(!shader.uniforms.samplerJaw)return;
    shader.uniforms.lipProfile={value:arc};
    shader.uniforms.lowerLid={value:fit.lowerLid};
    const morph='#include <morphtarget_vertex>',lights='#include <lights_physical_fragment>';
    shader.vertexShader=profile+shader.vertexShader.replace(morph,morph+'\n'+form);
    shader.fragmentShader=profile+'uniform float lowerLid;\n'+shader.fragmentShader.replace(lights,pigment+'\n'+lights);
  };
  material.customProgramCacheKey=()=>key+'|lip-profile-v1';
}

// Recover the upper lid from its own closure target. Matching the lashes
// to that same motion avoids touching either orbit, the gaze or the book
// lettering that shares the ink material.
function liftLid(mesh:Mesh,open:{value:number}){
  const g=mesh.geometry,index=mesh.morphTargetDictionary?.blink;
  const blink=index===undefined?null:g.morphAttributes.position?.[index];
  if(!blink||!g.morphTargetsRelative||!(mesh.material instanceof MeshStandardMaterial))return;
  const height=new Uint8Array(blink.count);
  for(let i=0;i<blink.count;i++){
    if(g.attributes.position.getY(i)<.018)continue;
    height[i]=Math.round(255*Math.min(1,Math.sqrt(Math.max(0,-113*blink.getY(i)))));
  }
  g.setAttribute('lidTravel',new Uint8BufferAttribute(height,1,true));
  const m=mesh.material,prev=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    prev.call(this,shader,renderer);
    shader.uniforms.lidOpening=open;
    const marker='#include <morphtarget_vertex>';
    shader.vertexShader='#ifdef USE_MORPHTARGETS\nattribute float lidTravel;\nuniform float lidOpening;\n#endif\n'+
      shader.vertexShader.replace(marker,marker+'\n#ifdef USE_MORPHTARGETS\ntransformed.y+=lidTravel*lidOpening;\n#endif');
  };
  m.customProgramCacheKey=()=>key+'|lid-travel-v1';
}

export function finishExpression(model:Object3D,id:string,outfit:string){
  const fit=portraits.get(id);
  if(id!==outfit||!fit)return;
  const face=model.getObjectByName(id+'_face'),lashes=model.getObjectByName(id+'_lashes');
  if(!(face instanceof Mesh)||!(lashes instanceof Mesh)||!(face.material instanceof MeshStandardMaterial))return;
  defineFeatures(face.material,fit,face.geometry.attributes.position.count<10000);
  const open={value:0};
  liftLid(face,open);liftLid(lashes,open);
  const amount=(shape:string)=>face.morphTargetInfluences?.[face.morphTargetDictionary?.[shape]??-1]??0;
  return ()=>{
    const ease=1-Math.min(1,Math.max(0,amount('blink')));
    const expression=1-.53*amount('surprise')-.61*amount('sorrow')-.42*amount('smile');
    open.value=.001*fit.lift*ease*ease*Math.max(0,expression);
  };
}
