import {BufferGeometry,Color,Float32BufferAttribute,Matrix4,Mesh,MeshStandardMaterial,Vector3,type Object3D} from 'three';
import {ease} from './staging';
import {finishHand,fitDemoPalm} from './demoPalms';
import {fitBrocade} from './demoBrocade';

type Surface=Mesh<BufferGeometry,MeshStandardMaterial>;
const dyes:Record<string,string>={
  daiyu:'#F1DFC6',baochai:'#F7CE96',baoyu:'#F4C869',
  qingwen:'#ECC7AD',xiaohong:'#E4AE84',zhuier:'#E6CEC1',
  wangxifeng:'#F1C876',tanchun:'#F0D079',xiangyun:'#F6D8A0',
  xiren:'#F2D6B3',zijuan:'#CEBBDE',pinger:'#E9BD93',
  liwan:'#DAAA77',yingchun:'#E6C99B',xichun:'#CDCEAD',
  jiamu:'#E9C16E',yuanyang:'#F0C274',baoqin:'#E7C071',
  xiangling:'#EBBC86',wangfuren:'#D7BF8D',
};
const linings:Record<string,[fold:string,edge:string]>={
  qingwen:['#985066','#5F2A3D'],xiaohong:['#B6765D','#713933'],zhuier:['#73999C','#3B6168'],
};
const collars:typeof linings={...linings,daiyu:['#578780','#385E5B'],baochai:['#ECCB92','#9E683F']};

// Keep a fine dyed edge on turning planes without a second outline pass.
// Pull some of the colour of the silk through the cool side of the folds.
const wash=`
  {
    float closeCloth=vCostumeRest.z*(1.-smoothstep(2.1,5.3,vViewPosition.z));
    float edge=1.-smoothstep(.06,.37,abs(dot(normal,normalize(vViewPosition))));
    totalDiffuse=mix(totalDiffuse,.914*totalDiffuse+.047*diffuseColor.rgb,closeCloth);
    totalDiffuse*=1.-.132*edge*closeCloth;
    totalSpecular*=1.-.19*closeCloth;
  }
`;

function dyedSilk(material:MeshStandardMaterial){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    if(!shader.fragmentShader.includes('varying vec3 vCostumeRest;'))return;
    const pass='#include <transmission_fragment>';
    shader.fragmentShader=shader.fragmentShader.replace(pass,wash+'\n'+pass);
  };
  material.customProgramCacheKey=()=>key+'|dyed-silk-v1';
}

// Angular coordinates stay on the cloth during skinning. Filter using the
// continuous unit circle before atan, so the back seam never glitters.
const stitch=`
  {
    float height=vSamplerBand.z;
    float pixel=max(fwidth(height),64.*length(fwidth(vSamplerBand.xy)));
    float nearBand=smoothstep(95.,98.,height)*(1.-smoothstep(122.,125.,height));
    float weight=nearBand*(1.-smoothstep(3.,6.,pixel));
    if(weight>0.){
      float theta=atan(vSamplerBand.y,vSamplerBand.x);
      float u=theta*8.;
      float y=height-110.;
      float width=.33+.45*pixel;
      float vine=abs(y-4.5*sin(u));
      float stem=1.-smoothstep(.36,.71+width,vine);
      float branch=y-6.2*cos(u);
      float leaf=length(vec2(7.3*sin(u),branch+2.35*sin(u*2.)));
      float bud=length(vec2(8.1*cos(u),y-8.3*sin(u)));
      float thread=max(stem,max(.87*(1.-smoothstep(.99,1.5+width,bud)),
        (.6+.4*cos(u*8.))*(1.-smoothstep(1.55,2.34+width,leaf))));
      float silk=thread*weight;
      float couch=.92+.08*cos(29.*u)*(1.-smoothstep(.65,2.45,pixel));
      diffuseColor.rgb=mix(diffuseColor.rgb,samplerThread*couch,.68*silk);
      roughnessFactor=mix(roughnessFactor,.34,silk);
      metalnessFactor+=.17*silk;
    }
  }
`;

function embroider(source:MeshStandardMaterial,id:string){
  const material=source.clone();
  const thread=new Color(dyes[id]);
  // This source is the disposable view, including its damask and normal map.
  const key=source.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    source.onBeforeCompile.call(this,shader,renderer);
    shader.uniforms.samplerThread={value:thread};
    const varying='varying vec3 vSamplerBand;\n';
    shader.vertexShader=varying+'attribute vec3 samplerBand;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSamplerBand=samplerBand;');
    shader.fragmentShader=varying+'uniform vec3 samplerThread;\n'+shader.fragmentShader
      .replace('#include <lights_physical_fragment>',stitch+'\n#include <lights_physical_fragment>');
  };
  material.customProgramCacheKey=()=>key+'|embroidered-cuff-v1';
  dyedSilk(material);
  return material;
}

