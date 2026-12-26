import {describe,expect,it} from 'vitest';
import {DoubleSide,Mesh,MeshStandardMaterial,Ray,ShaderLib,Vector3,type WebGLRenderer} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {finishActor} from '../src/repertory/actorFinish';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {viewResources} from '../src/repertory/viewResources';
import {morph} from '../src/repertory/rig';
import {readModel} from './siteActorFixture';

function assembled(mesh:Mesh){
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  if(!(mesh.material instanceof MeshStandardMaterial))throw Error(mesh.name);
  mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

async function performer(key:string){
  const id=key.split('-')[0],outfit=key.replace(/-low$/,'');
  const source=await readModel(key),model=cloneActorRig(source),views=viewResources();
  views.prepare(model);
  const finish=finishActor(model,id,outfit);
  return {
    update:finish.update,
    get:(name:string)=>model.getObjectByName(id+'_'+name) as Mesh,
    raw:(name:string)=>source.getObjectByName(id+'_'+name) as Mesh,
    close(){finish.dispose();views.dispose();disposeActorRig(model)},
  };
}

const dressed=['daiyu','baochai','wangxifeng'].flatMap(name=>[name,name+'-low']);
describe('web costume and portrait in the delivered high and low rigs',()=>{
  it.each([...dressed,'baoyu','yuanchun-low','qingwen-low'])('fits the fringe and relaxes the eyelids without changing speech or gaze on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const face=get('face'),hair=get('cranium_Combed_dark_hair');
      const {position:p,rootShade:shade}=face.geometry.attributes;
      expect(shade.array).toBeInstanceOf(Uint8Array);
      expect(shade.normalized).toBe(true);
      expect(shade.count).toBe(p.count);
      expect(raw('face').geometry.attributes.rootShade).toBeUndefined();
      let protectedSkin=0,partial=0;
      for(let i=0;i<p.count;i++){
        if(Math.abs(p.getX(i))<.045&&p.getY(i)<.060&&shade.getX(i)>0)protectedSkin++;
        if(shade.getX(i)>.01&&shade.getX(i)<.99)partial++;
      }
      expect(protectedSkin).toBe(0);
      expect(partial).toBeGreaterThan(50);
      const shader=assembled(face);
      expect(shader.vertexShader).toContain('vRootShade=rootShade');
      expect(shader.uniforms.samplerFeeling).toBeDefined();
      expect(assembled(hair).fragmentShader).toContain('float sweep=');
      for(const name of ['face','lashes']){
        const a=raw(name),b=get(name),keys=b.morphTargetDictionary!;
        const original=a.geometry.morphAttributes.position!,view=b.geometry.morphAttributes.position!;
        for(const key of ['sorrow','surprise','speak','blink']){
          if(keys[key]!==undefined)expect(view[keys[key]]).toBe(original[keys[key]]);
        }
        const rest=b.geometry.attributes.position;
        const normal=original[keys.smile],smile=view[keys.smile];
        let attenuated=0,misplaced=0;
        for(let i=0;i<rest.count;i++){
          const delta=normal.getY(i),soft=smile.getY(i);
          if(delta===soft)continue;
          if(rest.getY(i)<.014||soft*delta<0||Math.abs(soft)>Math.abs(delta))misplaced++;
          else attenuated++;
        }
        expect(misplaced).toBe(0);
        expect(attenuated).toBeGreaterThan(4);
      }
      expect(get('rightEye').position).toEqual(raw('rightEye').position);
    }finally{close()}
  });

  it.each(dressed)('keeps cloud collar shade on the shoulder and pairs only the two original ribbons on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const left=get('left_continuousSleeve'),right=get('right_continuousSleeve');
      expect(left.material).toBe(right.material);
      const sleeveShader=assembled(left);
      expect(sleeveShader.uniforms.silkElbow.value).toBeCloseTo(1000*(-get('rightForearm').userData.handAnchorY-.065));
      expect(sleeveShader.uniforms.samplerPlum.value.anisotropy).toBe(2);
      expect(sleeveShader.vertexShader.match(/attribute float collarGap;/g)).toHaveLength(1);
      for(const name of ['left_continuousSleeve','right_continuousSleeve','ming_11_front1']){
        const garment=get(name),{position:p,collarGap}=garment.geometry.attributes;
        expect(garment.geometry.index).toBe(raw(name).geometry.index);
        expect(raw(name).geometry.attributes.collarGap).toBeUndefined();
        expect(collarGap.array).toBeInstanceOf(Uint8Array);
        let close=0,low=0;
        for(let i=0;i<p.count;i++){
          const gap=collarGap.array[i]-128;
          if(gap<-15||gap>30)continue;
          close++;
          if(p.getY(i)<1.08)low++;
        }
        expect(close).toBeGreaterThan(30);
        expect(low).toBe(0);
      }
      const dyes=[];
      for(const name of ['ming_11_front1','ming_11_front']){
        const strip=get(name),{index,attributes:{uv,position:p}}=strip.geometry;
        const shader=assembled(strip);
        const start=shader.uniforms.sashStart.value;
        dyes.push(shader.uniforms.sashDye.value.getHexString());
        expect(shader.uniforms.silkElbow).toBeUndefined();
        const selected=new Uint8Array(p.count);
        for(let i=0;i<p.count;i++){
          const u=(uv.getX(i)-start)/.1668,v=(uv.getY(i)-.0048)/.0079;
          if(u>-.04&&u<1.04&&v>-.24&&v<1.24)selected[i]=1;
        }
        const count=selected.reduce((a,b)=>a+b,0);
        expect(count).toBeGreaterThan(130);
        expect(count).toBeLessThan(570);
        if(name==='ming_11_front')expect(count).toBe(p.count);
        else expect(count).toBeLessThan(.02*p.count);
        // Triangles on a printed panel cannot cross a ribbon boundary.
        let crossings=0;
        for(let i=0;i<index!.count;i+=3){
          const n=selected[index!.getX(i)]+selected[index!.getX(i+1)]+selected[index!.getX(i+2)];
          if(n!==0&&n!==3)crossings++;
        }
        expect(crossings).toBe(0);
      }
      expect(dyes[1]).toBe(dyes[0]);
    }finally{close()}
  });

  it.each(['daiyu-early-low','daiyu-winter-low','baochai-winter-low'])('retains the authored ribbons and sleeves of %s',async key=>{
    const {get,close}=await performer(key);
    try{
      const head=assembled(get('face'));
      expect(head.uniforms.noseProfile).toBeUndefined();
      expect(head.vertexShader).not.toContain('nasalRelief');
      expect(head.fragmentShader).not.toContain('skinGrain(root)');
      expect(assembled(get('rightEye')).fragmentShader).not.toContain('closeIris');
      for(const name of ['ming_11_front','ming_11_front1','left_continuousSleeve','right_continuousSleeve']){
        const part=get(name);
        if(!part)continue;
        const shader=assembled(part);
        expect(shader.uniforms.sashDye).toBeUndefined();
        expect(shader.uniforms.silkElbow).toBeUndefined();
        expect(part.geometry.attributes.collarGap).toBeUndefined();
      }
    }finally{close()}
  });
});

