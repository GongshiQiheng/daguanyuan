import {MeshStandardMaterial,Vector3,Vector4,type Material,type BufferGeometry,type Object3D,type Mesh} from 'three';

// All the heads are sculpted in the same metre-based local frame. Recover
// the seam between the painted lips before the expression targets move it.
// Only visit the original accessor once, even across several performances.
const marksByHead=new WeakMap<object,Vector3>();
export function faceMarks(geo:BufferGeometry){
  const {position:p,color:c}=geo.attributes;
  if(!p||!c||p.count!==c.count)return;
  const known=marksByHead.get(p);
  if(known!==undefined)return known;
  let min=.47,y=0,tip=0,depth=0;
  for(let i=0;i<p.count;i++){
    if(Math.abs(p.getX(i))<.006&&p.getY(i)>-.012&&p.getY(i)<.025&&p.getZ(i)>depth){tip=p.getY(i);depth=p.getZ(i)}
    if(p.getZ(i)<.07||Math.abs(p.getX(i))>.011||p.getY(i)>-.01||p.getY(i)<-.049)continue;
    const ratio=c.getY(i)/Math.max(.01,c.getX(i));
    if(ratio<min){min=ratio;y=p.getY(i)}
  }
  if(y&&depth){const v=new Vector3(y,tip,depth).multiplyScalar(1000);marksByHead.set(p,v);return v}
}

// The brow mesh also contains tiny tubes for the temple and smile lines.
// At normal portrait distances these are narrower than a pixel, so drawing
// them as solid geometry leaves a broken trail across the smiling cheek.
// Keep just the brows in this view's index. The skin shader below follows
// the same curves from build_simulation_characters.py in rest coordinates.
function prepareCreases(brows:BufferGeometry|undefined,eyeY:number){
  const p=brows?.attributes.position,index=brows?.index;
  if(!p||!index)return 0;
  let temple=false,smile=false,forehead=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)-eyeY;
    if(y<-.025)smile=true;
    else if(y<.004)temple=true;
    if(y>.025)forehead=Math.max(forehead,p.getY(i));
  }
  if(!temple)return 0;
  const keep:number[]=[];
  const isBrow=(i:number)=>{
    const y=p.getY(i)-eyeY;
    return y>.004&&y<.025;
  };
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    // Preserve an unfamiliar mesh if any triangle crosses these islands.
    if(isBrow(a)!==isBrow(b)||isBrow(a)!==isBrow(c))return 0;
    if(isBrow(a))keep.push(a,b,c);
  }
  if(!keep.length)return 0;
  brows.setIndex(keep);
  return forehead?(forehead>.081?1:.94):smile?.82:.48;
}

// The small return inside the nostril changes surface orientation several
// times over a couple of millimetres. Soften only its lighting normal. This
// leaves the sculpted outline, expression targets and lips untouched.
const noseNormal=`
  {
    vec3 p=position*1000.;
    float y=p.y-features.y;
    if(p.z>75.&&abs(p.x)<26.&&abs(y+6.65)<14.){
      vec2 d=vec2((abs(p.x)-7.8)/6.88,(y+6.65)/5.3);
      float rim=min(1.,1.42*exp2(-1.443*dot(d,d)))*smoothstep(75.,88.,p.z);
      float nearFace=1.-smoothstep(2.4,5.8,-(modelViewMatrix*vec4(position,1.)).z);
      vec3 plane=normalize(vec3(.035*p.x,max(-.47,.062*y),1.));
      objectNormal=normalize(mix(objectNormal,plane,.615*rim*nearFace));
    }
  }
`;