// The short jackets are two separate Blender surfaces at the shoulder.
// Match the colour and the lighting normal across their shared profile.
function shoulderSeam(shirt:Surface,arm:Object3D){
  const {position,normal,color}=shirt.geometry.attributes;
  const sign=Math.sign(arm.position.x);
  const samples:{point:Vector3;normal:Vector3;dye:Color}[]=[];
  for(let i=0;i<position.count;i++){
    const h=arm.position.y-position.getY(i);
    if(h>.121||h<-.039||position.getX(i)*sign<.079)continue;
    samples.push({point:new Vector3().fromBufferAttribute(position,i),
      normal:new Vector3().fromBufferAttribute(normal,i),dye:new Color().fromBufferAttribute(color,i)});
  }
  const direction=new Vector3(),dye=new Color();
  return (point:Vector3,n:Vector3,ink:Color)=>{
    direction.set(0,0,0);
    dye.setRGB(0,0,0);
    let total=0,nearest=1;
    for(const sample of samples){
      const d=sample.point.distanceToSquared(point);
      if(d>.0036)continue;
      nearest=Math.min(nearest,d);
      const weight=1/((.00017+d)**2);
      direction.addScaledVector(sample.normal,weight);
      dye.r+=sample.dye.r*weight;
      dye.g+=sample.dye.g*weight;
      dye.b+=sample.dye.b*weight;
      total+=weight;
    }
    if(!total)return;
    const seam=1-ease(Math.sqrt(nearest),.009,.038);
    n.lerp(direction.normalize(),.84*seam).normalize();
    ink.lerp(dye.multiplyScalar(1/total),.87*seam);
  };
}

