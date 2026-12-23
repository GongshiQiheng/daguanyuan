import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {MeshBVH} from 'three-mesh-bvh';
import * as T from 'three';
import type {Repertory} from '../src/repertory/data';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stagePlan} from '../src/repertory/director';
import {costume} from '../src/repertory/staging';
import {placementFor} from '../src/scene/sitePlacements';
import {lodgeSetting} from '../src/scene/lodge';
import {shots} from '../data/canon/garden-shots.json';
import {readActor,palm} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
const plays={
  luxuean:['049.revisit','050.plum','050.quick-verse','050.snow-poem','050.brazier'],
  daoxiangcun:['049.snow-gathering']
};
const build=(placeId:string,compact:boolean)=>{
  const scene=lodgeSetting(placeId,compact)!;
  const objects=scene.root.children.filter((m):m is T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>=>m instanceof T.Mesh);
  return {...scene,objects};
};

describe('winter lodge and farmhouse',()=>{
  it('uses only local geometry, keeps compact detail bounded and releases the yard texture',()=>{
    expect(lodgeSetting('another-place',false)).toBeNull();
    for(const placeId of Object.keys(plays)){
      let high=Infinity;
      for(const compact of [false,true]){
        const scene=build(placeId,compact);
        const released=[];
        let triangles=0;
        expect(scene.objects.length).toBeLessThanOrEqual(3);
        for(const {geometry:g,material:m} of scene.objects){
          triangles+=(g.index??g.attributes.position).count/3;
          for(const key of ['position','normal','color'])expect(g.attributes[key].array.every(Number.isFinite)).toBe(true);
          released.push(vi.spyOn(m,'dispose'),vi.spyOn(g,'dispose'));
          if(m.map){
            expect(m.map).toBeInstanceOf(T.DataTexture);
            released.push(vi.spyOn(m.map,'dispose'));
          }
        }
        expect(triangles).toBeLessThan(compact?21_000:45_000);
        expect(triangles).toBeLessThan(high);
        high=triangles;
        scene.dispose();
        for(const dispose of released)expect(dispose).toHaveBeenCalledOnce();
      }
    }
  });

  it('leaves the shared firebox, desk, branch, cast and contact-shadow volume open in both tiers',()=>{
    for(const compact of [false,true]){
      const scene=build('luxuean',compact);
      const {base,yaw}=placementFor(shots.find(s=>s.sceneId==='original80.050.quick-verse')!);
      const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
      const clear=new T.Box3(new T.Vector3(-1.64,.0057,-1.02),new T.Vector3(2.074,2.313,1.135));
      for(const m of scene.objects)expect(new MeshBVH(m.geometry).intersectsBox(clear,anchor),m.name).toBe(false);
      scene.dispose();
      const yard=build('daoxiangcun',compact);
      const plane=yard.objects.find(o=>o.name==='swept-yard')!;
      plane.geometry.computeBoundingBox();
      expect(plane.geometry.boundingBox!.min.y).toBeGreaterThan(.08);
      expect(plane.geometry.boundingBox!.max.y).toBeLessThan(.086);
      yard.dispose();
    }
  });

  it('keeps the face, both hands and the foot of each winter rig visible through the selected cuts',()=>{
    for(const [placeId,codes] of Object.entries(plays)){
      const primary=shots.find(s=>s.sceneId===(placeId==='luxuean'?'original80.050.quick-verse':'original80.049.snow-gathering'))!;
      const tiers=[build(placeId,false),build(placeId,true)];
      const structures=tiers.flatMap(s=>s.objects.map(m=>new MeshBVH(m.geometry)));
      for(const code of codes){
        const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
        for(const beat of scene.beats){
          const shot=shots.find(s=>s.sceneId===scene.id&&s.beatId===beat.id)??primary;
          const {eye,base,yaw}=placementFor(shot);
          const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
          const p=stagePlan(scene,beat,available,false)!;
          const origin=new T.Vector3(...eye);
          for(const a of p.visible){
            const {root,rig}=readActor(a.id,costume(scene,beat.id,a.id));
            for(let j=0;j<=20;j++){
              poseActor(rig,root,p,a,j/20,false,actorPhase(a.id),null,null);
              root.updateMatrixWorld(true);
              const points=[rig.head.localToWorld(new T.Vector3(0,.057,.01)),palm(rig,'left'),palm(rig,'right'),
                root.position.clone().add(new T.Vector3(0,.04,0))];
              for(const point of points){
                const d=point.applyMatrix4(anchor).sub(origin),length=d.length(),ray=new T.Ray(origin,d.normalize());
                expect(structures.some(g=>g.raycastFirst(ray,T.DoubleSide,0,length-.01)),p.id+' '+a.id).toBe(false);
              }
            }
          }
        }
      }
      for(const s of tiers)s.dispose();
    }
  });
});
