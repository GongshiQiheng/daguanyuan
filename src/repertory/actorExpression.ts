import {Mesh,MeshStandardMaterial,Uint8BufferAttribute,Vector4,type Object3D} from 'three';

// Rest-space measurements in the cranium frame, in mm. The centre of
// the mouth comes from the jaw target, not the painted lip landmark.
// The lower-resolution heads have slightly different landmarks.
interface Portrait {
  lips:[halfWidth:number,centre:number,rise:number,rouge:number];
  nose:[nostrilX:number,nostrilY:number,halfWidth:number,tipY:number];
  compactShift:number;
  lowerLid:number;
  lift:number;
}
const portraits=new Map<string,Portrait>([
  ['daiyu',     {lips:[14.18, .13,-.67,   0],nose:[5.92,3.18,13.7,9.65],compactShift: .29,lowerLid:4.72,lift:1.52}],
  ['wangxifeng',{lips:[17.55,-.73,1.56,   1],nose:[6.92,2.36,15.6,8.37],compactShift: .42,lowerLid:4.48,lift:1.27}],
  ['baochai',   {lips:[16.25, .91,2.06, .26],nose:[7.83,1.82,16.4,6.9 ],compactShift:-.06,lowerLid:4.44,lift:1.23}],
  ['baoyu',     {lips:[15.74, .64,2.12,-.61],nose:[8.25,1.44,17.9,6.67],compactShift:-.04,lowerLid:6.23,lift:1.43}],
  // Measurements after fitting the web jaw. These performers have
  // one head mesh each. Keep the existing height, side-part and pupils.
  ['qingwen',   {lips:[15.08, .04,2.67, .61],nose:[7.41,1.97,15.7,10.1],compactShift:0,lowerLid:4.75,lift:1.42}],
  ['xiren',     {lips:[18.20, .52,1.84, .12],nose:[8.20,2.04,16.2,5.69],compactShift:0,lowerLid:4.12,lift:1.04}],
  ['sheyue',    {lips:[13.09, .64,2.13, .18],nose:[6.72,3.36,14.1,9.47],compactShift:0,lowerLid:4.53,lift:1.16}],
  ['zijuan',    {lips:[15.77, .79,1.61, .16],nose:[6.63,1.64,14.6,8.84],compactShift:0,lowerLid:4.65,lift:1.21}],
  ['xiaohong',  {lips:[15.63,1.31,1.58, .38],nose:[6.26,3.01,14.2,10.8],compactShift:0,lowerLid:4.71,lift:1.24}],
  ['zhuier',    {lips:[12.97,1.29,1.34,-.28],nose:[6.12,2.61,13.8,9.02],compactShift:0,lowerLid:4.44,lift:1.09}],
]);

const profile=`
uniform vec4 lipProfile;
uniform vec4 noseProfile;
float lipSeam(float x){
  float change=smoothstep(.12,.82,x/lipProfile.x);
  return lipProfile.y+lipProfile.z*change+.31*exp(-.074*(x-5.7)*(x-5.7));
}
`;

// A compact bump with its two derivatives. Bend the normal along with
// the tip and both alae so they turn into the light as the actor turns.
// The displacement, slopes and curvature all vanish at the boundary.
const relief=`
vec3 nasalRelief(vec2 d,vec2 radius,float height){
  vec2 q=d/radius;
  float a=max(0.,1.-dot(q,q));
  return height*a*a*vec3(a,-6.*q/radius);
}
`;
const contour=`
  float noseDepth=0.;
  {
    vec2 p=vec2(abs(position.x),position.y)*1000.;
    if(position.z>.076&&p.x<24.&&p.y> -6.&&p.y<21.){
      float w=noseProfile.z;
      float h=p.y-noseProfile.w;
      vec3 bulb=nasalRelief(vec2(p.x,h-.43),vec2(.69*w,9.3),.83);
      vec3 wing=nasalRelief(vec2(p.x-.778*w,h+1.62),vec2(.328*w,7.95),1.07);
      vec3 turn=nasalRelief(vec2(p.x-.533*w,h-1.1),vec2(.34*w,9.6),-.52);
      vec3 shape=bulb+wing+turn;
      noseDepth=.001*shape.x;
      objectNormal.xy-=shape.yz*vec2(sign(position.x),1.)*objectNormal.z;
      objectNormal=normalize(objectNormal);
    }
    // Two closely spaced rings turn from the chin to the underside.
    // Spread that change along the rising line of the jaw. Preserve
    // the actual profile and the neck contact below it.
    if(position.z>.014&&p.y< -19.&&p.y> -80.&&p.x<61.){
      float j=p.y-.004*p.x*p.x;
      float angle=smoothstep(-81.,-56.,j)*(1.-smoothstep(-53.,-28.,j));
      float jaw=smoothstep(-80.,-56.,p.y)*(1.-smoothstep(-48.,-23.,j))*(1.-smoothstep(-31.,-19.,p.y));
      jaw*=smoothstep(.014,.059,position.z)*(1.-smoothstep(43.,61.,p.x));
      vec3 soft=normalize(vec3(22.*position.x,-.15-1.07*angle,.85+2.3*position.z));
      objectNormal=normalize(mix(objectNormal,soft,.53*jaw));
    }
    // The bevel at the end of the seam turns through about 90 degrees
    // in two millimetres. Ease only its lighting while the lips meet.
    if(position.z>.076&&abs(p.y-features.x)<11.&&p.x<22.){
      float d=p.y-features.x-lipSeam(p.x);
      float seam=1.-smoothstep(.55,5.6,abs(d));
      float u=p.x/lipProfile.x;
      float weight=.21+.32*smoothstep(.43,.88,u);
      weight*=(1.-smoothstep(.97,1.24,u))*(1.-smoothstep(.015,.14,samplerJaw));
      vec3 lip=normalize(vec3(24.*position.x,-.036*d,1.));
      objectNormal=normalize(mix(objectNormal,lip,weight*seam));
    }
  }
`;

