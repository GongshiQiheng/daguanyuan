import {Color,Float32BufferAttribute,MathUtils,Mesh,MeshStandardMaterial,Quaternion,Uint8BufferAttribute,Vector3,type BufferGeometry,type Object3D} from 'three';

// The printed under-jacket rises through the high back of the cloud
// collar on these cuts. Tuck its seam towards the nape. The shirt
// has a private geometry view, but its source accessor is still shared.
function tuckBack(model:Object3D,id:string,collar:BufferGeometry){
  const top=collar.boundingBox?.max.y,jacket=model.getObjectByName(id+'_ming_11_front1');
  if(top===undefined||!(jacket instanceof Mesh))return;
  const g:BufferGeometry=jacket.geometry,p=g.attributes.position;
  if(!p||!g.boundingBox||Math.abs(g.boundingBox.max.y-top)>.008)return;
  const fit=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    fit.setXYZ(i,x,y,z);
    if(z>=.022||y<top-.039)continue;
    const strength=1-MathUtils.smoothstep(top-y,.011,.039);
    const amount=MathUtils.smoothstep(-z,0,.029)*strength;
    const side=(1-MathUtils.smoothstep(z,.002,.022))*strength;
    fit.setXYZ(i,x*(1-.085*side),y-.011*amount,z+.006*amount);
  }
  g.setAttribute('position',fit);
}

// Baoyu's robe has its own crossing lapels. The first two rings of
// the red ground break through the left facing by up to 1.55 mm.
// Use the brocade layout to keep both facings and all piping stationary.
function fitLapel(coat:BufferGeometry){
  const {position:p,samplerSprig:layout}=coat.attributes,top=coat.boundingBox?.max.y;
  if(!layout||top===undefined)return;
  const fit=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    fit.setXYZ(i,x,y,z);
    if(y<top-.015||layout.getZ(i)<0||!layout.getX(i)||Math.abs(x)<=.014)continue;
    const seam=MathUtils.smoothstep(Math.abs(x),.014,.031)*MathUtils.smoothstep(z,-.006,.01);
    const scale=1-.0025*seam/Math.hypot(x,z);
    fit.setXYZ(i,x*scale,y,z*scale);
  }
  coat.setAttribute('position',fit);
}

// A cloud collar is a separate lined panel over the imported Ming jacket
// and the moving sleeves. Measure the binding after the stitches have been
// identified, in the same elliptical frame as the brocade pattern.
function border(coat:BufferGeometry){
  const {position:p,samplerSprig:panel}=coat.attributes;
  if(!panel)return;
  const height=new Float32Array(48).fill(Infinity);
  const angle=(x:number,z:number)=>height.length*(.5+Math.atan2(.5*x,z)/(2*Math.PI));
  for(let i=0;i<p.count;i++){
    if(panel.getZ(i)>=0)continue;
    const slot=Math.round(angle(p.getX(i),p.getZ(i)))%height.length;
    height[slot]=Math.min(height[slot],p.getY(i));
  }
  const low=Math.min(...height);
  if(!Number.isFinite(low))return;
  // Some bindings have a sparse seam on the back.
  for(let i=0;i<height.length;i++)if(!Number.isFinite(height[i])){
    const l=height[(i+height.length-1)%height.length],r=height[(i+1)%height.length];
    if(!Number.isFinite(l+r))return;
    height[i]=.5*(l+r);
  }
  return (g:BufferGeometry)=>{
    const {position:p}=g.attributes;
    const gap=new Uint8Array(p.count).fill(255);
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<low-.12)continue;
      const x=p.getX(i),z=p.getZ(i),t=angle(x,z);
      const k=Math.floor(t);
      const h=height[k%height.length]*(1-t+k)+height[(k+1)%height.length]*(t-k);
      // Slip out of the shade when the outer arm clears the collar.
      const distance=h-y+Math.max(0,Math.hypot(.5*x,z)-.109);
      gap[i]=Math.round(Math.min(255,Math.max(0,128+1000*distance)));
    }
    g.setAttribute('collarGap',new Uint8BufferAttribute(gap,1,true));
  };
}

const shade=`
  {
    float gap=255.*vCollarGap-128.;
    float contact=smoothstep(-56.,-8.,gap)*(1.-smoothstep(0.,28.,gap));
    float under=contact*(1.-smoothstep(2.9,6.5,vViewPosition.z));
    diffuseColor.rgb*=1.-vec3(.38,.40,.41)*under;
    roughnessFactor=min(1.,roughnessFactor+.11*under);
  }
`;