describe('individual close-up profiles',()=>{
  const portraits=[...dressed,'baoyu','baoyu-low'];
  it.each(portraits)('fits the shadow to the two nostril recesses on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const face=get('face'),g=face.geometry,s=assembled(face);
      const {x,y,z:width,w:tip}=s.uniforms.noseProfile.value;
      // The painted mark on the original cheek is displaced from the
      // sculpted nostril. Check the actual return under the nose instead.
      const head=new MeshBVH(g.clone()),ray=new Ray();
      const depth=(u:number,v:number)=>{
        ray.origin.set(u*.001,v*.001,.25);
        ray.direction.set(0,0,-1);
        return head.raycastFirst(ray,DoubleSide)!.point.z*1000;
      };
      for(const side of [-1,1]){
        const base=depth(side*x,y);
        expect(depth(0,tip)-base).toBeGreaterThan(10);
        expect(depth(side*x,y+3)-base).toBeGreaterThan(6);
        expect(depth(side*.778*width,tip-1.62)-depth(side*width,tip)).toBeGreaterThan(6);
      }
      expect(g.index).toBe(raw('face').geometry.index);
      expect(g.attributes.normal).toBe(raw('face').geometry.attributes.normal);
      expect(s.vertexShader).toMatch(/objectNormal\.xy-=shape\.yz[\s\S]*#include <defaultnormal_vertex>/);
      expect(s.vertexShader).toMatch(/#include <morphtarget_vertex>[\s\S]*transformed\.z\+=noseDepth/);
      expect(s.fragmentShader).toContain('skinGrain(root)');
      expect(s.fragmentShader).not.toContain('sin(6.283*grain');
      expect(s.fragmentShader).toContain('length(fwidth(root))');
      expect(s.fragmentShader).toContain('hole*inset');
    }finally{close()}
  });

  it.each(portraits)('lifts upper lashes with their own lid, releases the complete blink and follows speech on %s',async key=>{
    const {get,raw,update,close}=await performer(key);
    try{
      const face=get('face'),lashes=get('lashes');
      const s=assembled(face),l=assembled(lashes);
      expect(s.uniforms.lidOpening).toBe(l.uniforms.lidOpening);
      expect(s.vertexShader).toContain('transformed.y+=lidTravel*lidOpening');
      expect(s.fragmentShader).toContain('lipSeam(x)');
      expect(s.uniforms.lipProfile.value.z*(key.startsWith('daiyu')?-1:1)).toBeGreaterThan(0);
      expect(s.uniforms.lowerLid.value>6).toBe(key.startsWith('baoyu'));
      expect(s.uniforms.lipProfile.value.w<0).toBe(key.startsWith('baoyu'));
      for(const name of ['face','lashes']){
        const m=get(name),g=m.geometry,{lidTravel,position:p}=g.attributes;
        const blink=g.morphAttributes.position![m.morphTargetDictionary!.blink];
        let affected=0;
        for(let i=0;i<lidTravel.count;i++){
          if(!lidTravel.getX(i))continue;
          if(p.getY(i)<.018||blink.getY(i)>=0)throw Error('Outside upper lid '+name);
          affected++;
        }
        expect(affected).toBeGreaterThan(8);
        expect(raw(name).geometry.attributes.lidTravel).toBeUndefined();
      }
      const eye=get('rightEye'),pose=eye.quaternion.clone();
      const iris=assembled(eye);
      expect(eye.material).toBe(get('leftEye').material);
      expect(iris.fragmentShader.match(/float closeIris=/g)).toHaveLength(1);
      expect(iris.fragmentShader).toContain('fwidth(vMapUv)');
      expect(iris.uniforms.samplerPupil).toBeDefined();
      expect(s.vertexShader).toContain('uniform float samplerJaw;');
      expect(s.vertexShader).toContain('smoothstep(.015,.14,samplerJaw)');
      const lift=()=>{update(.12,false);return s.uniforms.lidOpening.value as number};
      const calm=lift();
      expect(calm).toBeGreaterThan(.001);
      expect(calm).toBeLessThan(.0016);
      for(const shape of ['smile','sorrow','surprise']){
        morph(face,shape,.61);
        expect(lift()).toBeLessThan(calm);
        morph(face,shape,0);
      }
      morph(face,'speak',.17);morph(face,'blink',1);
      expect(lift()).toBe(0);
      expect(s.uniforms.samplerJaw.value).toBe(.17);
      morph(face,'blink',0);expect(lift()).toBe(calm);
      expect(eye.quaternion.equals(pose)).toBe(true);
    }finally{close()}
  });

  it.each(dressed)('keeps the shirt below the collar and above the chest lining on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const fabric=get('body_Woven_silk').geometry,shirt=get('ming_11_front1').geometry;
      const upper=fabric.boundingBox!.max.y;
      const original=raw('ming_11_front1').geometry.attributes.position;
      const p=shirt.attributes.position;
      expect(p).not.toBe(original);
      for(let i=0;i<p.count;i++){
        if(original.getZ(i)<.022&&original.getY(i)>=upper-.039)continue;
        if(p.getX(i)!==original.getX(i)||p.getY(i)!==original.getY(i)||p.getZ(i)!==original.getZ(i))
          throw Error('Changed shirt away from the collar');
      }
      // A lateral view reveals the raised seam even when the rear view
      // looks clean. Use the fitted surfaces, not the bounding cylinders.
      // Building a tree sorts the index. Keep the source order intact.
      fabric.setIndex(fabric.index!.clone());shirt.setIndex(shirt.index!.clone());
      const outer=new MeshBVH(fabric),inner=new MeshBVH(shirt),ray=new Ray();
      const checked=new Set<number>();
      for(let a=90;a<=270;a+=3)for(let i=0;i<=46;i++){
        const x=Math.sin(a*Math.PI/180),z=Math.cos(a*Math.PI/180);
        ray.origin.set(.235*x,upper-i*.0005,.235*z);
        ray.direction.set(-x,0,-z);
        const shell=outer.raycastFirst(ray,DoubleSide),seam=inner.raycastFirst(ray,DoubleSide);
        if(!shell||!seam)continue;
        checked.add(a);
        if(shell.distance>seam.distance+.00003)throw Error('Visible shirt at '+a+' degrees, '+i*.5+' mm');
      }
      expect(checked.size).toBe(61);
      // Just below the cloud collar, the plain lining must recede into
      // the jacket. The same body mesh contains both lining and collar.
      for(const side of [-1,1]){
        let visible=0;
        for(let x=62;x<=80;x+=2)for(let dy=144;dy<=158;dy+=2){
          ray.origin.set(side*x*.001,upper-dy*.001,.25);
          ray.direction.set(0,0,-1);
          const lining=outer.raycastFirst(ray,DoubleSide),front=inner.raycastFirst(ray,DoubleSide);
          if(!lining||!front||lining.point.z>.065)continue;
          if(front.distance>=lining.distance)throw Error('Exposed lining at '+side*x+', '+dy+' mm');
          visible++;
        }
        expect(visible).toBeGreaterThan(20);
      }
    }finally{close()}
  });

  it.each(['baoyu','baoyu-low'])('leaves both lapels intact and the red robe beneath them on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const name='body_Woven_silk',g=get(name).geometry;
      const {position:p,color}=g.attributes,src=raw(name).geometry.attributes.position;
      const top=g.boundingBox!.max.y;
      // Split by the original red dye independently of embroidery UVs.
      const robe:number[]=[],facing:number[]=[];
      for(let j=0;j<g.index!.count;j+=3){
        const i=g.index!.getX(j),red=color.getX(i);
        const dst=red>.35&&red<.42?robe:facing;
        dst.push(i,g.index!.getX(j+1),g.index!.getX(j+2));
      }
      for(const i of new Set(facing)){
        if(p.getX(i)!==src.getX(i)||p.getY(i)!==src.getY(i)||p.getZ(i)!==src.getZ(i))
          throw Error('Displaced return or trim');
      }
      const inside=new MeshBVH(g.clone().setIndex(robe)),outside=new MeshBVH(g.clone().setIndex(facing));
      const ray=new Ray();
      let checks=0;
      for(let a=-90;a<=90;a+=2)for(let j=1;j<=48;j++){
        const x=Math.sin(a*Math.PI/180),z=Math.cos(a*Math.PI/180);
        ray.origin.set(.25*x,top-j*.0005,.25*z);
        ray.direction.set(-x,0,-z);
        const body=inside.raycastFirst(ray,DoubleSide),lapel=outside.raycastFirst(ray,DoubleSide);
        if(!body||!lapel||lapel.distance>.25)continue;
        if(body.distance<lapel.distance)throw Error('Red lining at '+a+' degrees, '+j*.5+' mm');
        checks++;
      }
      expect(checks).toBeGreaterThan(1600);
    }finally{close()}
  });

  it.each(['wangxifeng','wangxifeng-low','baochai','baochai-low'])('rounds the bun without splitting the hanging locks on %s',async key=>{
    const {get,raw,close}=await performer(key);
    try{
      const name='cranium_Combed_dark_hair';
      const {position:p,normal:n,color:c,samplerLength}=get(name).geometry.attributes;
      const count=raw(name).geometry.attributes.position.count;
      expect(p.count-count).toBeGreaterThan(300);
      expect(p.count-count).toBeLessThan(2000);
      expect([n.count,c.count,samplerLength.count]).toEqual([p.count,p.count,p.count]);
      const normal=new Vector3();
      for(let i=count;i<p.count;i++){
        if(samplerLength.getX(i)||p.getY(i)<.10&&p.getZ(i)>-.03||
          normal.fromBufferAttribute(n,i).lengthSq()<.999)throw Error('Unexpected roll vertex '+i);
      }
    }finally{close()}
  });
});
