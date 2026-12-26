import {Float32BufferAttribute,Matrix3,Mesh,MeshStandardMaterial,Quaternion,Vector2,Vector3,Vector4,
  type BufferGeometry,type Object3D} from 'three';
import type {Performance} from './director';
import {dressDemoHair,sculptDemoFace} from './demoFeatures';
import {ease} from './staging';

type Surface=Mesh<BufferGeometry,MeshStandardMaterial>;
const physical='#include <lights_physical_fragment>';
const transmission='#include <transmission_fragment>';

// Soften the rapid change of light across the very narrow bridge.
// Stay in rest coordinates and leave the nostril rim and silhouette alone.
const bridge=`
  {
    vec3 p=position*1000.;
    float rise=p.y-features.y;
    vec2 d=vec2(p.x/10.5,(rise-13.)/16.);
    float ridge=exp2(-1.443*dot(d,d))*smoothstep(72.,86.,p.z);
    vec3 plane=normalize(vec3(.044*p.x,.015*(rise-14.),1.));
    objectNormal=normalize(mix(objectNormal,plane,.52*ridge));
  }
`;

// Sample the portrait's rest-space landmarks after the original complexion
// pass. The tear follows the cheek on nods and facial expression changes.
const expression=`
  float samplerWet=0.;
  {
    float nearFace=closeUp*(1.-smoothstep(1.7,4.8,pixel));
    vec2 cheek=vec2(abs(vRestFace.x),vRestFace.y);
    vec2 eye=cheek-faceLandmarks.xy;
    float sorrow=samplerFeeling.x;
    float surprise=samplerFeeling.y;
    float blink=samplerFeeling.z;
    float water=samplerFeeling.w;
    float corner=wash((eye-vec2(10.,-2.))/vec2(12.,5.));
    float arch=wash((eye-vec2(2.,9.))/vec2(21.,5.5));
    float blush=wash((eye-vec2(9.,-17.))/vec2(22.,11.));
    float shade=wash(vec2(eye.x/18.,(eye.y+5.)/3.));
    float bottom=eye.y+4.6-.014*eye.x*eye.x;
    float width=.49+.47*pixel;
    float rim=wash(vec2(eye.x/11.5,bottom/width));
    // Taper the line at both ends. Blink deforms the lid under this
    // fine fold, so let the colour disappear as the lashes close.
    float arc=eye.y-samplerLid-.126*eye.x+.023*eye.x*eye.x;
    float fold=wash(vec2((eye.x-2.4)/12.3,arc/width));
    float line=nearFace*(1.-blink)*fold*.82/width;
    float ache=nearFace*sorrow;
    // The high heads already have two baked fields of rouge. At lantern
    // light levels the shadow beneath the cheek doubles that contrast.
    // Recover the warm skin mid-tones while retaining the eyelid margin.
    float cheekbone=wash((eye-vec2(10.,-22.))/vec2(27.,18.));
    float socket=wash((eye-vec2(1.,2.))/vec2(20.,9.));
    float paint=closeUp*min(.83,.76*cheekbone+.42*socket);
    vec3 bare=diffuseColor.r*vec3(1.025,.586,.392);
    diffuseColor.rgb=mix(diffuseColor.rgb,max(diffuseColor.rgb,bare),paint);
    diffuseColor.rgb*=1.+ache*(corner*vec3(.097,-.12,-.1)+blush*vec3(.063,-.072,-.036));
    diffuseColor.rgb*=1.+nearFace*(.056*surprise*arch-.042*shade);
    diffuseColor.rgb*=1.-line*vec3(.184,.271,.234);
    samplerWet=.056*rim*(.26+sorrow)*(1.-blink);
    if(water>0.&&vRestFace.x<0.){
      float d=-eye.y-4.4;
      float end=water*40.;
      float trail=eye.x-1.2-4.36*sin(.069*d)+.013*d;
      float lengthMask=smoothstep(-.2,2.2,d)*(1.-smoothstep(end,end+1.5,d));
      float line=wash(vec2(trail/(.77+.37*pixel),0.))*lengthMask;
      float edge=wash(vec2((trail-.84)/(.44+.42*pixel),0.))*lengthMask;
      float drop=wash(vec2(trail/(1.26+.35*pixel),(d-end)/(2.+.31*pixel)))*smoothstep(.01,.12,water);
      diffuseColor.rgb*=1.-nearFace*.11*(line+drop);
      samplerWet+=.066*line+.082*edge+.23*drop;
    }
    samplerWet*=nearFace*.91/width;
    roughnessFactor=max(.265,roughnessFactor-.56*samplerWet);
  }
`;