// A sleeve falls below a horizontal wrist and gathers on the inside of
// a flexed elbow. Move the free panel before skinning, never the lining,
// embroidery along the binding, palm anchor or join at the shoulder.
const flex=`
  {
    vec3 load=position.x<0.?silkLeft:silkRight;
    vec2 ring=samplerBand.xy;
    float d=samplerBand.z-silkElbow;
    float movable=smoothstep(131.,174.,samplerBand.z)*(1.-smoothstep(51.,126.,d));
    float bend=load.z*exp2(-pow2(d/68.));
    float hanging=dot(load.xy,ring);
    float ridge=sin(.073*d+2.4*ring.y+1.7*ring.x);
    transformed.xz+=movable*(.0049*load.xy+.00235*bend*ridge*ring);
    vDrape=vec2(hanging,load.z);
  }
`;

// The elbow gathers the silk obliquely. The soft ridges follow the
// unwrapped sleeve in its cutting layout, not its world-space direction.
// Use a shallow bump from the same field. Filter before wrapping atan to
// avoid a glint down the sleeve seam or shimmer during a camera move.
const folds=`
  {
    vec2 ring=vSamplerBand.xy;
    float d=vSamplerBand.z-silkElbow;
    float pixel=max(fwidth(d),68.*length(fwidth(ring)));
    float fade=(1.-smoothstep(2.4,6.8,pixel))*smoothstep(127.,159.,vSamplerBand.z);
    float theta=atan(ring.y,ring.x);
    float bend=exp2(-pow2(d/67.))*(.32+1.03*vDrape.y);
    float fall=sin(7.*theta+.014*d+.54*sin(3.*theta-.026*d)+.75*vDrape.x);
    float pull=sin((.077+.028*vDrape.y)*d+2.*theta+.95*ring.y+.39*sin(3.*theta));
    float valley=(1.-smoothstep(-1.,-.34,pull))*bend;
    float pleat=.43*fall+.54*pull*bend-.39*valley;
    vec3 sx=-dFdx(vViewPosition),sy=-dFdy(vViewPosition);
    vec3 a=cross(sy,normal),b=cross(normal,sx);
    vec3 slope=dFdx(pleat)*a+dFdy(pleat)*b;
    float det=dot(sx,a);
    float scale=max(abs(det),max(.010*length(slope),1.e-9));
    normal=normalize(normal-.00192*fade*sign(det)*slope/scale);
    diffuseColor.rgb*=1.+fade*(.107*pleat-.116*valley-.066*vDrape.x);
    roughnessFactor=clamp(roughnessFactor+fade*(.023-.035*pleat),.26,1.);
  }
`;

const pass='#include <lights_physical_fragment>';

// The Style3D ribbons have matching cuts, but one was joined to the
// printed skirt atlas and its partner was given a plain ivory material.
// Keep both original normal maps and dye only the two narrow UV islands.
const ribbons:Record<string,[string,string]>={
  daiyu:['#79a999','#efd6ab'],
  baochai:['#bf905d','#ffe1a3'],
  wangxifeng:['#ae4d3c','#efa956'],
};

const wovenTape=`
  {
    vec2 width=fwidth(vSash);
    if(vSash.x>-.04&&vSash.x<1.04&&vSash.y>-.24&&vSash.y<1.24){
      float t=vSash.x*14.;
      float x=abs(vSash.y-.5);
      float edge=abs(x-.368);
      float aa=.5*width.y+.016;
      float braid=1.-smoothstep(.038-aa,.053+aa,edge);
      float gem=abs(abs(fract(t)-.5)*.85+x-.157);
      float lozenge=1.-smoothstep(.031-aa,.046+aa,gem);
      float detail=1.-smoothstep(.17,.43,max(width.y,14.*width.x));
      float thread=braid*.78+lozenge*.72*detail;
      vec3 dye=mix(sashDye,diffuseColor.rgb,.115);
      dye*=1.-.26*smoothstep(.29,.5,x);
      diffuseColor.rgb=mix(dye,sashEdge,thread);
      roughnessFactor=mix(.59,.39,thread);
    }
  }
`;