const surface=`
varying vec3 vRestFace;
uniform vec4 faceLandmarks;
uniform vec3 features;
float wash(vec2 d){
  return exp2(-1.443*dot(d,d));
}
// A faint, stationary mottling on the turning planes. Its finer scale
// fades before the screen can undersample it.
float skinHash(vec2 p){
  vec3 h=fract(p.xyx*.1031);
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z)-.5;
}
float skinGrain(vec2 p){
  vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
  return mix(mix(skinHash(i),skinHash(i+vec2(1.,0.)),f.x),
             mix(skinHash(i+vec2(0.,1.)),skinHash(i+1.),f.x),f.y);
}
float crease(float d,float width){
  float a=d/width,b=(d+1.42)/width;
  return .64/width*(exp2(-1.443*a*a)-.37*exp2(-1.443*b*b));
}
float softLines(vec2 cheek,float eyeY,float age,float pixel){
  float width=.64+.43*pixel;
  float x=cheek.x,y=cheek.y;
  float t=(x-43.)/12.;
  float lines=(.174+.086*age)*smoothstep(41.,46.,x)*(1.-smoothstep(51.,56.,x))*
    (crease(eyeY-2.*t,width)+crease(eyeY+3.+3.*t,width)+.71*crease(eyeY+6.+8.*t,width));
  if(age>.72){
    float u=(1.-y)/33.;
    lines+=.34*smoothstep(-.02,.20,u)*(1.-smoothstep(.74,1.03,u))*
      crease(x-14.-12.*u-8.*u*(1.-u),width);
  }
  if(age>.90){
    float u=(x-12.)/36.;
    float d=eyeY+6.+21.*u*(1.-u);
    lines+=.27*smoothstep(0.,.16,u)*(1.-smoothstep(.76,1.04,u))*
      (crease(d,width)+.69*crease(d+3.2,width));
    float s=vRestFace.x/54.+.49;
    float arc=y-70.-2.6*cos(6.*s)-.62*sin(18.*s);
    lines+=.246*smoothstep(-.08,.19,s)*(1.-smoothstep(.8,1.09,s))*
      (crease(arc,width)+.85*crease(arc-5.2,width)+step(.98,age)*.63*crease(arc-10.51,width));
  }
  return 1.-lines;
}
`;

// Use the actual top of this robe as a clipping plane for the contact
// shadow. It stays fixed while the chin nods, turns and leans. The head
// and collar can have different local scales (especially on children).
export function attachCollarPlane(head:Mesh,cloth:Mesh,plane:Vector4){
  const top=cloth.geometry.boundingBox?.max.y;
  if(top===undefined||!Number.isFinite(top))return;
  const before=head.onBeforeRender;
  head.onBeforeRender=function(...args){
    before.apply(this,args);
    const e=cloth.matrixWorld.elements;
    const inv=1/Math.max(1e-10,e[4]**2+e[5]**2+e[6]**2);
    const x=e[4]*inv,y=e[5]*inv,z=e[6]*inv;
    plane.set(x,y,z,-x*e[12]-y*e[13]-z*e[14]-top);
  };
}

const neckShade=`
  float contact=(1.-smoothstep(-.003,.018,vCollarDistance))*
    (1.-smoothstep(2.4,6.,vViewPosition.z));
  diffuseColor.rgb*=1.-vec3(.27,.38,.41)*contact;
`;

