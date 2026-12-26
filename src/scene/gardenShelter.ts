import {
  DataTexture, LinearFilter, Mesh, RGBAFormat, UnsignedByteType, Vector3, Vector4,
  type MeshStandardMaterial, type Object3D,
} from 'three';
import {completeThatch} from './gardenThatch.ts';
import {processionLight,warmWalk} from './arrivalLights.ts';

// World metres, Web coordinates. The authored estate lies inside +/- 150 m.
// One unsigned byte per height leaves 10 cm steps, including the high pavilion.
// The last two channels record heights along the sun and moon rays, not colours.
export const shelterSpan=320, shelterSize=768;
export const sunOffset=[-80,62,42] as const, moonOffset=[-74,98,76] as const;
const dayX=-sunOffset[0]/sunOffset[1],dayZ=-sunOffset[2]/sunOffset[1];
const nightX=-moonOffset[0]/moonOffset[1],nightZ=-moonOffset[2]/moonOffset[1];

export function skySlope(night:boolean) {
  return new Vector4(night?nightX:dayX,night?nightZ:dayZ,Number(night),0);
}

// As with the garden season, all decoded meshes share the same uniforms.
// In particular, models arriving during an orbit need no extra texture request.
export const shelterUniforms={
  gardenShelterMap:{value:null as DataTexture|null},
  // xy displacement per metre, z selects the channel, w fades in the bake.
  gardenLightSlope:{value:skySlope(false)},
  // In a cutaway, remove the projected roof over the opened room.
  gardenOpening:{value:new Vector3(0,0,-10)},
};

const density=shelterSize/shelterSpan, origin=(shelterSize-1)*.5;

// Scan converted in garden coordinates so the result can be used on the
// individually loaded courts, the overview batches and the water reflection.
function project(pixels:Uint8Array,channel:number,a:Vector3,b:Vector3,c:Vector3,dx=0,dz=0) {
  const ax=(a.x+dx*a.y)*density+origin, az=(a.z+dz*a.y)*density+origin;
  const bx=(b.x+dx*b.y)*density+origin, bz=(b.z+dz*b.y)*density+origin;
  const cx=(c.x+dx*c.y)*density+origin, cz=(c.z+dz*c.y)*density+origin;
  const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az;
  const det=ux*vz-uz*vx;
  // Holes and archways must remain open. Skip subpixel slivers instead of
  // filling the bounding rectangle of an entire building.
  if(Math.abs(det)<.012)return;
  const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));
  const right=Math.min(shelterSize-1,Math.floor(Math.max(ax,bx,cx)));
  if(left>right)return;
  const bottom=Math.max(0,Math.ceil(Math.min(az,bz,cz)));
  const top=Math.min(shelterSize-1,Math.floor(Math.max(az,bz,cz)));
  const du=vz/det,dv=-uz/det;
  for(let z=bottom;z<=top;z++){
    let u=((left-ax)*vz-(z-az)*vx)/det,v=((z-az)*ux-(left-ax)*uz)/det;
    let pos=(z*shelterSize+left)*4+channel;
    for(let x=left;x<=right;x++,pos+=4,u+=du,v+=dv){
      if(u<-.000001||v<-.000001||u+v>1.000001)continue;
      const h=Math.round((a.y+(b.y-a.y)*u+(c.y-a.y)*v)*10);
      if(pixels[pos]<h)pixels[pos]=Math.min(255,h);
    }
  }
}

export type Footing={position:readonly number[];scale:readonly number[]};

// Only a short contact gradient at each planted root and the stone foot.
// Never cast an artificial crown in the directional channels, as the full
// trees are allowed to leave the frame during an architectural inspection.
function rootContact(pixels:Uint8Array,{position:[x,y,z],scale}:Footing){
 const cx=x*density+origin,cz=z*density+origin;
 const radius=Math.max(.59,Math.min(2.15,.94*scale[0]))*density;
 const r2=radius*radius;
 const right=Math.min(shelterSize-1,Math.floor(cx+radius));
 const top=Math.min(shelterSize-1,Math.floor(cz+radius));
 for(let j=Math.max(0,Math.ceil(cz-radius));j<=top;j++){
  for(let i=Math.max(0,Math.ceil(cx-radius));i<=right;i++){
   const d=((i-cx)**2+(j-cz)**2)/r2;
   if(d>=1)continue;
   const h=Math.round((y+1.13)*(1-d)*(1-.27*d)*10),pos=(j*shelterSize+i)*4+1;
   if(h>pixels[pos])pixels[pos]=Math.min(255,h);
  }
 }
}