function matchRibbons(model:Object3D,id:string){
  const pair=ribbons[id];
  if(!pair)return;
  for(const [name,start] of [['ming_11_front1',.0048],['ming_11_front',.2858]] as const){
    const strip=model.getObjectByName(id+'_'+name);
    if(!(strip instanceof Mesh)||!(strip.material instanceof MeshStandardMaterial)||!strip.geometry.attributes.uv)continue;
    const m=strip.material,key=m.customProgramCacheKey(),before=m.onBeforeCompile;
    const dye=new Color(pair[0]),edge=new Color(pair[1]);
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      shader.uniforms.sashStart={value:start};
      shader.uniforms.sashDye={value:dye};
      shader.uniforms.sashEdge={value:edge};
      const varying='varying vec2 vSash;\n';
      const begin='#include <begin_vertex>';
      shader.vertexShader=varying+'uniform float sashStart;\n'+shader.vertexShader
        .replace(begin,begin+'\nvSash=(uv-vec2(sashStart,.0048))/vec2(.1668,.0079);');
      shader.fragmentShader=varying+'uniform vec3 sashDye,sashEdge;\n'+shader.fragmentShader
        .replace(pass,wovenTape+'\n'+pass);
    };
    m.customProgramCacheKey=()=>key+'|paired-sash-v1';
  }
}

/** The two cuffs share one private material. The printed coat keeps its
 * original normal map and is never passed through the sleeve embossing. */
export function finishDrape(model:Object3D,id:string,outfit:string){
  if(outfit===id)matchRibbons(model,id);
  const coat=model.getObjectByName(id+'_body_Woven_silk');
  const fore=model.getObjectByName(id+'_rightForearm');
  if(!(coat instanceof Mesh)||!fore||!Number.isFinite(fore.userData.handAnchorY))return;
  if(outfit===id&&ribbons[id])tuckBack(model,id,coat.geometry);
  if(outfit===id&&id==='baoyu')fitLapel(coat.geometry);
  const elbow=1000*(-fore.userData.handAnchorY-.065);
  const left=model.getObjectByName(id+'_leftForearm');
  const one=new Vector3(),two=new Vector3(),orientation=new Quaternion();
  let draped=false;
  const edge=model.getObjectByName(id+'_ming_11_front1')?border(coat.geometry):undefined;
  const fitted=new Set<MeshStandardMaterial>();
  for(const part of ['left_continuousSleeve','right_continuousSleeve','ming_11_front1']){
    const item=model.getObjectByName(id+'_'+part);
    if(!(item instanceof Mesh)||!(item.material instanceof MeshStandardMaterial))continue;
    const sleeve=part!=='ming_11_front1';
    if(sleeve?!item.geometry.attributes.samplerBand:!edge)continue;
    if(sleeve)draped=true;
    edge?.(item.geometry);
    const m=item.material;
    if(fitted.has(m))continue;
    fitted.add(m);
    const key=m.customProgramCacheKey(),before=m.onBeforeCompile;
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      if(edge){
        const varying='varying float vCollarGap;\n';
        const begin='#include <begin_vertex>';
        shader.vertexShader=varying+'attribute float collarGap;\n'+shader.vertexShader
          .replace(begin,begin+'\nvCollarGap=collarGap;');
        shader.fragmentShader=varying+shader.fragmentShader.replace(pass,shade+'\n'+pass);
      }
      if(sleeve&&shader.uniforms.samplerThread){
        shader.uniforms.silkElbow={value:elbow};
        shader.uniforms.silkLeft={value:one};shader.uniforms.silkRight={value:two};
        const common='uniform float silkElbow;\nvarying vec2 vDrape;\n';
        const begin='#include <begin_vertex>';
        shader.vertexShader=common+'uniform vec3 silkLeft,silkRight;\n'+shader.vertexShader.replace(begin,begin+flex);
        shader.fragmentShader=common+shader.fragmentShader.replace(pass,folds+'\n'+pass);
      }
    };
    m.customProgramCacheKey=()=>key+(edge?'|cloud-binding-v1':'')+(sleeve?'|silk-elbow-v2':'');
  }
  if(!draped||!left)return;
  const gravity=(joint:Object3D,target:Vector3)=>{
    // The forearm is aligned with -Y in bind coordinates. Project gravity
    // into its cross-section; quaternion sign cannot flip the bend value.
    target.set(0,-1,0).applyQuaternion(joint.getWorldQuaternion(orientation).invert());
    const {x,z}=joint.quaternion;
    target.set(target.x,target.z,Math.min(1,1.28*(x*x+z*z)));
  };
  return ()=>{gravity(left,one);gravity(fore,two)};
}