// The courtyard uses blue sky fill opposite warm lanterns. Preserve
// that modelling while lifting the deep blue occlusion along the nose
// and eye sockets. The tears and moist rim sit on top of this wash.
const faceLight=`
  {
    vec3 light=totalDiffuse/max(vec3(.008),diffuseColor.rgb);
    float cool=smoothstep(.01,.48,light.b-light.r);
    float turn=1.-smoothstep(.06,.33,abs(dot(normal,normalize(vViewPosition))));
    vec3 soft=.793*totalDiffuse+diffuseColor.rgb*vec3(.133,.116,.101);
    soft+=cool*diffuseColor.rgb*vec3(.067,.026,.003);
    totalDiffuse=mix(totalDiffuse,soft*(1.-.091*turn),closeUp);
    totalSpecular*=1.-.194*closeUp;
    totalSpecular+=samplerWet*vec3(.94,.94,1.);
  }
`;
function complexion(material:MeshStandardMaterial,feeling:Vector4,id:string){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    if(!shader.uniforms.faceLandmarks||!shader.uniforms.features)return;
    shader.uniforms.samplerFeeling={value:feeling};
    shader.uniforms.samplerLid={value:id==='baoyu'?6.16:id==='daiyu'||id==='baochai'?7.41:7.94};
    const vertex='#include <defaultnormal_vertex>';
    shader.vertexShader=shader.vertexShader.replace(vertex,bridge+'\n'+vertex);
    shader.fragmentShader='uniform vec4 samplerFeeling;\nuniform float samplerLid;\n'+shader.fragmentShader
      .replace(physical,expression+'\n'+physical)
      .replace(transmission,faceLight+'\n'+transmission);
  };
  material.customProgramCacheKey=()=>key+'|sampler-cheek-v2';
}

// The painted irises use two separate regions of the same 256 px map. A
// highlight travels just inside the painted catchlight as the pupils turn.
const cornea=`
  #ifdef USE_MAP
  {
    vec2 center=vMapUv.x<.5?vec2(.289,.710):vec2(.706,.298);
    vec2 lens=(vMapUv-center)/.116;
    float pixel=length(fwidth(lens));
    float nearIris=1.-smoothstep(.33,.89,pixel);
    float r=length(lens);
    float arc=smoothstep(.41,.68,r)*(1.-smoothstep(.78,1.,r));
    float lower=arc*smoothstep(-.36,.44,lens.y);
    float ridges=.74+.26*cos(28.*atan(lens.y,lens.x)+3.6*r)*(1.-smoothstep(.057,.174,pixel));
    vec2 point=lens+vec2(.345,.299)+samplerPupil;
    float glint=(1.-smoothstep(.051,.155+.29*pixel,length(point)))*nearIris;
    totalDiffuse+=vec3(.051,.023,.009)*lower*ridges*nearIris;
    totalSpecular+=vec3(.73,.72,.69)*glint;
  }
  #endif
`;
function eyes(material:MeshStandardMaterial,offset:Vector2){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.samplerPupil={value:offset};
    shader.fragmentShader='uniform vec2 samplerPupil;\n'+shader.fragmentShader
      .replace(transmission,cornea+'\n'+transmission);
  };
  material.customProgramCacheKey=()=>key+'|sampler-pupil-v1';
}

// The original gold chain and the jade terminal share materials with the
// costume. Only the fitted copies receive a gravity offset. Each vertex
// stores its distance from the ear hook, in the common cranium frame.
function hanging(mesh:Surface,hair:boolean){
  const {position}=mesh.geometry.attributes;
  const p=new Vector3(),lengths=new Float32Array(position.count);
  mesh.updateMatrix();
  let count=0;
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix);
    const x=Math.abs(p.x);
    if(hair){
      if(p.y<.021&&x>.059&&p.z>.026)lengths[i]=.21*(.021-p.y)*ease(x,.059,.072);
    }else if(p.y<.008&&Math.abs(x-.076)<.006&&Math.abs(p.z-.009)<.006){
      lengths[i]=.008-p.y;
    }
    if(lengths[i]>0)count++;
  }
  if(!count)return;
  const motion=new Vector3();
  const local=new Matrix3().setFromMatrix4(mesh.matrix).invert();
  mesh.geometry.setAttribute('samplerLength',new Float32BufferAttribute(lengths,1));
  const source=mesh.material,material=source.clone(),key=source.customProgramCacheKey();
  if(!hair&&source.name==='Brushed gold thread'){
    material.roughness=.32;
    material.metalness=.52;
  }
  material.onBeforeCompile=function(shader,renderer){
    source.onBeforeCompile.call(this,shader,renderer);
    shader.uniforms.samplerPlumb={value:motion};
    shader.vertexShader='uniform vec3 samplerPlumb;\nattribute float samplerLength;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=samplerPlumb*samplerLength;');
  };
  material.customProgramCacheKey=()=>key+'|sampler-swing-v1';
  mesh.material=material;
  return {
    update:(gravity:Vector3)=>{motion.copy(gravity).applyMatrix3(local)},
    dispose:()=>material.dispose(),
  };
}