// Use only permanent occluders in the already loaded, decoded shell. No cached
// silhouettes of people, movable props, camera-facing trees or temporary sets.
// Yield small batches to the host. Near detail and input take precedence.
export function* shelterBake(source:Object3D,feet:readonly Footing[]=[]):Generator<void,DataTexture>{
  const pixels=new Uint8Array(shelterSize*shelterSize*4);
  const solids:{mesh:Mesh;role:string}[]=[];
  source.updateWorldMatrix(false,true);
  source.traverse(object=>{
    if(object instanceof Mesh && !Array.isArray(object.material)
      && /^(goldroof|roof|thatch|plaster|stone|cutstone|wood|darkwood|paving|floorwood|gardenstone|clay|qing_clay)$/.test(object.material.name)){
      solids.push({mesh:object,role:object.material.name});
    }
  });
  yield;
  const a=new Vector3(),b=new Vector3(),c=new Vector3();
  let count=0;
  for(const {mesh,role} of solids){
    const roof=/^(goldroof|roof|thatch)$/.test(role);
    const deck=role==='paving'||role==='floorwood';
    const geometry=role==='thatch'?completeThatch(mesh):mesh.geometry;
    const position=geometry.getAttribute('position'),index=geometry.index;
    if(!position)continue;
    const length=index?.count??position.count;
    const point=(v:Vector3,i:number)=>v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
    for(let j=0;j+2<length;j+=3){
      if(++count%1024===0)yield;
      point(a,j);point(b,j+1);point(c,j+2);
      // Flat paving at ground level should receive shade, never cast it.
      if(Math.max(a.y,b.y,c.y)<(role==='thatch'?2.8:deck?.41:.22))continue;
      project(pixels,roof?0:1,a,b,c);
      project(pixels,2,a,b,c,dayX,dayZ);
      project(pixels,3,a,b,c,nightX,nightZ);
    }
  }
  for(let i=0;i<feet.length;i++){
    if(i%64===0)yield;
    rootContact(pixels,feet[i]);
  }
  const field=new DataTexture(pixels,shelterSize,shelterSize,RGBAFormat,UnsignedByteType);
  field.name='檐影、墙基与桥身 · 常驻园景投影';
  field.minFilter=field.magFilter=LinearFilter;
  field.generateMipmaps=false;
  field.needsUpdate=true;
  return field;
}

// Evaluate after the season and material passes. Keep the sky cool beneath
// eaves and reserve emissive changes for vertical paper at night.
export const shelterGLSL=`
uniform sampler2D gardenShelterMap;
uniform vec4 gardenLightSlope;
uniform vec3 gardenOpening;
vec2 shelterUV(vec2 point){
  return point/${shelterSpan.toFixed(1)}+.5;
}
float shelterWeight(vec3 point) {
  float opened=smoothstep(gardenOpening.z,gardenOpening.z+4.,distance(point.xz,gardenOpening.xy));
  float edge=max(abs(point.x),abs(point.z));
  return gardenLightSlope.w*opened*(1.-smoothstep(150.,159.,edge));
}
float gardenRay(vec3 point) {
  vec2 uv=shelterUV(point.xz+gardenLightSlope.xy*point.y);
  vec2 rays=texture2D(gardenShelterMap,uv).ba;
  float h=25.5*mix(rays.x,rays.y,gardenLightSlope.z);
  // A gentle penumbra grows with the vertical separation. Reject the
  // receiver itself, including the quantisation error of two different LODs.
  return smoothstep(.37,.96+.18*h,h-point.y);
}
`;

