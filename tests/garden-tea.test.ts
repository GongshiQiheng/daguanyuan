import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {MeshBVH} from 'three-mesh-bvh';
import * as T from 'three';
import {lampCenter,teaSetting} from '../src/scene/teaVessels';
import {placementFor,siteFrame} from '../src/scene/sitePlacements';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';
import {shots} from '../data/canon/garden-shots.json';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
const places:ScenePlace[]=JSON.parse(readFileSync('public/scene-manifest.json','utf8')).places;
const beats=['037.plan-chrysanthemum','038.crab-feast','041.revisit'].map(code=>
  shots.find(s=>s.sceneId==='original80.'+code&&s.beatId==='moment')!);
const meshList=(root:T.Group)=>root.children.filter((o):o is T.Mesh<T.BufferGeometry,T.Material>=>o instanceof T.Mesh);
const down=new T.Vector3(0,-1,0);

describe('courtyard table miniatures',()=>{
  it('merges surfaces, shares the lamp anchor without creating lights, and disposes every local resource',()=>{
    expect(teaSetting('unrelated')).toBeNull();
    for(const {placeId} of beats){
      const setting=teaSetting(placeId)!;
      const meshes=meshList(setting.root);
      expect(meshes.length).toBeLessThanOrEqual(4);
      expect(setting.root.children).toHaveLength(meshes.length);
      let faces=0;
      const releases=meshes.flatMap(({geometry,material})=>{
        faces+=(geometry.index??geometry.attributes.position).count/3;
        expect(geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
        return [vi.spyOn(geometry,'dispose'),vi.spyOn(material,'dispose')];
      });
      expect(faces).toBeLessThan(9500);
      if(placeId==='hengwuyuan')expect(setting.root.getObjectByName('silk-lantern')?.position.toArray()).toEqual(lampCenter);
      setting.dispose();
      for(const dispose of releases)expect(dispose).toHaveBeenCalledOnce();
    }
  });

  it('reconstructs the same steam on backward seek, without moving the crockery',()=>{
    const setting=teaSetting('ouxiangxie')!;
    const positions=(name:string)=>(setting.root.getObjectByName(name) as T.Mesh).geometry.attributes.position.array.slice();
    const pottery=positions('tea-vessels');
    setting.update!(.36);
    const plume=positions('tea-vapour');
    setting.update!(.82);
    expect(positions('tea-vapour')).not.toEqual(plume);
    setting.update!(.36);
    expect(positions('tea-vapour')).toEqual(plume);
    expect(positions('tea-vessels')).toEqual(pottery);
    setting.dispose();
  });

  it('keeps both faces and hands clear at the real camera and the vessels inside portrait and wide frames',()=>{
    for(const shot of beats){
      const place=places.find(p=>p.id===shot.placeId)!;
      const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
      const p=stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,true)!;
      const {base,yaw,eye}=placementFor(shot),anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
      const origin=new T.Vector3(...eye).applyMatrix4(anchor.clone().invert());
      const setting=teaSetting(shot.placeId)!;
      setting.root.updateMatrixWorld(true);
      const solid=meshList(setting.root).filter(o=>!o.material.transparent);
      for(const a of p.visible){
        const {rig,root}=readActor(a.id,costume(scene,p.beat.id,a.id));
        for(let j=0;j<=30;j++){
          poseActor(rig,root,p,a,j/30,false,actorPhase(a.id),null,null);
          root.updateMatrixWorld(true);
          for(const point of [palm(rig,'left'),palm(rig,'right'),rig.head.localToWorld(new T.Vector3(0,.057,.01))]){
            const dir=point.clone().sub(origin);
            const ray=new T.Raycaster(origin,dir.clone().normalize(),0,dir.length()-.01);
            expect(ray.intersectObjects(solid,false),p.id+' '+a.id+' at '+j).toHaveLength(0);
          }
        }
      }
      for(const [w,h] of [[360,800],[1440,900]]){
        const frame=siteFrame(place,shot,w,h);
        const camera=new T.PerspectiveCamera(frame.vertical,w/h,.08,2400);
        camera.position.fromArray(frame.position);camera.lookAt(...frame.target);camera.updateMatrixWorld();
        const pos=(setting.root.getObjectByName('tea-vessels') as T.Mesh).geometry.attributes.position;
        const point=new T.Vector3(),offset=new T.Vector3(...place.position);
        let extent=0;
        for(let i=0;i<pos.count;i++){
          point.fromBufferAttribute(pos,i).applyMatrix4(anchor).add(offset).project(camera);
          extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
        }
        expect(extent,shot.placeId).toBeLessThan(.94);
      }
      setting.dispose();
    }
  });

  it('plants every leg on both delivered surfaces and clears nearby furniture and rails',async()=>{
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    async function readMeshes(path:string,onlyEarth=false){
      const result:MeshBVH[]=[];
      for(const n of (await io.read('public/'+path)).getRoot().listNodes()){
        for(const primitive of n.getMesh()?.listPrimitives()??[]){
          if(onlyEarth&&primitive.getMaterial()?.getName()!=='earth')continue;
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!.slice(),3));
          if(primitive.getIndices())g.setIndex(new T.BufferAttribute(primitive.getIndices()!.getArray()!.slice(),1));
          g.applyMatrix4(new T.Matrix4().fromArray(n.getWorldMatrix()));
          result.push(new MeshBVH(g));
        }
      }
      return result;
    }
    const earth=await readMeshes('models/overview-fast.glb',true);
    for(const shot of beats){
      const place=places.find(p=>p.id===shot.placeId)!;
      const {base,yaw}=placementFor(shot),anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
      const setting=teaSetting(place.id)!;
      setting.root.updateMatrixWorld(true);
      const p=(setting.root.getObjectByName('tea-joinery') as T.Mesh).geometry.attributes.position;
      const feet:T.Vector3[]=[];
      for(let i=0;i<p.count;i++){
        const v=new T.Vector3().fromBufferAttribute(p,i);
        if(v.y<.007&&!feet.some(f=>f.distanceTo(v)<.08))feet.push(v);
      }
      expect(feet).toHaveLength(place.id==='ouxiangxie'?8:4);
      for(const path of [place.model,place.mobileModel!]){
        const ground=await readMeshes(path);
        for(const foot of feet){
          const local=foot.clone().applyMatrix4(anchor).addScaledVector(down,-.009);
          const courtyard=new T.Ray(local,down),garden=new T.Ray(local.clone().add(new T.Vector3(...place.position)),down);
          expect(ground.some(m=>m.raycastFirst(courtyard,T.DoubleSide,0,.017))||
            earth.some(m=>m.raycastFirst(garden,T.DoubleSide,0,.017)),path+' '+local.toArray()).toBe(true);
        }
        for(const m of meshList(setting.root).filter(o=>!o.material.transparent)){
          const at=anchor.clone().multiply(m.matrixWorld);
          // MeshBVH's narrow-phase intersection needs indexed triangles.
          m.geometry.boundsTree??=new MeshBVH(m.geometry);
          // Ignore only millimetres of embedded leg at the authored floor.
          at.elements[13]+=.009;
          expect(ground.some(g=>g.intersectsGeometry(m.geometry,at)),path+' '+m.name).toBe(false);
        }
      }
      setting.dispose();
    }
  });
});
