import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,BufferAttribute,BufferGeometry,Group,Matrix4,Mesh,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {trimGarden} from '../src/scene/trimGarden';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

async function loadBeds(file:string){
  const doc=await io.read('public/models/'+file+'.glb');
  const room=new Group(),beds:Mesh[]=[];
  room.userData=doc.getRoot().listScenes()[0].getExtras();
  let floor:Mesh|undefined;
  for(const node of doc.getRoot().listNodes()){
    const name=node.getName();
    if(!/_floorwood$|_plants$|_focal_(leaf|leafdark|bark|moss)$/.test(name))continue;
    for(const p of node.getMesh()!.listPrimitives()){
      const geom=new BufferGeometry();
      geom.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      geom.setIndex(new BufferAttribute(p.getIndices()!.getArray()!,1));
      const obj=new Mesh(geom);
      new Matrix4().fromArray(node.getWorldMatrix()).decompose(obj.position,obj.quaternion,obj.scale);
      obj.name=name;
      if(name.endsWith('_floorwood'))floor=obj;
      else beds.push(obj);
      room.add(obj);
    }
  }
  return {room,beds,floor};
}

describe('ground cover at the threshold',()=>{
  for(const id of ['yihongyuan','qiushuangzhai','hengwuyuan']){
    it.each(['places','places-low'])('keeps plants outside the '+id+' floor in %s',async folder=>{
      const {room,beds,floor}=await loadBeds(folder+'/'+id);
      expect(floor).toBeDefined();
      expect(beds.length).toBeGreaterThan(0);
      room.updateMatrixWorld(true);
      const rect=new Box3().setFromObject(floor!),v=new Vector3();
      rect.min.y=-10;rect.max.y+=.61;
      const count=()=>{
        let outside=0,inside=0;
        for(const bed of beds){
          const p=bed.geometry.getAttribute('position'),ix=bed.geometry.index!;
          for(let i=0;i<ix.count;i+=3){
            let intrudes=false;
            for(let j=0;j<3;j++){
              v.fromBufferAttribute(p,ix.getX(i+j)).applyMatrix4(bed.matrixWorld);
              if(rect.containsPoint(v))intrudes=true;
            }
            if(intrudes)inside++;
            else outside++;
          }
        }
        return {outside,inside};
      };
      const before=count();
      expect(before.outside).toBeGreaterThan(40);
      trimGarden(room,id);
      expect(count()).toEqual({outside:before.outside,inside:0});
      const indices=beds.map(b=>b.geometry.index);
      trimGarden(room.clone(),id);
      beds.forEach((b,i)=>expect(b.geometry.index).toBe(indices[i]));
      if(id==='yihongyuan'){
        const high=folder==='places';
        const core=await loadBeds(folder+'/fast/'+id),plants=await loadBeds(folder+'/fast/'+id+'-finish');
        expect(core.floor).toBeDefined();
        expect(plants.floor).toBeUndefined();
        expect(core.beds.length).toBe(high?0:beds.length);
        expect(plants.beds.length).toBe(high?beds.length:0);
        expect(before.inside).toBe(high?7063:2250);
        for(const part of [core,plants]){
          trimGarden(part.room,id);
          for(const mesh of part.beds){
            const reference=beds.find(o=>o.name===mesh.name)!;
            expect(mesh.geometry.index!.array).toEqual(reference.geometry.index!.array);
          }
        }
        beds.push(...plants.beds,...core.beds,core.floor!);
      }
      for(const o of [...beds,floor!]){
        o.geometry.dispose();
        if(!Array.isArray(o.material))o.material.dispose();
      }
    });
  }
});
