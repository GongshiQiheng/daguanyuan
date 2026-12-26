import {BufferAttribute,Mesh,MeshStandardMaterial,Uint8BufferAttribute,Vector3,type BufferGeometry,type Object3D} from 'three';

// Subdivide only the wound rolls. Project each new midpoint against
// its endpoints' tangent planes, preserving the original knots, pins and
// colours. Both triangles of an edge must share the same new vertex.
function roundRolls(g:BufferGeometry,rolls:Uint8Array){
  const {index,attributes:{position:p,normal:n}}=g;
  if(!index||!n||g.groups.length||g.morphAttributes.position||!rolls.some(Boolean))return;
  const midpoints=new Map<number,number>(),ends:number[]=[],triangles:number[]=[];
  function split(a:number,b:number){
    const key=Math.min(a,b)*p.count+Math.max(a,b);
    let j=midpoints.get(key);
    if(j!==undefined)return j;
    j=p.count+ends.length/2;
    ends.push(a,b);midpoints.set(key,j);
    return j;
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(rolls[a]!==rolls[b]||rolls[a]!==rolls[c])return;
    if(!rolls[a]){triangles.push(a,b,c);continue}
    const ab=split(a,b),bc=split(b,c),ca=split(c,a);
    triangles.push(a,ab,ca,ab,b,bc,bc,c,ca,ab,bc,ca);
  }
  const count=p.count+ends.length/2;
  const a=new Vector3(),b=new Vector3(),delta=new Vector3(),offset=new Vector3();
  for(const [name,source] of Object.entries(g.attributes)){
    const size=source.itemSize,values=new Float32Array(count*size);
    for(let i=0;i<p.count;i++)for(let j=0;j<size;j++)values[i*size+j]=source.getComponent(i,j);
    for(let k=0;k<ends.length;k+=2){
      const left=ends[k],right=ends[k+1],i=(p.count+k/2)*size;
      for(let j=0;j<size;j++)values[i+j]=.5*(values[left*size+j]+values[right*size+j]);
      if(name==='normal')a.fromArray(values,i).normalize().toArray(values,i);
      if(name!=='position')continue;
      delta.fromBufferAttribute(p,right).sub(a.fromBufferAttribute(p,left));
      a.fromBufferAttribute(n,left);
      b.fromBufferAttribute(n,right);
      offset.copy(b).multiplyScalar(delta.dot(b)).addScaledVector(a,-delta.dot(a)).multiplyScalar(.125);
      offset.clampLength(0,Math.min(.005,.18*delta.length()));
      offset.add(a.fromArray(values,i)).toArray(values,i);
    }
    g.setAttribute(name,new BufferAttribute(values,size));
  }
  g.setIndex(triangles);
  g.computeBoundingSphere();g.computeBoundingBox();
}

// Both meshes use the same cranium frame. Sample the actual fringe at
// roughly 5 mm intervals around the forehead. An angular sweep works for
// the centre part, the cropped fringe, and the low loops over the temples.
// The result follows the skin through every morph. Only one byte per face
// vertex is uploaded; no shadow map, screen-space kernel or new draw.
function roots(face:BufferGeometry,hair:BufferGeometry){
  const {position:p,color:c}=hair.attributes,skin=face.attributes.position;
  if(!p||!skin||!c)return;
  const radius=28;
  const heights=new Float32Array(2*radius+1).fill(160);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // Ignore hairpins, flowers, kerchiefs and the tips behind the ears.
    if(y<.008||y>.133||z<.002||c.getX(i)>.096||c.getY(i)>.096||c.getZ(i)>.115)continue;
    const j=radius+Math.round(Math.atan2(x,z)*18);
    heights[j]=Math.min(heights[j],y*1000);
  }
  // Reject isolated whiskers crossing an eyebrow. Fill the single-bin
  // gaps between rings in the coarser version of a braided lock.
  const profile=heights.slice();
  for(let i=1;i<heights.length-1;i++){
    const a=heights[i-1],b=heights[i+1];
    profile[i]=Math.min(Math.max(a,b),Math.max(Math.min(a,b),heights[i]));
  }
  const shade=new Uint8Array(skin.count);
  for(let i=0;i<skin.count;i++){
    const x=skin.getX(i),y=skin.getY(i),z=skin.getZ(i);
    if(y<.008||y>.144||z<.003||Math.abs(x)<.047&&y<.064)continue;
    const u=radius+Math.atan2(x,z)*18,bin=Math.round(u);
    let nearest=18*18;
    for(let j=Math.max(0,bin-4);j<=Math.min(2*radius,bin+4);j++){
      if(profile[j]>=159)continue;
      const dy=Math.max(0,profile[j]-1000*y);
      nearest=Math.min(nearest,dy*dy+22*(j-u)*(j-u));
    }
    const t=1-Math.sqrt(nearest)/18;
    shade[i]=Math.round(255*t*t*(3-2*t));
  }
  return new Uint8BufferAttribute(shade,1,true);
}