const pigment=`
  float closeUp=smoothstep(38.,81.,vRestFace.z)*(1.-smoothstep(2.4,5.8,vViewPosition.z));
  vec2 footprint=fwidth(vRestFace.xy);
  float pixel=max(footprint.x,footprint.y);
  vec3 skinBounce=vec3(0.);
  float skinSheen=1.;
  if(closeUp>0.){
    vec2 cheek=vec2(abs(vRestFace.x),vRestFace.y);
    vec2 offset=cheek-faceLandmarks.xy;
    float age=faceLandmarks.w;
    float rouge=wash((offset-vec2(11.,-22.))/vec2(23.4,13.1))*faceLandmarks.z*(1.-.21*age);
    float wing=wash((offset-vec2(17.,-18.))/vec2(20.,18.));
    float temple=wash((offset-vec2(30.,-5.))/vec2(16.,39.));
    float orbit=wash((offset-vec2(4.,3.75))/vec2(16.8,6.16));
    float lowerLid=wash((offset+vec2(-.6,7.))/vec2(17.,3.6));
    float brow=wash((offset-vec2(2.,14.))/vec2(20.,6.3));
    float edge=smoothstep(31.,69.,length((offset+vec2(30.,-7.))*vec2(1.,1.16)))*
      smoothstep(-12.,30.,offset.y);
    // The nose protrudes 12–28 mm beyond the lip seam across this cast.
    // Follow the painted lip pigment itself for a consistent inner edge.
    vec2 mouth=cheek-vec2(0.,features.x+cheek.x*cheek.x*.006);
    float lip=wash(mouth/vec2(18.,6.2));
    float inner=wash(mouth/vec2(17.,1.73))*smoothstep(.38,.71,1.-diffuseColor.g/max(.01,diffuseColor.r));
    float glaze=wash((mouth+vec2(0.,3.8))/vec2(9.7,1.38));
    float bow=wash((mouth-vec2(4.1,5.3))/vec2(4.3,1.6));
    float chin=wash((mouth+vec2(0.,10.4))/vec2(13.9,3.6));
    // The nostrils have a baked shadow. Add the oblique edge and retain
    // warm light under the alae instead of darkening the entire recess.
    vec2 ala=cheek-vec2(7.26,features.y-5.93);
    float nose=wash(ala/vec2(6.62,4.31));
    float recess=smoothstep(8.1,14.2,features.z-vRestFace.z);
    float cavity=recess*wash(vec2(ala.x/3.5,(ala.y-.11*ala.x+.062*ala.x*ala.x)/1.98));
    float bridge=wash(vec2(cheek.x/5.44,(offset.y+19.)/16.));
    float base=wash(vec2(cheek.x/13.6,(ala.y+.58)/5.28));
    float columella=wash(vec2(cheek.x/3.65,(ala.y+2.4)/3.29));
    float red=base*smoothstep(.27,.57,1.-diffuseColor.g/max(.01,diffuseColor.r));
    float rise=cheek.y-features.y;
    float ridge=wash(vec2((cheek.x-9.3+.16*rise)/4.5,(rise-9.)/14.5));
    float flare=wash(vec2((cheek.x-13.-.13*ala.y)/2.55,(ala.y+.6)/5.3));
    float tip=wash(vec2(cheek.x/5.8,rise/4.8));
    float midLip=cheek.y-.5*(features.y+features.x);
    float philtrum=wash(vec2(cheek.x/2.14,midLip/4.86));
    float crest=wash(vec2((cheek.x-3.1)/1.58,(midLip+.9)/4.64));
    float mound=wash((offset-vec2(13.,-15.))/vec2(12.7,5.26));
    float hollow=wash(vec2((offset.x-21.+.25*offset.y)/18.5,(offset.y+40.)/10.7));
    float tear=wash(vec2((cheek.x-16.)/10.,(offset.y+11.)/6.4));
    float trough=wash(vec2(offset.x/19.,(offset.y+12.6)/5.));
    float fold=wash(vec2((cheek.x-17.+.33*(cheek.y-features.x-12.))/4.7,(cheek.y-features.x-8.)/15.));
    vec3 tint=vec3(1.)+vec3(.073,-.091,-.047)*rouge+vec3(.016,-.019,-.036)*wing
      +vec3(-.082,-.173,-.126)*temple+vec3(-.148,-.306,-.228)*orbit
      +vec3(-.038,-.157,-.115)*lowerLid+vec3(.064,.073,.076)*brow
      -vec3(.034,.029,.019)*bridge-vec3(0.,.007,.012)*tip;
    tint*=1.-.33*edge;
    if(pixel<3.){
      float fleck=skinGrain(vRestFace.xy*vec2(.22,.29)+vRestFace.z*vec2(.074,-.05));
      fleck+=.61*(1.-smoothstep(.52,1.14,pixel))*skinGrain(vRestFace.xy*vec2(.78,.70)+vec2(0.,vRestFace.z*.18));
      tint*=1.+(.019+.042*age)*fleck*(1.-.72*lip)*(1.-smoothstep(1.,3.,pixel));
    }
    if(age>0.)tint*=softLines(cheek,offset.y,age,pixel);
    tint*=(1.-.052*nose)*(1.-.25*cavity+.137*columella)*(1.-.197*inner);
    tint*=1.+red*vec3(.032,.214,.168);
    tint*=1.-.101*philtrum+.054*crest-.159*ridge-.109*flare+.026*tip+.058*bow-.081*chin;
    tint*=1.+.096*mound-.127*hollow-(.039+.091*age)*fold-(.009+.108*age)*trough+.077*tear;
    tint*=vec3(1.)+vec3(.111-.082*age,-.189+.125*age,-.023)*lip;
    diffuseColor.rgb*=mix(vec3(1.),tint,closeUp);
    diffuseColor.rgb+=glaze*vec3(.071,.039,.032)*closeUp;
    roughnessFactor=max(.42,roughnessFactor-closeUp*(.058*(1.-age)-.035*bridge+.018*tip+.189*glaze+.075*mound));
    float turn=1.-saturate(dot(normal,normalize(vViewPosition)));
    skinBounce=closeUp*(turn*vec3(.43,.093,.12)+nose*(1.-.72*recess)*vec3(.33,.23,.18)
      +vec3(.023,0.,0.)*wing+vec3(.086,.023,.027)*lowerLid);
    skinSheen=mix(1.,(.91+.65*glaze)*(1.-.91*cavity)*(1.-.62*bridge)*(1.-.69*base),closeUp);
  }
`;

const bounce=`
  totalDiffuse+=skinBounce*reflectedLight.indirectDiffuse;
  totalSpecular*=skinSheen;
`;

