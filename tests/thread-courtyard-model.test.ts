import {DoubleSide,PerspectiveCamera,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it,vi} from 'vitest';
import {applyLens} from '../src/scene/cameraFraming';
import {threadFrame,type ThreadMarks} from '../src/scene/threadExchange';
import {threadCourtyard} from '../src/scene/threadCourtyardModel';
import {surface} from '../src/scene/visitRoomBatch';

const marks:ThreadMarks={
  baoyu:{position:[-1.29,0,.8],yaw:.96},daiyu:{position:[0,0,.46],yaw:0},baochai:{position:[1.29,0,.8],yaw:-.96},
};
describe.each([true,false])('散社以后 · 秋爽斋 (low %s)',low=>{
  it('fits the stonework, desk and planting in two static batches and releases both',()=>{
    const {root,objects,dispose}=threadCourtyard(low);
    expect(root.children).toHaveLength(2);
    let bytes=0,triangles=0;
    const release=objects.flatMap(({castShadow,material,geometry:g})=>{
      expect(castShadow).toBe(false);
      expect(material.map).toBeNull();
      expect(material.transparent).toBe(false);
      expect(g.groups).toHaveLength(0);
      expect(g.index!.array.BYTES_PER_ELEMENT).toBe(2);
      expect(g.index!.array.every(i=>i<g.attributes.position.count)).toBe(true);
      // The continuous landing alone reaches past the performers.
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++)if(pos.getZ(i)>-.2){
        expect(g.attributes.visitKind.getX(i)).toBe(surface.floor);
        expect(pos.getY(i)).toBeLessThan(.012);
      }
      triangles+=g.index!.count/3;
      bytes+=g.index!.array.byteLength;
      for(const a of Object.values(g.attributes)){
        expect(a.count).toBe(g.attributes.position.count);
        expect(a.array.every(Number.isFinite)).toBe(true);
        bytes+=a.array.byteLength;
      }
      return [vi.spyOn(g,'dispose'),vi.spyOn(material,'dispose')];
    });
    expect(triangles).toBeLessThan(low?8400:12000);
    expect(bytes).toBeLessThan((low?.37:.49)*1048576);
    dispose();
    for(const spy of release)expect(spy).toHaveBeenCalledOnce();
  });

  it('keeps the open moon gate, writing surface and vase in their corresponding bays',()=>{
    const {objects,dispose}=threadCourtyard(low);
    const g=objects[0].geometry,tree=new MeshBVH(g);
    const towardHall=new Vector3(0,0,-1);
    const sight=(x:number,y:number)=>tree.raycastFirst(new Ray(new Vector3(x,y,0),towardHall),DoubleSide);
    const kind=(x:number,y:number)=>g.attributes.visitKind.getX(sight(x,y)!.face!.a);
    expect(kind(0,3.34)).toBe(surface.brick);
    expect(kind(1.83,1.53)).toBe(surface.brick);
    for(const x of [-.318,0,.318])for(const y of [.16,.77,1.55,2.27])expect(sight(x,y)).toBeNull();
    const down=new Vector3(0,-1,0);
    const top=(x:number,z:number)=>tree.raycastFirst(new Ray(new Vector3(x,1.5,z),down),DoubleSide)!;
    const paper=top(.785,-1.229);
    expect(g.attributes.visitKind.getX(paper.face!.a)).toBe(surface.paper);
    expect(paper.point.y).toBeCloseTo(.811,2);
    expect(top(.48,-1.09).point.y).toBeCloseTo(.797,4);
    expect(top(-.93,-1.54).point.y).toBeCloseTo(.69,4);
    for(const x of [-2.1,-1.29,-.63,0,.63,1.29,2.1])for(const z of [-.21,.46,.8,1.63,2.45]){
      const ground=tree.raycastFirst(new Ray(new Vector3(x,.09,z),down),DoubleSide)!;
      expect(ground.point.y).toBeCloseTo(.005,4);
    }
    dispose();
  });

  it('does not intersect the three performers in the wide or narrow conversation views',()=>{
    const {objects,dispose}=threadCourtyard(low);
    const trees=objects.map(m=>new MeshBVH(m.geometry));
    for(const [w,h,top,bottom] of [[1280,720,85,155],[390,844,96,338],[879,773,84,233],[390,307,60,78]]){
      const camera=new PerspectiveCamera();
      applyLens(camera,w,h,'character');
      const frame=threadFrame(marks,w,h,camera.fov,{top,bottom});
      const eye=new Vector3(...frame.position);
      for(const {position:[x,y,z]} of Object.values(marks)){
        for(const dx of [-.3,0,.3])for(const dy of [.02,.98,1.63,1.82]){
          const delta=new Vector3(x+dx,y+dy,z-.24).sub(eye),d=delta.length();
          const ray=new Ray(eye,delta.normalize());
          for(const tree of trees)expect(tree.raycastFirst(ray,DoubleSide,0,d)).toBeNull();
        }
      }
    }
    dispose();
  });
});