const form=`
{
  transformed.z+=noseDepth;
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
  float x=abs(vRestFace.x);
  // The source paint already includes a pale highlight down the middle
  // of the face and two broad applications of rouge. Rebalance these
  // in linear colour, leaving the wet rim and the tear on top.
  if(definition>0.){
    float forehead=wash(vec2(x/45.,(vRestFace.y-52.)/43.));
    float ridge=wash(vec2(x/10.5,(vRestFace.y-23.)/24.));
    float cheek=wash((eye-vec2(10.,-25.))/vec2(26.,22.));
    float bright=smoothstep(.38,.62,diffuseColor.g);
    float light=definition*bright*min(1.,.82*forehead+.9*ridge);
    diffuseColor.rgb*=1.-vec3(.119,.158,.145)*light;
    diffuseColor.rgb*=1.+vec3(-.079,.045,.089)*cheek*definition;
    roughnessFactor=min(1.,roughnessFactor+.066*light+.036*cheek*definition);
    // The lower lid bunches with the cheek in a smile. Shift a little
    // warmth towards the nose when holding back tears. Keep this in the
    // expression's moving skin, never on the iris or reflective tear.
    float flush=cheek*samplerFeeling.x+.51*ridge*samplerFeeling.x;
    vec2 roll=(eye-vec2(2.,-10.6))/vec2(15.6,3.36);
    roll.y-=.62*roll.x*roll.x;
    float smile=wash(roll)*samplerSmile;
    diffuseColor.rgb*=1.+definition*(flush*vec3(.094,-.087,-.071)+smile*vec3(.095,.132,.091));
    roughnessFactor=max(.38,roughnessFactor-.061*definition*(smile+flush));
  }
  if(definition>0.&&x<24.&&abs(vRestFace.y-5.)<13.){
    // The two corners of the nostril rise toward the wing. A front
    // view sees the recess, while the turn of the tip occludes it in
    // profile. Keep the edge broad enough for the low-detail heads.
    vec2 d=vec2(x,vRestFace.y)-noseProfile.xy;
    float radius=.161*noseProfile.z+.25;
    float arch=d.y-.25*d.x+.084*d.x*d.x;
    float hole=wash(vec2(d.x/radius,arch/(1.19+.27*pixel)));
    float inset=smoothstep(5.2,10.2,features.z-vRestFace.z);
    float wing=x-noseProfile.z;
    float h=vRestFace.y-noseProfile.w+1.3;
    float fold=wash(vec2((wing+.052*h*h)/1.62,h/5.24));
    float curve=wash(vec2((wing+3.16)/3.04,(h+.38)/3.81));
    float base=wash(vec2(x/12.,(d.y+.08)/4.36));
    vec3 reflected=base*vec3(.035,.108,.103)+curve*vec3(.096,.114,.103);
    vec3 shade=vec3(.12,.157,.145)*fold+vec3(.38,.48,.46)*hole*inset;
    diffuseColor.rgb*=1.+definition*(reflected-shade);
    roughnessFactor=min(1.,roughnessFactor+.12*hole*definition);
  }
  if(definition>0.&&abs(eye.x)<29.&&abs(eye.y)<19.){
    float lower=eye.y+lowerLid-.054*eye.x-.013*eye.x*eye.x;
    float tired=wash(vec2(eye.x/19.,(eye.y+lowerLid+1.3)/5.9));
    float hollow=wash(vec2((eye.x+1.)/19.,(eye.y-4.1)/8.));
    float awake=definition*(1.-.71*samplerFeeling.x);
    // Return reflected light to the socket. The fine waterline is
    // fixed to the lower lid and disappears under the blink.
    diffuseColor.rgb*=1.+awake*(vec3(.081,.19,.151)*tired+vec3(.049,.108,.092)*hollow);
    float lid=wash(vec2(eye.x/11.7,lower/(.48+.36*pixel)));
    float turn=wash(vec2((eye.x-.62)/14.,(lower+2.36)/(1.12+.39*pixel)));
    diffuseColor.rgb*=1.-awake*turn*vec3(.083,.098,.091);
    float light=definition*(1.-samplerFeeling.z)*lid;
    float pool=wash(vec2((eye.x+6.2)/5.3,(lower-.27)/(.57+.31*pixel)));
    float wet=(.23+samplerFeeling.x)*(1.-samplerFeeling.z)*pool*definition;
    diffuseColor.rgb+=light*vec3(.072,.049,.042)+wet*vec3(.23,.19,.155);
    roughnessFactor=max(.32,roughnessFactor-.11*light-.22*wet);
  }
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
    float seam=wash(vec2(.62*u,d/(.54+.26*pixel)))*closed*(1.-.36*smoothstep(.34,.98,u));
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
    rose+=glaze*vec3(.088,.063,.053);
    diffuseColor.rgb=mix(diffuseColor.rgb,rose,inside*definition*(.49+.32*closed));
    roughnessFactor=max(.4,roughnessFactor-.09*definition*glaze);
  }
}
`;

