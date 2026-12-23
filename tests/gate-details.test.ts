import {createRequire} from 'node:module';
import {describe,expect,it} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,DoubleSide,Matrix4,PerspectiveCamera,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import source from '../public/scene-manifest.json';
import {placements,model} from '../config/urban-instances-fast.json';
import type {Manifest} from '../src/data/types';
import {dailyFrame,dailyStop} from '../src/scene/dailySchedule';
import {lensFov} from '../src/scene/cameraFraming';
import {gateGeometry} from '../src/scene/gateGeometry';

const manifest=source as unknown as Manifest;
const place=manifest.places.find(p=>p.id==='daguanyuan_gate')!;
const origin=new Vector3(...place.position);
const views=[[1048,623],[360,680],[390,300]];

function dayCamera(width:number,height:number){
  const fov=lensFov(width,height);
  const pose=dailyFrame(manifest,place.id,width,height,fov,'day')!;
  const camera=new PerspectiveCamera(fov,width/height,.08,2400);
  camera.position.fromArray(pose.position).sub(origin);
  camera.lookAt(new Vector3(...pose.target).sub(origin));
  camera.updateMatrixWorld();
  return camera;
}

// Decode the same plaster, stone, roof and south paving prototypes and apply
// the same transform order as UrbanContext. Coordinates below are gate-local.
async function urbanSurfaces(){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const scene=(await io.read('public/'+model)).getRoot();
  const surfaces=new Map<string,MeshBVH>();
  for(const node of scene.listNodes()){
    const kind=node.getExtras().urbanPrototype;
    if(kind!=='wall'&&kind!=='paving')continue;
    const row=placements[kind].find(([x,,z])=>x===origin.x&&z>origin.z)!;
    const [x,y,z,turn,sx,sy,sz]=row;
    for(const p of node.getMesh()!.listPrimitives()){
      const geometry=new BufferGeometry();
      geometry.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
      geometry.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
      geometry.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
      geometry.scale(sx,sy,sz).rotateY(turn).translate(x-origin.x,y-origin.y,z-origin.z);
      surfaces.set(String(p.getMaterial()!.getExtras().urbanRole),new MeshBVH(geometry));
    }
  }
  return surfaces;
}

describe('大观园入口照壁',()=>{
  it('seats the relief and the pots against the actual screen and forecourt',async()=>{
    const surfaces=await urbanSurfaces();
    const camera=dayCamera(1048,623);
    const ray=(v:number)=>new Ray(camera.position,new Vector3(2*520/1048-1,1-2*v/623,.5)
      .unproject(camera).sub(camera.position).normalize());
    const surface=(key:string,r:Ray)=>surfaces.get(key)!.raycastFirst(r,DoubleSide)!.point;
    expect(surface('roof',ray(80)).z).toBeCloseTo(28.45,3);
    expect(surface('plaster',ray(140)).z).toBeCloseTo(28.55,3);
    expect(surface('stone',ray(250)).z).toBeCloseTo(28.5,3);
    for(const low of [true,false]){
      const {geometry}=gateGeometry(low);
      const detail=new MeshBVH(geometry);
      const ahead=(x:number,y:number)=>new Ray(new Vector3(x,y,20),new Vector3(0,0,1));
      const panel=ahead(0,4.75);
      // The support is set behind the original plaster. The carved landscape
      // and setting sun project just a few centimetres in front.
      expect(detail.raycastFirst(panel,DoubleSide)!.point.z-surface('plaster',panel).z).toBeCloseTo(.022,3);
      for(const r of [ahead(-2.46,4.02),ahead(-3,1.29),ahead(3.6,2.64)]){
        const depth=surface('plaster',r).z-detail.raycastFirst(r,DoubleSide)!.point.z;
        expect(depth).toBeGreaterThan(.025);
        expect(depth).toBeLessThan(.27);
      }
      for(const x of [-4.65,4.65]){
        const up=new Ray(new Vector3(x,-1,13.2),new Vector3(0,1,0));
        const down=new Ray(new Vector3(x,1,13.2),new Vector3(0,-1,0));
        expect(detail.raycastFirst(up,DoubleSide)!.point.y).toBeCloseTo(surface('paving',down).y,4);
      }
      const ridge=detail.raycastFirst(new Ray(new Vector3(0,9,29),new Vector3(0,-1,0)),DoubleSide)!;
      expect(ridge.point.y).toBeGreaterThan(6.8);
    }
  });

  it.each([true,false])('keeps both actors visible and the central walk open, low=%s',low=>{
    const {geometry}=gateGeometry(low);
    const bvh=new MeshBVH(geometry);
    const stop=dailyStop(place.id,'day')!;
    const points=Array.from({length:21},(_,i)=>new Vector3(...stop.start).lerp(new Vector3(...stop.end),i/20));
    points.push(new Vector3(...stop.companion!));
    for(const [w,h] of views){
      const camera=dayCamera(w,h);
      for(const point of points)for(const height of [.06,.8,1.42,1.91])for(const edge of [-.26,0,.26]){
        const target=point.clone().add(new Vector3(edge*Math.cos(stop.angle),height,-edge*Math.sin(stop.angle)));
        const ray=new Ray(camera.position,target.clone().sub(camera.position).normalize());
        expect(bvh.raycastFirst(ray,DoubleSide,0,target.distanceTo(camera.position))).toBeNull();
      }
      const sun=new Vector3(-2.46,4.026,28.51).project(camera);
      expect(Math.abs(sun.x)).toBeLessThan(.26);
      expect(Math.abs(sun.y)).toBeLessThan(.95);
    }
    // Every triangle in the forecourt stays on its own side of the walk.
    const p=geometry.getAttribute('position'),faces=geometry.index!;
    let gap=Infinity;
    for(let i=0;i<faces.count;i+=3){
      const a=faces.getX(i);
      if(p.getZ(a)>27)continue;
      const side=Math.sign(p.getX(a));
      for(let j=0;j<3;j++)gap=Math.min(gap,side*p.getX(faces.getX(i+j)));
    }
    expect(gap).toBeGreaterThan(2.5);
  });

  it.each([true,false])('uses one bounded, valid indexed batch including autumn blossoms, low=%s',low=>{
    const {geometry,evergreen}=gateGeometry(low);
    expect(geometry.groups).toHaveLength(0);
    expect(Object.keys(geometry.attributes).sort()).toEqual(['color','normal','position']);
    expect(geometry.index!.array).toBeInstanceOf(Uint16Array);
    expect(evergreen%3).toBe(0);
    expect(evergreen).toBeLessThan(geometry.index!.count);
    expect(geometry.index!.count/3).toBeLessThan(low?10000:40000);
    const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),normal=new Vector3();
    expect(p.count).toBe(geometry.getAttribute('color').count);
    expect(p.array.every(Number.isFinite)).toBe(true);
    let min=1;
    for(let i=0;i<p.count;i++)min=Math.min(min,normal.fromBufferAttribute(n,i).length());
    expect(min).toBeGreaterThan(.999);
  });
});
