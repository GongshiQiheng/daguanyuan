import {DoubleSide,Ray,Vector3,type Vector3Tuple} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it,vi} from 'vitest';
import {witnessPoints,witnessTable} from '../src/scene/nightWitnessMarks';
import {nightWitness} from '../src/scene/nightWitnessModel';
import {surface} from '../src/scene/visitRoomBatch';

describe.each([true,false])('第七十四回 · 灯下问心 (low %s)',low=>{
  it('renders three clues and their shadows in two disposable static batches',()=>{
    const {root,items,soft,dispose}=nightWitness(low);
    expect(root.children).toEqual([items,soft]);
    let bytes=0,triangles=0;
    const releases=[items,soft].flatMap(({material,geometry,castShadow})=>{
      expect(castShadow).toBe(false);
      expect(material.map).toBeNull();
      expect(geometry.groups).toHaveLength(0);
      const n=geometry.attributes.position.count;
      for(const attribute of Object.values(geometry.attributes)){
        expect(attribute.count).toBe(n);
        expect(attribute.array.every(Number.isFinite)).toBe(true);
        bytes+=attribute.array.byteLength;
      }
      if(geometry.index){
        expect(geometry.index.array.BYTES_PER_ELEMENT).toBe(2);
        expect(geometry.index.array.every(i=>i<n)).toBe(true);
        bytes+=geometry.index.array.byteLength;
      }
      triangles+=(geometry.index?.count??n)/3;
      return [vi.spyOn(material,'dispose'),vi.spyOn(geometry,'dispose')];
    });
    expect(triangles).toBeLessThan(low?16200:24600);
    expect(bytes).toBeLessThan((low?.5:.72)*1048576);
    expect(items.material.transparent).toBe(false);
    expect(soft.material.depthWrite).toBe(false);
    expect(soft.material.forceSinglePass).toBe(true);
    items.geometry.computeBoundingBox();
    const {min,max}=items.geometry.boundingBox!;
    expect(min.y).toBeCloseTo(0,5);
    expect(min.z).toBeGreaterThan(.11);
    expect(max.y).toBeLessThan(.92);
    dispose();
    for(const release of releases)expect(release).toHaveBeenCalledOnce();
  });

  it('keeps the open chest, hollow shoes and liquid surface visible at close range',()=>{
    const {items,dispose}=nightWitness(low);
    const g=items.geometry,tree=new MeshBVH(g);
    const hit=(eye:Vector3Tuple,point:Vector3Tuple)=>{
      const start=new Vector3(...eye),dir=new Vector3(...point).sub(start).normalize();
      const first=tree.raycastFirst(new Ray(start,dir),DoubleSide)!;
      return {point:first.point,kind:g.attributes.visitKind.getX(first.face!.a)};
    };
    const down=(x:number,z:number)=>hit([x,1,z],[x,0,z]);
    const box=hit([.045,1.05,1.819],witnessPoints.box);
    expect(box.kind).toBe(surface.quilt);
    expect(box.point.y).toBeGreaterThan(.56);
    expect(down(-.273,.706).point.y-down(-.273,.233).point.y).toBeGreaterThan(.1);
    for(const x of [-.634,.164]){
      expect(hit([x,.398,1.22],[x,.398,.45]).kind).toBe(surface.brick);
    }
    const [cx,cy,cz]=witnessPoints.cup;
    const tea=hit([-1.037,.854,1.265],[cx,cy,cz]);
    expect(tea.kind).toBe(surface.clay);
    expect(tea.point.y).toBeCloseTo(cy,4);
    expect(down(cx+.086,cz).kind).toBe(surface.reed);
    expect(down(cx+.086,cz).point.y).toBeGreaterThan(witnessTable.y);
    expect(hit([-1.183,.68,1.1],[-1.183,.68,.56]).kind).toBe(surface.paper);
    const [middle]=witnessPoints.shoes;
    for(const x of [middle-.055,middle+.055]){
      const toe=hit([.674,.392,1.296],[x,.038,.93]);
      expect(toe.kind).toBe(surface.linen);
      expect(toe.point.y).toBeGreaterThan(.033);
      expect(down(x,.901).point.y-down(x,.823).point.y).toBeGreaterThan(.032);
    }
    // Preserve the original floor in the gap and leave both faces clear.
    expect(tree.raycastFirst(new Ray(new Vector3(middle,.2,.857),new Vector3(0,-1,0)),DoubleSide)).toBeNull();
    for(const x of [-.49,.49]){
      const eye=new Vector3(-.16,1.67,3.852),face=new Vector3(x,1.48,-.25);
      expect(tree.raycastFirst(new Ray(eye,face.sub(eye).normalize()),DoubleSide)).toBeNull();
    }
    dispose();
  });
});
