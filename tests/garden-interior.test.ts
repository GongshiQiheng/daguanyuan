import {readFileSync} from 'node:fs';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it,vi} from 'vitest';
import {shots} from '../data/canon/garden-shots.json';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {interiorSetting} from '../src/scene/interiorSets';
import {placementFor} from '../src/scene/sitePlacements';
import {palm,readActor} from './performerFixture';

const rooms=['xiaoxiangguan','yihongyuan','qiushuangzhai','longcuian','daoxiangcun','hengwuyuan'];
function build(place:string,night:boolean){
  const setting=interiorSetting(place,night)!;
  const meshes=setting.root.children as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial|T.MeshStandardMaterial>[];
  const paper=meshes.find(m=>m.name==='interior-paper')!;
  const atlas=paper.material.map as T.DataTexture;
  return {...setting,meshes,paper,atlas};
}

describe('interior performance dressing',()=>{
  it('uses three passes, one local paper atlas and no actor lights or shadow draws',()=>{
    expect(interiorSetting('unknown',true)).toBeNull();
    for(const place of rooms){
      const {meshes,dispose,atlas}=build(place,place!=='qiushuangzhai');
      expect(meshes).toHaveLength(3);
      expect(meshes.filter(m=>m.material.map)).toHaveLength(1);
      expect(atlas).toBeInstanceOf(T.DataTexture);
      expect(atlas.image.data.byteLength).toBeLessThanOrEqual(512*256*4);
      const released=[vi.spyOn(atlas,'dispose')];
      let tris=0;
      for(const {geometry,material,castShadow} of meshes){
        expect(castShadow).toBe(false);
        expect(material.side).toBe(T.FrontSide);
        for(const attr of Object.values(geometry.attributes))expect(attr.array.every(Number.isFinite)).toBe(true);
        tris+=(geometry.index??geometry.attributes.position).count/3;
        released.push(vi.spyOn(geometry,'dispose'),vi.spyOn(material,'dispose'));
      }
      expect(tris).toBeLessThan(8000);
      dispose();
      for(const spy of released)expect(spy).toHaveBeenCalledOnce();
    }
  });

  it('keeps the silk behind both tiers of original lattice, warmer and dimmer by night',()=>{
    const day=build('xiaoxiangguan',false),dark=build('xiaoxiangguan',true);
    const sample=(map:T.DataTexture,x:number,y:number)=>(map.image.data as Uint8Array)[4*(y*map.image.width+x)];
    expect(sample(dark.atlas,128,128)).toBeLessThan(sample(day.atlas,128,128));
    expect(sample(dark.atlas,128,128)).toBeGreaterThan(sample(dark.atlas,34,128));
    const ray=new T.Ray(new T.Vector3(0,2.425,-8),new T.Vector3(0,0,-1));
    const z=new MeshBVH(day.paper.geometry).raycastFirst(ray)!.point.z;
    expect(z).toBeGreaterThan(-10.158);
    expect(z).toBeLessThan(-10.067);
    day.dispose();dark.dispose();
  });

  it('keeps all four rooms clear for faces, hands and steps in each indoor shot',()=>{
    const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
    const available=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
    let total=0;
    for(const place of rooms){
      const setting=build(place,place!=='qiushuangzhai');
      const surfaces=setting.meshes.map(m=>new MeshBVH(m.geometry));
      const cuts=shots.filter(s=>s.placeId===place&&placementFor(s).indoor);
      expect(cuts.length).toBeGreaterThan(0);
      for(const shot of cuts){
        const {eye,base,yaw}=placementFor(shot);
        const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
        const camera=new T.Vector3(...eye);
        const scene=data.scenes.find(s=>s.id===shot.sceneId)!;
        const beat=scene.beats.find(b=>b.id===shot.beatId)!;
        const plan=stagePlan(scene,beat,available,false)!;
        for(const a of plan.visible){
          const {root,rig}=readActor(a.id,costume(scene,beat.id,a.id));
          const label=plan.id+' '+a.id;
          for(let i=0;i<=20;i++){
            poseActor(rig,root,plan,a,i/20,false,actorPhase(a.id),null,null);
            root.updateMatrixWorld(true);
            const head=rig.head.localToWorld(new T.Vector3(0,.052,.019));
            const foot=root.position.clone().add(new T.Vector3(0,.051,0));
            for(const point of [head,palm(rig,'left'),palm(rig,'right'),foot]){
              point.applyMatrix4(anchor);
              const delta=point.clone().sub(camera),length=delta.length();
              const sight=new T.Ray(camera,delta.normalize());
              const sphere=new T.Sphere(point,point===head?.144:.048);
              expect(surfaces.some(g=>g.raycastFirst(sight,T.DoubleSide,0,length)||g.intersectsSphere(sphere)),label).toBe(false);
            }
          }
        }
        total++;
      }
      setting.dispose();
    }
    expect(total).toBeGreaterThanOrEqual(28);
  });
});
