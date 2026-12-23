import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,BufferAttribute,BufferGeometry,Group,Matrix4,Mesh,Vector3} from 'three';
import {describe,expect,it,vi} from 'vitest';
import {fitStudio,fitStudy,writingSurface} from '../src/scene/studyScale';
import {studyObjects,scrollHolder} from '../src/scene/studyObjects';
import {interiorSetting} from '../src/scene/interiorSets';
import {trimGarden} from '../src/scene/trimGarden';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

async function roomFor(id:string,folder:string){
  const doc=await io.read('public/models/'+folder+'/'+id+'.glb');
  const room=new Group(),meshes:Mesh[]=[];
  for(const node of doc.getRoot().listNodes())for(const p of node.getMesh()?.listPrimitives()??[]){
    const geo=new BufferGeometry();
    geo.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
    geo.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
    const m=new Mesh(geo);
    m.name=node.getName().replaceAll('.','');
    m.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
    room.add(m);meshes.push(m);
  }
  trimGarden(room,id);
  return {room,meshes};
}

describe('the autumn study on both delivered courtyard meshes',()=>{
  it.each(['places','places-low'])('fits the entire study at one scale in %s and only once',async folder=>{
    const {room,meshes}=await roomFor('qiushuangzhai',folder);
    const slab=meshes.find(m=>/_marble/.test(m.name))!;
    expect(new Box3().setFromObject(slab).max.y).toBeCloseTo(1.861,2);
    const before=meshes.map(m=>m.geometry.clone());
    // R3F shares buffers on a clone mounted below a translated group.
    const parent=new Group();
    parent.add(room);parent.position.set(-21,5,122);parent.rotation.y=.37;
    expect(fitStudy(room)).toBe(true);
    parent.remove(room);room.updateMatrixWorld(true);
    const box=new Box3().setFromObject(slab);
    expect(box.max.y).toBeCloseTo(writingSurface.top,2);
    expect(box.min.x).toBeCloseTo(-4.425*writingSurface.xScale,2);
    expect(box.max.x).toBeCloseTo(4.425*writingSurface.xScale,2);
    expect(box.min.z).toBeCloseTo(-6-1.125*writingSurface.zScale,2);
    expect(box.max.z).toBeCloseTo(-6+1.125*writingSurface.zScale,2);
    let moved=0,removed=0,mixed=0,other=0;
    const v=new Vector3();
    meshes.forEach((m,k)=>{
      const old=before[k].attributes.position,next=m.geometry.attributes.position;
      const changed=new Uint8Array(old.count);
      for(let i=0;i<old.count;i++){
        if(old.getX(i)===next.getX(i)&&old.getY(i)===next.getY(i)&&old.getZ(i)===next.getZ(i))continue;
        changed[i]=1;
        v.fromBufferAttribute(old,i).applyMatrix4(m.matrixWorld);
        if(Math.abs(v.x)>4.57||v.z> -4.64||v.z< -8.26||v.y>3||v.y<.49)other++;
        moved++;
      }
      const index=m.geometry.index!;
      removed+=before[k].index!.count-index.count;
      for(let j=0;j<index.count;j+=3){
        const n=changed[index.getX(j)]+changed[index.getX(j+1)]+changed[index.getX(j+2)];
        if(n!==0&&n!==3)mixed++;
      }
    });
    expect({mixed,other}).toEqual({mixed:0,other:0});
    expect(moved).toBeGreaterThan(500);
    expect(removed).toBeGreaterThan(3000);
    const versions=meshes.map(m=>[(m.geometry.attributes.position as BufferAttribute).version,m.geometry.index]);
    const copy=room.clone();
    expect(fitStudy(copy)).toBe(true);
    meshes.forEach((m,i)=>{
      expect((m.geometry.attributes.position as BufferAttribute).version).toBe(versions[i][0]);
      expect(m.geometry.index).toBe(versions[i][1]);
    });
  });

  it('leaves another courtyard untouched without the expected slab',async()=>{
    const {room,meshes}=await roomFor('nuanxiangwu','places-low');
    const attributes=meshes.map(m=>[m.geometry.index,(m.geometry.attributes.position as BufferAttribute).version]);
    expect(fitStudy(room)).toBe(false);
    meshes.forEach((m,i)=>{
      expect(m.geometry.index).toBe(attributes[i][0]);
      expect((m.geometry.attributes.position as BufferAttribute).version).toBe(attributes[i][1]);
    });
  });

  it.each(['places','places-low'])('swaps only the west studio vase in %s',async folder=>{
    const {room,meshes}=await roomFor('nuanxiangwu',folder);
    const pot=meshes.find(m=>m.name.endsWith('_ceramic'))!;
    const original=pot.geometry.index!;
    const keep:number[]=[],v=new Vector3();
    room.updateMatrixWorld();
    for(let j=0;j<original.count;j++){
      const i=original.getX(j);
      v.fromBufferAttribute(pot.geometry.attributes.position,i).applyMatrix4(pot.matrixWorld);
      if(v.x> -3)keep.push(i);
    }
    const parent=new Group();
    parent.position.set(32,0,-14);parent.add(room);
    expect(fitStudio(room)).toBe(true);
    expect(keep.length).toBeGreaterThan(0);
    expect(keep.length).toBeLessThan(original.count);
    expect(Array.from(pot.geometry.index!.array)).toEqual(keep);
    const edited=pot.geometry.index;
    expect(fitStudio(room.clone())).toBe(true);
    expect(pot.geometry.index).toBe(edited);
    const vessel=scrollHolder(),box=new Box3().setFromObject(vessel.root);
    expect(box.min.y).toBeCloseTo(.587,3);
    expect(box.max.y).toBeLessThan(1.402);
    expect(box.min.z).toBeGreaterThan(-6.88);
    vessel.dispose();
  });

  it.each(['study','nuanxiangwu','xiaoxiangguan','visit','yihongyuan','qiushuangzhai','longcuian','hengwuyuan','daoxiangcun'])(
    'keeps %s bounded, joined and disposable',id=>{
      const visit=id==='visit';
      const setting=id==='study'?studyObjects():interiorSetting(visit?'xiaoxiangguan':id,false,visit)!;
      const dispose=vi.fn();
      let tris=0,draws=0;
      setting.root.traverse(m=>{
        if(!(m instanceof Mesh))return;
        const g:BufferGeometry=m.geometry;
        g.computeBoundingBox();
        expect(g.boundingBox!.min.toArray().concat(g.boundingBox!.max.toArray()).every(Number.isFinite)).toBe(true);
        draws++;
        tris+=(g.index?.count??g.attributes.position.count)/3;
        g.addEventListener('dispose',dispose);
        m.material.addEventListener('dispose',dispose);
      });
      expect(tris).toBeGreaterThan(0);
      expect(tris).toBeLessThan(id==='study'?19000:8000);
      expect(draws).toBeLessThanOrEqual(3);
      setting.dispose();
      expect(dispose).toHaveBeenCalledTimes(2*draws);
    }
  );
});