const lighting=`
if(gardenLightSlope.w>0.){
  vec3 seat=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  float weight=shelterWeight(seat);
  vec3 upNormal=inverseTransformDirection(normal,viewMatrix);
  float flatness=max(0.,upNormal.y);
  vec2 shelterHeights=25.5*texture2D(gardenShelterMap,shelterUV(seat.xz)).rg;
  float roofGap=shelterHeights.x-seat.y;
  float eave=smoothstep(.33,1.6,roofGap);
  float baseShade=smoothstep(.24,1.08,shelterHeights.y-seat.y)*flatness;
  // The band beneath each roof gets less sky than the middle of a wall.
  // The same roof projection follows porticoes and upper storeys without
  // darkening the exposed tops of the tiles or adding a texture sample.
  float soffit=smoothstep(.29,1.08,roofGap)*(1.-smoothstep(1.11,4.85,roofGap))*(1.-flatness);
  float overhang=eave*(1.-.5*smoothstep(2.,10.,roofGap))*(1.-.28*flatness);
  float skyLoss=weight*min(.754,.59*overhang+.48*baseShade+.185*soffit);
  vec3 skyFilter=vec3(1.)-skyLoss*vec3(1.,.91,.78);
  reflectedLight.indirectDiffuse*=skyFilter;
  reflectedLight.indirectSpecular*=skyFilter;

  // Inside the actual directional map its contact and moving leaf detail
  // already win. Outside that frustum or on the light first view, extend
  // only the broad structural shade. Leave the local lamplight readable.
  float outside=1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 shadowPoint=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
    vec3 edgeDistance=abs(shadowPoint-.5);
    outside=smoothstep(.477,.5,max(edgeDistance.x,max(edgeDistance.y,edgeDistance.z)));
  #endif
  float keyLoss=weight*max(.24*baseShade+.21*soffit,gardenRay(seat)*outside*mix(.61,.21,gardenLightSlope.z));
  vec3 keyFilter=vec3(1.)-keyLoss*vec3(1.,.89,.72);
  reflectedLight.directDiffuse*=keyFilter;
  reflectedLight.directSpecular*=keyFilter;
}
`;

// Warm paper around a lamp, cooler and dimmer towards the head and foot
// of the room. Use world coordinates, not one identical glow per UV island.
// Restrict to vertical paper. A page lying on a desk must not glow brighter.
const lampPaper=`
{
  vec3 wall=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  float upright=1.-smoothstep(.2,.66,abs(inverseTransformDirection(normal,viewMatrix).y));
  float bay=wall.x*.79+wall.z*.97;
  float room=.5+.5*cos(bay*.69+wall.y*.82);
  float lamp=.5+.5*cos(bay*2.04+1.24*room);
  float height=.5+.5*cos((wall.y-2.15)*1.48);
  float lightPool=lamp*height;
  float dayWindow=upright*(1.-gardenLightSlope.z);
  vec3 paperTone=mix(vec3(.42,.46,.49),vec3(.87,.82,.72),.31*height+.43*room+.26*lamp);
  reflectedLight.directDiffuse*=mix(vec3(1.),paperTone,dayWindow);
  reflectedLight.indirectDiffuse*=mix(vec3(1.),paperTone,dayWindow*.74);
  vec3 glow=mix(vec3(.35,.24,.126),vec3(2.41,1.48,.72),.13+.17*height+.4*lightPool+.3*room);
  totalEmissiveRadiance*=mix(vec3(1.),glow,upright*gardenLightSlope.z);
  totalEmissiveRadiance+=upright*gardenLightSlope.z*lightPool*vec3(.16,.069,.018);
}
`;

export function applyShelter(material:MeshStandardMaterial){
  const name=material.userData.architecturalRole??material.name;
  // Every seasonal ground shader samples the shelter field, including
  // the gallery decks and hillside steps in the shared landscape batch.
  if(material.userData.shelterFinished||!/^(earth|Sunwen21_Root_Surface|Baked_Mobile_landscape|paving|courtbase|floorwood|garden_edge|bankstone|gardenstone|stone|cutstone|limestone|wood|darkwood|rusticwood|latticewood|plaster|screen|paper|wall|dark|jade|gold|blue|thatch|clay|qing_clay|(gold)?(roof|tile|tilelight|tiledark|ridge))$/.test(name))return;
  material.userData.shelterFinished=true;
  const paper=name==='paper'||name==='screen';
  const path=/^(earth|Sunwen21_Root_Surface|paving|limestone|gardenstone)$/.test(name);
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    Object.assign(shader.uniforms,shelterUniforms);
    if(path)shader.uniforms.uProcession=processionLight;
    shader.fragmentShader=(path?'uniform float uProcession;\n':'')+shelterGLSL+shader.fragmentShader.replace('#include <aomap_fragment>',
      '#include <aomap_fragment>\n'+lighting+(paper?lampPaper:'')+(path?warmWalk:''));
  };
  material.customProgramCacheKey=()=>key+(paper?'-shelter-paper':path?'-shelter-path':'-shelter');
  material.needsUpdate=true;
}
