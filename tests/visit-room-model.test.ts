import {describe,expect,it,vi} from 'vitest';
import {DoubleSide,PerspectiveCamera,Ray,ShaderLib,Vector3,type WebGLRenderer} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {bowlHeight,bowlRadius,teaAt,teaTable,visitCamera} from '../src/repertory/visitTea';
import {surface,teaBoard} from '../src/scene/visitRoomBatch';
import {visitRoom} from '../src/scene/visitRoomModel';

const down=new Vector3(0,-1,0);
describe.each([true,false])('chapter 77 · the outer room (low %s)',low=>{
  it('keeps the floor, bedding, stove, slanted light and papered windows in one released batch',()=>{
    const {mesh,dispose}=visitRoom(low);
    const {material,geometry:g}=mesh;
    expect(mesh.castShadow).toBe(false);
    expect(material.map).toBeNull();
    expect(material.transparent).toBe(false);
    expect(g.groups).toHaveLength(0);
    expect(g.index!.count/3).toBeLessThan(low?7200:14700);
    expect(g.index!.array.BYTES_PER_ELEMENT).toBe(2);
    expect(g.index!.array.every(i=>i<g.attributes.position.count)).toBe(true);
    let bytes=g.index!.array.byteLength;
    for(const a of Object.values(g.attributes)){
      expect(a.count).toBe(g.attributes.position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
      bytes+=a.array.byteLength;
    }
    expect(bytes).toBeLessThan((low?.286:.47)*1048576);
    expect(new Set(g.attributes.visitKind.array)).toEqual(new Set(Object.values(surface)));
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader as any,{} as WebGLRenderer);
    expect(shader.vertexShader).toContain('attribute float visitKind;');
    expect(shader.fragmentShader).toContain('float visitSun(');
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance+=visitBounce;');
    const a=vi.spyOn(g,'dispose'),b=vi.spyOn(material,'dispose');
    dispose();
    expect(a).toHaveBeenCalledOnce();expect(b).toHaveBeenCalledOnce();
  });

  it('supports both sitters, the hand resting on the pillow, the kettle and both bowl positions',()=>{
    const {mesh,dispose}=visitRoom(low),tree=new MeshBVH(mesh.geometry);
    const highest=(x:number,z:number)=>{
      const hit=tree.raycastFirst(new Ray(new Vector3(x,1.4,z),down),DoubleSide)!;
      return {height:hit.point.y,kind:mesh.geometry.attributes.visitKind.getX(hit.face!.a)};
    };
    expect(highest(-.43,0).height).toBeCloseTo(.48,5);
    expect(highest(.43,.08).height).toBeCloseTo(.48,5);
    expect(highest(-.75,-.003).height).toBeCloseTo(.607,2);
    const {pot}=teaAt('ask',0);
    expect(pot[0]).toBeCloseTo(teaBoard.matX,5);
    expect(pot[2]).toBeCloseTo(teaBoard.matZ,5);
    expect(highest(pot[0],pot[2]).height).toBeCloseTo(teaTable,5);
    for(const key of ['pour','trust']){
      const {bowl}=teaAt(key,0);
      for(let i=0;i<16;i++){
        const t=i*Math.PI/8;
        const floor=highest(bowl[0]+bowlRadius*Math.cos(t),bowl[2]+bowlRadius*Math.sin(t));
        expect(floor.kind).toBe(key==='pour'?surface.table:surface.reed);
        expect(floor.height).toBeCloseTo(bowl[1]-bowlHeight,5);
      }
    }
    dispose();
  });

  it('backs every camera with solid scenery, including the corners in portrait and landscape',()=>{
    const {mesh,dispose}=visitRoom(low),tree=new MeshBVH(mesh.geometry);
    for(const beat of ['ask','pour','sip','trust'])for(const t of [0,.18,.478,.79,1]){
      for(const ratio of [390/844,1440/846,21/9]){
        const {eye,aim,fov}=visitCamera(beat,t,ratio);
        const camera=new PerspectiveCamera(fov,ratio,.02,15);
        camera.position.set(...eye);camera.lookAt(...aim);camera.updateMatrixWorld();
        for(const x of [-1,-.5,0,.5,1])for(const y of [-1,0,1]){
          const axis=new Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize();
          const ray=new Ray(camera.position,axis);
          expect(tree.raycastFirst(ray,DoubleSide,.03,9)).not.toBeNull();
        }
        const axis=new Vector3(...aim).sub(camera.position),d=axis.length();
        expect(tree.raycastFirst(new Ray(camera.position,axis.normalize()),DoubleSide,0,d)).toBeNull();
      }
    }
    dispose();
  });
});
