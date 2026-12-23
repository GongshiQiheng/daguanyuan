import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {beforeAll,describe,it,expect,vi} from 'vitest';
import {shots} from '../data/canon/garden-shots.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {canvasZ,pictureFigures,picturePoint,pictureScene,silkCorner,winterPicture} from '../src/repertory/pictureActions';
import {pictureStand} from '../src/repertory/pictureStand';
import {placementFor,siteFrame} from '../src/scene/sitePlacements';
import {readActor} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const place=manifest.places.find(p=>p.id==='nuanxiangwu') as unknown as ScenePlace;
const cuts=shots.filter(s=>[pictureScene,winterPicture].includes(s.sceneId)).map(shot=>{
  const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
  const score=stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,false)!;
  return {shot,score};
});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
beforeAll(async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  io.registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
});

// Recover the moving fingertips from the shipped hand mesh, including
// the artist's grasp shape. The palm anchor alone never touches the silk.
async function fingers(index:number){
  const id=index?'xiangling':'xichun',name=id+(index?'_leftHand':'_rightHand');
  const {root,rig}=readActor(id);
  const hand=Object.assign(root.getObjectByName(name)!,{morphTargetDictionary:{grasp:0},morphTargetInfluences:[0]});
  const file=await io.read('public/models/characters-stream/'+id+'-low.glb');
  const part=file.getRoot().listNodes().find(n=>n.getName()===name)!.getMesh()!.listPrimitives()[0];
  const base=part.getAttribute('POSITION')!,grasp=part.listTargets()[0].getAttribute('POSITION')!;
  const points=Array.from({length:base.getCount()},(_,i)=>({
    rest:v().fromArray(base.getElement(i,[])),curl:v().fromArray(grasp.getElement(i,[])),
  }));
  return (beat:number,t:number)=>{
    const {score}=cuts[beat];
    poseActor(rig,root,score,score.visible[index],t,false,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
    return points.map(p=>p.rest.clone().addScaledVector(p.curl,hand.morphTargetInfluences[0]).applyMatrix4(hand.matrixWorld));
  };
}

describe('the same painting in Nuanxiangwu, chapters 48 and 50',()=>{
  it('lifts the two corners independently and can seek back to the covered silk',()=>{
    const scene=pictureStand(false),cloth=scene.silk!.geometry;
    const corners=cloth.attributes.position,tree=new MeshBVH(cloth);
    const saved=corners.array.slice();
    for(const t of [0,.371,1,.21,.697,.42,.755,0]){
      scene.update(t);tree.refit();
      for(const side of [-1,1]){
        const corner=v().fromBufferAttribute(corners,side===-1?0:64);
        expect(corner.distanceTo(v(...silkCorner(t,side)))).toBeLessThan(.00001);
      }
      if(t===0||t>.744)for(const [x,y] of pictureFigures){
        const ray=new T.Ray(v(x,y,0),v(0,0,-1));
        expect(!!tree.raycastFirst(ray,T.DoubleSide,0,-canvasZ)).toBe(t===0);
      }
    }
    expect(corners.array).toEqual(saved);
    scene.dispose();
  });

  it('holds the hem, releases the hooks and points at both women',async()=>{
    const [left,right]=await Promise.all([fingers(0),fingers(1)]);
    const closest=(points:T.Vector3[],q:T.Vector3)=>Math.min(...points.map(p=>p.distanceTo(q)));
    for(const [i,side] of [-1,1].entries()){
      const at=i?right:left;
      for(const t of [.23,.663,.28,.47,.577,.345]){
        expect(closest(at(0,t),v(...silkCorner(t,side)))).toBeLessThan(.015);
      }
      expect(closest(at(0,1),v(...silkCorner(1,side)))).toBeGreaterThan(.36);
    }
    for(const t of [.652,.23,.36,.556,.65]){
      const points=right(1,t),target=t>.5?1:0;
      expect(closest(points,v(...picturePoint(t)))).toBeLessThan(.014);
      expect(closest(points,v(...pictureFigures[target]))).toBeLessThan(.056);
      expect(closest(points,v(...pictureFigures[1-target]))).toBeGreaterThan(.1);
      expect(Math.min(...points.map(p=>p.z))).toBeGreaterThan(canvasZ+.004);
    }
  });

  it('uses one floor on both building tiers and takes the silk away in winter',async()=>{
    expect(cuts.map(c=>c.shot.beatId)).toEqual(['uncover','recognize','tease','ask','enter']);
    const {base,yaw}=placementFor(cuts[0].shot);
    const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
    for(const {shot} of cuts){
      expect(shot.placeId).toBe(place.id);
      expect(placementFor(shot)).toMatchObject({base,yaw,night:false,indoor:true,season:shot.chapter===50?'winter':'autumn'});
    }
    const full=pictureStand(false),empty=pictureStand(true);
    expect(empty.art).toBeNull();expect(empty.silk).toBeUndefined();
    expect(full.root.children).toHaveLength(3);expect(empty.root.children).toHaveLength(1);
    const frames=[full,empty].map(frame=>new MeshBVH(frame.stand.geometry));
    for(const folder of ['places','places-low']){
      const doc=await io.read('public/models/'+folder+'/nuanxiangwu.glb');
      const floors:MeshBVH[]=[];
      for(const node of doc.getRoot().listNodes())for(const p of node.getMesh()?.listPrimitives()??[]){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
        if(p.getIndices())g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!,1));
        g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
        const surface=new MeshBVH(g);
        if(p.getMaterial()?.getName()==='floorwood')floors.push(surface);
        else for(const frame of frames)expect(!!surface.intersectsGeometry(frame.geometry,anchor)).toBe(false);
      }
      for(const x of [-.731,.731])for(const z of [-1.243,-.796]){
        const foot=v(x,0,z).applyMatrix4(anchor);
        const ray=new T.Ray(foot.clone().add(v(0,.05)),v(0,-1));
        expect(floors.some(g=>(g.raycastFirst(ray,T.DoubleSide)?.point.distanceTo(foot)??Infinity)<.002)).toBe(true);
      }
    }
    for(const frame of [full,empty]){
      const parts=frame.root.children as T.Mesh<T.BufferGeometry,T.Material>[];
      expect(parts.reduce((n,m)=>n+(m.geometry.index??m.geometry.attributes.position).count/3,0)).toBeLessThan(8000);
      const released=parts.flatMap(m=>[vi.spyOn(m.geometry,'dispose'),vi.spyOn(m.material,'dispose')]);
      frame.dispose();
      for(const dispose of released)expect(dispose).toHaveBeenCalledOnce();
    }
  });

  it('frames the lift, the two faces on silk and the visitor entering the room',()=>{
    for(const {score,shot} of cuts){
      const {base,yaw}=placementFor(shot),anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
      const players=score.visible.map(a=>({a,...readActor(a.id)}));
      for(const t of [0,.225,.389,.39,.451,.533,.676,.874,1]){
        const cast=players.flatMap(({a,rig,root})=>{
          poseActor(rig,root,score,a,t,false,actorPhase(a.id),null,null);
          if(a.id==='wangxifeng')expect(root.visible).toBe(t>=.39);
          return root.visible?[{id:a.id,point:rig.head.localToWorld(v(0,.057,.01))}]:[];
        });
        for(const [w,h] of [[1470,753],[390,844],[1024,768],[360,850]]){
          const {position,target,vertical}=siteFrame(place,shot,w,h,t);
          const frame=viewAt(score,t,w/h,'director');
          const siteCam=new T.PerspectiveCamera(vertical,w/h,.08,100);
          siteCam.position.fromArray(position).sub(v(...place.position));
          siteCam.lookAt(v(...target).sub(v(...place.position)));siteCam.updateMatrixWorld(true);
          expect(v(...position).distanceTo(v(...target))).toBeGreaterThan(1.78);
          const stageCam=new T.PerspectiveCamera(frame.fov,w/h,.08,100);
          stageCam.position.fromArray(frame.eye);stageCam.lookAt(...frame.aim);stageCam.updateMatrixWorld(true);
          for(const cam of [siteCam,stageCam]){
            const project=(p:T.Vector3)=>(cam===siteCam?p.clone().applyMatrix4(anchor):p.clone()).project(cam);
            const close=shot.beatId==='recognize';
            for(const {point,id} of cast){
              const q=project(point);
              if(close&&id!=='xiangling')expect(Math.abs(q.x)).toBeGreaterThan(1.2);
              else expect(Math.max(Math.abs(q.x),Math.abs(q.y)),score.id+' '+id).toBeLessThan(.89);
            }
            if(close)for(const point of pictureFigures)expect(Math.abs(project(v(...point)).x)).toBeLessThan(.4);
          }
        }
      }
    }
  });
});