function coefficient(mesh:Mesh,key:string){
  const index=mesh.morphTargetDictionary?.[key];
  return index===undefined?0:mesh.morphTargetInfluences?.[index]??0;
}

// Blender projects the raised brow back onto this character's forehead.
// Keep that projection on one side for a smaller questioning inflection.
// Copy the list itself too: a view's morph accessors are normally shared.
function questioningBrow(mesh:Mesh,side:number){
  const geo=mesh.geometry,keys=geo.morphAttributes.position;
  const names=mesh.morphTargetDictionary,values=mesh.morphTargetInfluences;
  if(!keys||!geo.morphTargetsRelative||!names||!values||names.surprise===undefined)return;
  const raised=keys[names.surprise],rest=geo.attributes.position;
  const single=new Float32BufferAttribute(new Float32Array(raised.count*3),3);
  for(let i=0;i<raised.count;i++){
    if(side*rest.getX(i)>0)single.setXYZ(i,raised.getX(i),raised.getY(i),raised.getZ(i));
  }
  single.name='question';
  geo.morphAttributes.position=[...keys,single];
  mesh.morphTargetDictionary={...names,question:keys.length};
  mesh.morphTargetInfluences=[...values,0];
}

export function fitDemoPortrait(model:Object3D,id:string){
  const get=(name:string)=>model.getObjectByName(id+'_'+name);
  const face=get('face'),eye=get('rightEye'),head=get('cranium');
  if(head&&['qingwen','xiaohong','zhuier'].includes(id)){
    head.scale.multiplyScalar(id==='qingwen'?.956:.971);
    head.position.y-=.007;
    head.position.z-=id==='qingwen'?.007:.004;
  }
  const brow=get('brows');
  if(brow instanceof Mesh)questioningBrow(brow,['daiyu','baoyu','xiaohong'].includes(id)?-1:1);
  const feeling=new Vector4(),pupil=new Vector2();
  if(face instanceof Mesh&&face.material instanceof MeshStandardMaterial){
    sculptDemoFace(face,id);
    complexion(face.material,feeling,id);
  }
  if(eye instanceof Mesh&&eye.material instanceof MeshStandardMaterial)eyes(eye.material,pupil);
  const hair=get('cranium_Combed_dark_hair');
  if(hair instanceof Mesh)dressDemoHair(hair,id);
  const hangingParts=['Brushed_gold_thread','Polished_jade_and_enamel','Combed_dark_hair'].map(name=>{
    const part=get('cranium_'+name);
    if(part instanceof Mesh&&part.material instanceof MeshStandardMaterial)return hanging(part,name==='Combed_dark_hair');
  }).filter(part=>part!==undefined);
  const gravity=new Vector3(),inverse=new Quaternion();
  return {
    update(score:Performance,t:number,still:boolean,idle=0){
      if(face instanceof Mesh){
        const tear=id==='daiyu'&&score.set==='gate'&&score.beat.id==='laughter'?ease(t,.21,.876):
          id==='baoyu'&&score.id==='immersive/fall'?ease(t,.252,.84):0;
        feeling.set(coefficient(face,'sorrow'),coefficient(face,'surprise'),coefficient(face,'blink'),tear);
      }
      if(eye)pupil.set(eye.rotation.y*.59,-eye.rotation.x*.51);
      if(!head||!hangingParts.length)return;
      gravity.set(0,-1,0).applyQuaternion(head.getWorldQuaternion(inverse).invert());
      if(!still){
        const time=t*score.beat.durationMs/1000+idle;
        gravity.x+=.032*Math.sin(time*6.04+.25);
        gravity.z+=.019*Math.sin(time*4.21+.59);
      }
      gravity.normalize().y+=1;
      for(const part of hangingParts)part.update(gravity);
    },
    dispose(){for(const part of hangingParts)part.dispose()},
  };
}