/** Only the disposable face and brow views may be fitted here. */
export function applyComplexion(m:MeshStandardMaterial,eye:Object3D|undefined,geometry:BufferGeometry,brows?:BufferGeometry,plane?:Vector4){
  if(!eye||m.name!=='Warm skin')return;
  const features=faceMarks(geometry);
  if(!features)return;
  const id=eye.name.split('_')[0];
  const blush=({daiyu:.68,baoyu:1.16,zhenbaoyu:1.16,baochai:.87,wangxifeng:1.09} as Record<string,number>)[id]??.71;
  const age=prepareCreases(brows,eye.position.y);
  const marks=new Vector4(Math.abs(eye.position.x)*1000,eye.position.y*1000,blush,age);
  m.onBeforeCompile=shader=>{
    if(!shader.vertexShader.includes('#include <begin_vertex>')||
        (plane&&!shader.vertexShader.includes('#include <project_vertex>'))||
        !shader.vertexShader.includes('#include <beginnormal_vertex>')||
        !shader.fragmentShader.includes('#include <color_fragment>')||
        !shader.fragmentShader.includes('#include <normal_fragment_maps>')||
        !shader.fragmentShader.includes('#include <transmission_fragment>'))return;
    shader.uniforms.faceLandmarks={value:marks};
    shader.uniforms.features={value:features};
    shader.vertexShader='varying vec3 vRestFace;\nuniform vec3 features;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+noseNormal)
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvRestFace=position*1000.;');
    shader.fragmentShader=surface+shader.fragmentShader
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+pigment)
      .replace('#include <transmission_fragment>',bounce+'\n#include <transmission_fragment>');
    if(plane){
      shader.uniforms.collarPlane={value:plane};
      const varying='varying float vCollarDistance;\n';
      shader.vertexShader=varying+'uniform vec4 collarPlane;\n'+shader.vertexShader
        .replace('#include <project_vertex>',
          '#include <project_vertex>\nvCollarDistance=dot(collarPlane,modelMatrix*vec4(transformed,1.));');
      shader.fragmentShader=varying+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+neckShade);
    }
  };
  m.customProgramCacheKey=()=>plane?'painted-face-v4-collar':'painted-face-v4';
  m.needsUpdate=true;
}

// Both irises are in the same 256 px atlas, flipped in V by glTF export.
// Enhance only the brown annulus, keeping the pupil and both painted glints.
// Working on the existing map colour also follows eye rotation and blinking.
const iris=`
  #ifdef USE_MAP
  vec2 center=vMapUv.x<.5?vec2(.289,.710):vec2(.706,.298);
  vec2 lens=(vMapUv-center)/.116;
  float radius=length(lens);
  float ring=smoothstep(.18,.54,radius)*(1.-smoothstep(.72,1.01,radius))*
    (1.-smoothstep(.15,.52,diffuseColor.g))*(.23+.77*smoothstep(-.47,.53,lens.y));
  float sclera=smoothstep(.075,.33,diffuseColor.g)*(1.-smoothstep(.54,.82,diffuseColor.g));
  diffuseColor.rgb*=1.+detail*sclera*vec3(.08,.106,.112);
  diffuseColor.rgb+=detail*ring*vec3(.058,.029,.016);
  #endif
`;
const hair=`
  float strand=1.-smoothstep(.09,.23,diffuseColor.r);
  diffuseColor.rgb*=1.+detail*strand*vec3(.15,.107,.083);
  roughnessFactor=max(.36,roughnessFactor-.075*detail*strand);
`;

/** Preserve the directional combing supplied by applyCostumeSurface. */
export function applyPortraitFinish(m:Material){
  if(!(m instanceof MeshStandardMaterial))return;
  const eyes=m.name==='Wet eyes'&&!!m.map;
  if(!eyes&&m.name!=='Combed dark hair')return;
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const f=shader.fragmentShader,lighting='#include <lights_physical_fragment>';
    if(!f.includes(lighting))return;
    shader.fragmentShader=f.replace(lighting,`{
      float detail=1.-smoothstep(2.4,5.8,vViewPosition.z);
      ${eyes?iris:hair}
    }\n`+lighting);
  };
  m.customProgramCacheKey=()=>key+(eyes?'|iris-v1':'|combed-v2');
  m.needsUpdate=true;
}

// Keep the taper in the brow itself. Books, eyelashes and the mouth
// lining use the same source ink and must keep their original colour.
export function applyBrowInk(m:MeshStandardMaterial){
  const color='#include <color_vertex>';
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace(color,color+`
      #ifdef USE_COLOR
      {
        float x=abs(position.x)*1000.;
        float dry=(1.-smoothstep(.034,.16,vColor.r))*(1.34-smoothstep(12.,24.,x)+smoothstep(37.,60.,x));
        vColor.rgb+=dry*vec3(.035,.021,.018);
      }
      #endif
    `);
  };
  m.customProgramCacheKey=()=>'eyebrow-ink-v1';
  m.needsUpdate=true;
}