// Return a little warm light to the turning plane under the chin.
// Keep the shadow's position, the collar contact and the tear intact.
const reflected=`
  {
    vec2 jaw=vec2(vRestFace.x/46.,(vRestFace.y+53.-.004*pow2(vRestFace.x))/13.);
    float under=wash(jaw)*smoothstep(28.,66.,vRestFace.z);
    float weight=under*(1.-smoothstep(2.5,5.4,vViewPosition.z));
    totalDiffuse=mix(totalDiffuse,.75*totalDiffuse+diffuseColor.rgb*vec3(.122,.11,.096),weight);
    totalSpecular*=1.-.18*weight;
  }
`;

function defineFeatures(material:MeshStandardMaterial,fit:Portrait,compact:boolean,smile:{value:number}){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const arc=new Vector4(...fit.lips),nose=new Vector4(...fit.nose);
  if(compact)arc.y+=fit.compactShift;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    if(!shader.uniforms.samplerJaw)return;
    shader.uniforms.lipProfile={value:arc};
    shader.uniforms.noseProfile={value:nose};
    shader.uniforms.lowerLid={value:fit.lowerLid};
    shader.uniforms.samplerSmile=smile;
    const morph='#include <morphtarget_vertex>',lights='#include <lights_physical_fragment>';
    const normal='#include <defaultnormal_vertex>',output='#include <transmission_fragment>';
    shader.vertexShader=profile+relief+'uniform float samplerJaw;\n'+shader.vertexShader
      .replace(normal,contour+'\n'+normal).replace(morph,morph+'\n'+form);
    shader.fragmentShader=profile+'uniform float lowerLid,samplerSmile;\n'+shader.fragmentShader
      .replace(lights,pigment+'\n'+lights).replace(output,reflected+'\n'+output);
  };
  material.customProgramCacheKey=()=>key+'|portrait-profile-v3';
}

// The two eyes share one atlas and the same fitted material. Let the
// brown ring and the shaded white read under the upper lid, without
// another catchlight or adding light in a dark room.
function irisContrast(material:MeshStandardMaterial){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    const end='#include <transmission_fragment>';
    shader.fragmentShader=shader.fragmentShader.replace(end,`
      #ifdef USE_MAP
      {
        float closeIris=1.-smoothstep(.039,.086,length(fwidth(vMapUv)));
        float g=diffuseColor.g;
        float brown=smoothstep(.008,.036,g)*(1.-smoothstep(.072,.16,g));
        float shell=smoothstep(.12,.31,g)*(1.-smoothstep(.65,.84,g));
        totalDiffuse*=1.+closeIris*(brown*vec3(.21,.32,.29)+shell*vec3(.072,.12,.148));
      }
      #endif
    `+end);
  };
  material.customProgramCacheKey=()=>key+'|iris-contrast-v1';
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
  const eye=model.getObjectByName(id+'_rightEye');
  if(eye instanceof Mesh&&eye.material instanceof MeshStandardMaterial)irisContrast(eye.material);
  const open={value:0},smile={value:0};
  defineFeatures(face.material,fit,face.geometry.attributes.position.count<10000,smile);
  liftLid(face,open);liftLid(lashes,open);
  const amount=(shape:string)=>face.morphTargetInfluences?.[face.morphTargetDictionary?.[shape]??-1]??0;
  return ()=>{
    const ease=1-Math.min(1,Math.max(0,amount('blink')));
    smile.value=amount('smile');
    const expression=1-.53*amount('surprise')-.61*amount('sorrow')-.42*smile.value;
    // The upper eyelid follows the iris down to a letter, book or hem.
    // Use exactly the same travel for skin and lashes, fading to the
    // authored closure at a full blink. The actual optical axes stay put.
    const pitch=Math.max(-.124,Math.min(.287,eye?.rotation.x??0));
    open.value=.001*ease*ease*(fit.lift*Math.max(0,expression)-pitch*(pitch>0?7.9:3.1));
  };
}
