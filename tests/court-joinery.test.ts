import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {expect,it} from 'vitest';
import * as T from 'three';
import {fitCourtJoinery} from '../src/scene/gateScreens';
import {pavilionFrame} from '../src/scene/pavilionFrame';
import {courtGarden} from '../src/scene/courtGarden';
import {interiorSetting} from '../src/scene/interiorSets';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Check the geometry actually sent to the viewer, including Xiaoxiang's
// split export. A changed source must never be cut across a triangle.
it.each(['places','places-low'])('seats whole leaves under the lintels and clears the lamp columns · %s',async folder=>{
  for(const [id,front] of [['longcuian',-4],['yihongyuan',-5],['fast/xiaoxiangguan',-3.8],
    ['hengwuyuan',-7.25],['dicuiting',0]] as const){
    const model=await io.read('public/models/'+folder+'/'+id+'.glb');
    const moved=new Set<string>();
    for(const node of model.getRoot().listNodes())for(const primitive of node.getMesh()?.listPrimitives()??[]){
      const role=primitive.getMaterial()!.getName();
      if(!/^(wood|latticewood|gold|darkwood|lantern)$/.test(role))continue;
      const g=new T.BufferGeometry(),name=T.PropertyBinding.sanitizeNodeName(node.getName());
      const before=primitive.getAttribute('POSITION')!.getArray()!;
      const p=new T.BufferAttribute(before.slice(),3);
      g.setAttribute('position',p);
      g.setIndex(new T.BufferAttribute(primitive.getIndices()!.getArray()!.slice(),1));
      fitCourtJoinery(g,name,role);
      const changed=new Uint8Array(p.count);
      let minY=10,maxY=0,minX=10,maxX=-10,minZ=10,minRadius=10,maxRadius=0;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(before[3*i]===x&&before[3*i+1]===y&&before[3*i+2]===z)continue;
        changed[i]=1;
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
        minY=Math.min(minY,y);maxY=Math.max(maxY,y);
        minZ=Math.min(minZ,z);
        const r=Math.hypot(x,z);
        minRadius=Math.min(minRadius,r);maxRadius=Math.max(maxRadius,r);
      }
      if(!changed.includes(1)){g.dispose();continue;}
      moved.add(role);
      const version=p.version;
      fitCourtJoinery(g,name,role);
      expect(p.version).toBe(version);
      const faces=g.index!.array;
      for(let i=0;i<faces.length;i+=3){
        const n=changed[faces[i]]+changed[faces[i+1]]+changed[faces[i+2]];
        if(n===1||n===2)throw Error('Split joint in '+name);
      }
      if(id==='dicuiting'){
        expect(minRadius).toBeGreaterThan(4.45);
        expect(maxRadius).toBeLessThan(4.92);
        if(role==='darkwood')expect(maxY).toBeCloseTo(5.755,2);
      }else{
        expect(minX).toBeLessThan(-1.35);
        expect(maxX).toBeGreaterThan(1.35);
        expect(minY).toBeGreaterThan(.71);
        expect(maxY).toBeLessThan(3.39);
        expect(minZ).toBeGreaterThan(front+.18);
      }
      g.dispose();
    }
    expect([...moved].sort(),id).toEqual(id==='dicuiting'?['darkwood','gold','lantern']:['latticewood','wood']);
  }
});

it('keeps the roof, rails and paper in their existing passes with an open landing',()=>{
  for(const compact of [true,false]){
    const frame=pavilionFrame(compact);
    const panels=frame.root.children as T.Mesh[];
    expect(panels).toHaveLength(3);
    const triangles=(g:T.BufferGeometry)=>(g.index?.count??g.attributes.position.count)/3;
    expect(panels.reduce((n,m)=>n+triangles(m.geometry),0)).toBeLessThan(compact?15400:20000);
    const bridge=courtGarden('dicuiting',compact);
    expect(triangles(bridge)).toBeLessThan(compact?22000:16000);
    const points=bridge.attributes.position;
    let stray=0;
    for(let j=0;j<points.count;j++){
      if(points.getZ(j)>.05&&points.getZ(j)<2.77&&points.getY(j)>.59&&points.getX(j)>-4)stray++;
    }
    expect(stray).toBe(0);
    expect(frame.fixed.material.customProgramCacheKey()).toBe(frame.sash.material.customProgramCacheKey());
    bridge.dispose();frame.dispose();
  }
  const room=interiorSetting('xiaoxiangguan',false,true)!;
  const meshes=room.root.children as T.Mesh[];
  expect(meshes).toHaveLength(3);
  expect(meshes.reduce((n,m)=>n+(m.geometry.index??m.geometry.attributes.position).count/3,0)).toBeLessThan(8000);
  room.dispose();
});