// Let the soft roots part at the forehead. The irregular wisps stay in
// the skin's frame even on a head turn. Filter before the coverage test.
const forehead=`
    float side=vRestFace.x<0.?-1.:1.;
    float along=vRestFace.x+side*(.46*vRestFace.y+.06*vRestFace.z);
    vec2 root=vec2(.38*along,.068*vRestFace.y);
    float density=1.-smoothstep(.38,1.01,length(fwidth(root)));
    float shadow=falloff*(.58+.31*falloff);
    // The short brushed hairs are denser at the root. Curl them into
    // the edge of the part, then break up their tips as the skin clears
    // the sweep. Their coverage is evaluated before subpixel filtering.
    float ridge=along+.43*vRestFace.z+1.93*sin(.128*vRestFace.y+.68*side);
    float footprint=fwidth(ridge);
    if(density>0.&&falloff>0.){
      float broken=skinGrain(root)+.51*skinGrain(.55*root+vec2(7.,.84));
      float hair=abs(sin(1.44*ridge+1.18*broken));
      float tips=(1.-smoothstep(.12,.55,hair))*(1.-smoothstep(.59,1.57,footprint));
      float bunch=smoothstep(.124,.681,falloff+.67*broken);
      shadow*=1.+.36*density*broken;
      shadow+=.367*tips*bunch*closeHair;
    }
`;
const contact=(fitted:boolean)=>`
  {
    float closeHair=1.-smoothstep(2.5,5.8,vViewPosition.z);
    float falloff=vRootShade*closeHair;
    ${fitted?forehead:`
    float grain=vRestFace.x*.24+vRestFace.y*.066;
    float soft=1.-smoothstep(.22,.49,fwidth(grain));
    float wisps=soft*sin(6.283*grain+.8*sin(grain*1.81));
    // Taper into warm skin. Keep the darkening under the strands, with
    // very little on the lit brow or the moving eyelids.
    float shadow=falloff*(.86+.14*wisps);
    `}
    diffuseColor.rgb*=1.-vec3(.43,.50,.53)*shadow;
    roughnessFactor=min(1.,roughnessFactor+.092*shadow);
  }
`;

// The original groom has fine fibres, but only their albedo survives in
// a broad specular highlight. Follow a coarser bundle round the temples.
// Project its tangent into view space so the narrow sheen moves as the
// head turns, while the bands themselves stay fixed to the hair.
const comb=`
  {
    vec3 rest=vCostumeRest;
    float ink=1.-smoothstep(.064,.153,max3(diffuseColor.rgb));
    float closeHair=ink*(1.-smoothstep(2.5,6.3,vViewPosition.z));
    float layer=length(vec2(rest.x*.91,max(0.,rest.y-28.)))+.19*rest.z;
    layer+=1.62*sin(.041*rest.y+.057*rest.z+.022*rest.x);
    vec2 slope=vec2(dFdx(layer),dFdy(layer));
    vec3 tangent=dFdx(vViewPosition)*slope.y-dFdy(vViewPosition)*slope.x;
    vec3 halfRay=normalize(vViewPosition);
    #if NUM_DIR_LIGHTS > 0
      halfRay=normalize(halfRay+directionalLights[0].direction);
    #endif
    float shine=saturate(1.-5.75*pow2(dot(tangent,halfRay))/max(dot(tangent,tangent),1.e-10));
    float broad=1.-smoothstep(2.6,5.9,length(slope));
    float fine=1.-smoothstep(.82,2.13,length(slope));
    float sweep=broad*sin(.506*layer+.59*sin(.26*layer));
    float fibre=fine*sin(1.39*layer+.95*sin(.71*layer));
    // Pick out a few silvered edges of the dark locks, leaving the
    // coloured ornaments untouched. The second highlight is warmer and
    // follows the light across the curved lock, behind the main sheen.
    float path=2.16*layer+.97*sin(.57*layer+.036*rest.y+.102*rest.x);
    float ridge=pow2(pow2(.5+.5*cos(path)));
    float strand=(ridge-.27)*(1.-smoothstep(.51,1.33,length(slope)));
    float stripe=.173*sweep+.152*fibre+.33*strand;
    totalDiffuse*=1.+closeHair*(stripe+.092*shine);
    totalSpecular*=max(.17,1.+closeHair*(-.57+.43*shine+stripe*.92));
    float halo=4.*shine*(1.-shine);
    totalSpecular+=closeHair*broad*(1.+stripe)*
      (shine*shine*vec3(.0048,.0042,.0042)+halo*vec3(.0028,.0016,.0011));
  }
`;

const lighting='#include <lights_physical_fragment>';
const output='#include <transmission_fragment>';

/** Installed only on the private web performance, after fitting its locks. */
export function finishGrooming(model:Object3D,id:string,rolls?:Uint8Array,fitted=false){
  const hair=model.getObjectByName(id+'_cranium_Combed_dark_hair');
  const face=model.getObjectByName(id+'_face');
  if(!(hair instanceof Mesh)||!(hair.material instanceof MeshStandardMaterial))return;
  if(rolls)roundRolls(hair.geometry,rolls);
  const silk=hair.material;
  const before=silk.onBeforeCompile,base=silk.customProgramCacheKey();
  silk.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    if(shader.fragmentShader.includes('varying vec3 vCostumeRest;'))
      shader.fragmentShader=shader.fragmentShader.replace(output,comb+'\n'+output);
  };
  silk.customProgramCacheKey=()=>base+'|groom-v2';
  if(!(face instanceof Mesh)||!(face.material instanceof MeshStandardMaterial))return;
  const shade=roots(face.geometry,hair.geometry);
  if(!shade)return;
  face.geometry.setAttribute('rootShade',shade);
  const skin=face.material,prior=skin.onBeforeCompile,key=skin.customProgramCacheKey();
  skin.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    if(!shader.uniforms.faceLandmarks)return;
    const line='varying float vRootShade;\n';
    const begin='#include <begin_vertex>';
    shader.vertexShader=line+'attribute float rootShade;\n'+shader.vertexShader
      .replace(begin,begin+'\nvRootShade=rootShade;');
    shader.fragmentShader=line+shader.fragmentShader.replace(lighting,contact(fitted)+'\n'+lighting);
  };
  skin.customProgramCacheKey=()=>key+(fitted?'|hairline-v3':'|hairline-v1');
}