// At the folded lip UV.y encodes the original distance along the cutting
// layout. Follow it through the return, including on asymmetric wide sleeves.
function fitCuff(mesh:Surface,arm:Object3D,wrist:number,id:string,shirt?:Surface){
  const geo=mesh.geometry;
  const {position:p,uv}=geo.attributes;
  const count=p.count;
  const points=new Float32BufferAttribute(new Float32Array(count*3),3);
  const band=new Float32BufferAttribute(new Float32Array(count*3),3);
  const colors=new Float32BufferAttribute(new Float32Array(count*3),3);
  const color=geo.attributes.color;
  const ink=new Color(),lining=linings[id]&&new Color(linings[id][0]);
  // The skin's bind matrix includes the performer's stature. Its UV
  // layout and bone anchors, on the other hand, are in pattern metres.
  const scale=arm.parent?.parent?.scale.y??1;
  const x0=arm.position.x*scale,z0=(arm.position.z+.002)*scale;
  const seam=shirt&&lining?shoulderSeam(shirt,arm):undefined;
  const normals=seam?new Float32BufferAttribute(new Float32Array(count*3),3):undefined;
  const point=new Vector3(),n=new Vector3();
  for(let i=0;i<count;i++){
    const pattern=(1-uv.getY(i))/1.6;
    const height=pattern-wrist;
    const x=p.getX(i)-x0,z=p.getZ(i)-z0;
    const angle=Math.atan2(z,x);
    const fold=.57*Math.cos(5*angle+.5)+.28*Math.sin(8*angle-1.1)+.15*Math.cos(12*angle+.58);
    const fitting=1-ease(height,.027,.069);
    // The original return ends above the wrist. Lower the hem to cover
    // the cut forearm while rolling the cloth back over the knuckles.
    const advance=lining?.027:id==='baoyu'?.013:.029;
    const radius=1+fitting*(-.136+.036*fold);
    const outer=ease(height,.023,.069)*(1-ease(height,.123,.197));
    const y=p.getY(i)-fitting*(advance+.0011*fold)-outer*(lining?.031:.014);
    point.set(x0+x*radius,y,z0+z*radius);
    band.setXYZ(i,Math.cos(angle),Math.sin(angle),1000*height);
    ink.setRGB(color.getX(i),color.getY(i),color.getZ(i));
    if(lining&&height<.073&&ink.r>.52){
      ink.lerp(lining,.925).multiplyScalar(.926+.087*fold);
    }
    if(height<.138){
      const ridge=Math.cos(5*angle+.46)+.46*Math.sin(2*angle+.81);
      ink.multiplyScalar(.958+.054*ridge-.153*fitting*(1-ease(height,.012,.028)));
    }
    const distance=arm.position.y-pattern;
    if(seam&&normals){
      n.fromBufferAttribute(geo.attributes.normal,i);
      if(distance<.103){
        const cap=1-ease(distance,-.019,.067);
        point.x-=Math.sign(x0)*.011*cap;
        point.y-=.008*cap;
        seam(point.multiplyScalar(1/scale),n,ink);
        point.multiplyScalar(scale);
      }
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    points.setXYZ(i,point.x,point.y,point.z);
    colors.setXYZ(i,ink.r,ink.g,ink.b);
  }
  geo.setAttribute('position',points);
  if(normals)geo.setAttribute('normal',normals);
  geo.setAttribute('color',colors);
  geo.setAttribute('samplerBand',band);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

// Stand the facing above the robe's flat neckline. The piping, inner
// return and shadowed edge use the same silk material as the original
// garment. The top dips slightly under the chin when the actor bows.
function collar(model:Object3D,id:string){
  const shirt=model.getObjectByName(id+'_body_Woven_silk');
  const palette=collars[id];
  if(!palette||!(shirt instanceof Mesh)||!shirt.geometry.boundingBox)return;
  const y=shirt.geometry.boundingBox.max.y;
  const [fold,edge]=palette;
  const trim=id==='daiyu'?'#ECD5AD':'#A47449';
  const construction:[number,number,number,string][]=!linings[id]?[
    [-.016,.059,.06,edge],[-.013,.056,.058,fold],[-.011,.055,.057,fold],
    [-.01,.055,.056,dyes[id]],[-.008,.054,.055,dyes[id]],[.003,.048,.049,fold],
    [.004,.047,.048,trim],[.006,.045,.046,trim],[.004,.039,.042,edge],[-.006,.038,.04,edge],
  ]:[
    [-.009,.065,.059,edge],[-.004,.064,.059,edge],[-.001,.061,.057,fold],
    [.009,.058,.054,edge],[.011,.057,.054,dyes[id]],[.013,.056,.053,dyes[id]],
    [.014,.054,.051,fold],[.013,.050,.048,fold],[.001,.048,.044,edge],
  ];
  const points:number[]=[],uvs:number[]=[],colors:number[]=[],index:number[]=[];
  const count=64;
  for(const [j,[height,rx,rz,shade]] of construction.entries()){
    const ink=new Color(shade);
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count,front=Math.cos(angle);
      const right=Math.sin(angle),top=ease(height,-.008,.012);
      const notch=Math.max(0,front)**6;
      const fall=.004*notch+(!linings[id]?0:top*(.0034*notch+.0018*right+.0013*front));
      const roll=.00077*Math.sin(3*angle+.53)+.0004*Math.cos(5*angle);
      const value=(.956+.05*Math.cos(3*angle+.63))*(1-.13*notch*top);
      points.push((rx+roll)*right,y+height-fall,(rz+roll)*front-.002);
      colors.push(ink.r*value,ink.g*value,ink.b*value);
      uvs.push(i/count,1-(y+height)*1.6);
      if(!j)continue;
      const a=(j-1)*count+i,b=(j-1)*count+(i+1)%count;
      index.push(a,b,b+count,a,b+count,a+count);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const facing=new Mesh(geometry,shirt.material);
  facing.name=id+'_innerCollar';
  shirt.add(facing);
  // Like the robe, this geometry belongs to the private actor instance.
  // Leave its attachment intact if a React effect is cleaned up and replayed.
  return ()=>geometry.dispose();
}

/** Takes ownership of one additional material shared by the two fitted
 * sleeves. All geometry wrappers already belong to this single player. */
export function fitDemoSleeves(model:Object3D,id:string){
  let trim:MeshStandardMaterial|undefined;
  const sleeves:Surface[]=[];
  const releaseCollar=collar(model,id);
  const named=(name:string)=>model.getObjectByName(id+'_'+name);
  const body=named('body_Woven_silk');
  const cloth=body instanceof Mesh&&body.material instanceof MeshStandardMaterial?body:undefined;
  if(cloth)dyedSilk(cloth.material);
  for(const side of ['left','right']){
    const arm=named(side+'Arm'),fore=named(side+'Forearm');
    const mesh=named(side+'_continuousSleeve'),hand=named(side+'Hand');
    if(!arm||!fore||!Number.isFinite(fore.userData.handAnchorY))continue;
    const anchor=fore.userData.handAnchorY;
    if(hand instanceof Mesh&&hand.material instanceof MeshStandardMaterial){
      fitDemoPalm(hand,anchor,id,side);
    }
    if(!(mesh instanceof Mesh)||!(mesh.material instanceof MeshStandardMaterial))continue;
    const elbowY=arm.position.y+fore.position.y;
    fitCuff(mesh,arm,elbowY+anchor+.065,id,cloth);
    trim??=embroider(mesh.material,id);
    mesh.material=trim;
    sleeves.push(mesh);
  }
  const releaseBrocade=cloth&&fitBrocade(id,cloth,sleeves);
  return ()=>{releaseBrocade?.();trim?.dispose();releaseCollar?.()};
}

// The gold chain disappeared into Baochai's shoulder cape as it approached
// the collar. Move just its two upper strands forward along the rounded
// profile, leaving the central lock and twelve couched pearls in place.
function liftChain(coat:Surface,gold:Mesh){
  coat.updateWorldMatrix(true,false);
  gold.updateWorldMatrix(true,false);
  const frame=new Matrix4().copy(coat.matrixWorld).invert().multiply(gold.matrixWorld);
  const inverse=frame.clone().invert(),v=new Vector3();
  const p=gold.geometry.attributes.position;
  const points=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(frame);
    if(v.y>1.33&&v.z>0&&Math.abs(v.x)>.038&&Math.abs(v.x)<.054){
      const top=ease(v.y,1.33,1.363);
      v.z+=.024*top;
      v.x*=1-.048*top;
    }
    v.applyMatrix4(inverse);
    points.setXYZ(i,v.x,v.y,v.z);
  }
  gold.geometry.setAttribute('position',points);
  gold.geometry.computeBoundingBox();gold.geometry.computeBoundingSphere();
}

/** Keep every contact and silhouette in the repertory's authored rig.
 * Only map the stitch to the old cuff, in bind coordinates. In particular
 * do not change finger length or lower a cuff over a prop or seated knee. */
export function finishCostume(model:Object3D,id:string,outfit:string){
  const named=(name:string)=>model.getObjectByName(id+'_'+name);
  const body=named('body_Woven_silk');
  const coat=body instanceof Mesh&&body.material instanceof MeshStandardMaterial?body:undefined;
  if(coat)dyedSilk(coat.material);
  if(coat&&id==='baochai'&&outfit===id){
    const chain=named('body_Brushed_gold_thread');
    if(chain instanceof Mesh)liftChain(coat,chain);
  }
  const sleeves:Surface[]=[];
  let thread:MeshStandardMaterial|undefined;
  for(const side of ['left','right']){
    const hand=named(side+'Hand'),fore=named(side+'Forearm');
    if(!fore||!Number.isFinite(fore.userData.handAnchorY))continue;
    if(hand instanceof Mesh&&hand.material instanceof MeshStandardMaterial)finishHand(hand,fore.userData.handAnchorY,side);
    // A winter mantle, ceremonial coat or childhood outfit has different
    // bindings. Retain its own colour and embellishment.
    if(outfit!==id||!Object.hasOwn(dyes,id))continue;
    const arm=named(side+'Arm');
    const sleeve=named(side+'_continuousSleeve');
    if(!arm||!(sleeve instanceof Mesh)||!(sleeve.material instanceof MeshStandardMaterial))continue;
    const {position,uv}=sleeve.geometry.attributes;
    if(!position||!uv||position.count!==uv.count)continue;
    const scale=arm.parent?.parent?.scale.y??1;
    const x0=arm.position.x*scale,z0=(arm.position.z+.002)*scale;
    const wrist=arm.position.y+fore.position.y+fore.userData.handAnchorY+.065;
    const band=new Float32BufferAttribute(new Float32Array(position.count*3),3);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i)-x0,z=position.getZ(i)-z0;
      const r=Math.hypot(x,z)||1;
      band.setXYZ(i,x/r,z/r,1000*((1-uv.getY(i))/1.6-wrist));
    }
    sleeve.geometry.setAttribute('samplerBand',band);
    thread??=embroider(sleeve.material,id);
    sleeve.material=thread;
    sleeves.push(sleeve);
  }
  const embroidery=coat&&sleeves.length===2?fitBrocade(id,coat,sleeves,true):undefined;
  return ()=>{embroidery?.();thread?.dispose()};
}
