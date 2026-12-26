import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Primitive} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {expect,it} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import layout from '../config/garden.layout.json';
import {shots} from '../data/canon/garden-shots.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {craneFlight,hurledStone,stoneRelease,stoneSplash} from '../src/repertory/craneFlight';
import {placementFor,siteFrame} from '../src/scene/sitePlacements';
import {bankRock,bankTrees} from '../src/scene/GardenBanks';
import {finishMaterials} from '../src/scene/materials';
import {courtGarden} from '../src/scene/courtGarden';
import {waterLevel} from '../src/scene/waterGeometry';
import {palm,readActor} from './performerFixture';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

function geometry(p:Primitive){
  const g=new T.BufferGeometry();
  for(const key of ['POSITION','NORMAL']){
    const a=p.getAttribute(key);
    if(a)g.setAttribute(key.toLowerCase(),new T.BufferAttribute(a.getArray()!.slice(),3));
  }
  g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
  return g;
}
async function surface(file:string,nodeName:string){
  const root=(await io.read('public/models/'+file+'.glb')).getRoot();
  const node=root.listNodes().find(n=>n.getName()===nodeName)!;
  const p=node.getMesh()!.listPrimitives()[0],m=p.getMaterial()!;
  const source=geometry(p),material=new T.MeshStandardMaterial({name:m.getName()});
  material.userData=m.getExtras();
  const object=new T.Mesh(source,material);
  object.name=nodeName;
  finishMaterials(object);
  const g=object.geometry;
  expect(source).not.toBe(g);
  if(nodeName==='Urban_Clipped_Garden_Earth'){
    expect((g.index!.count-source.index!.count)/3).toBeLessThan(610);
    expect(g.getAttribute('position').count).toBe(source.getAttribute('position').count);
  }
  finishMaterials(object);
  expect(object.geometry).toBe(g);
  const tree=new MeshBVH(g);
  if(nodeName==='Urban_Clipped_Garden_Earth'){
    // A low view over the water used to see a bright stair-step seam.
    for(const [x,z] of [[2,44],[14,44],[22,40],[26,40],[30,36],[34,36]]){
      const ray=new T.Ray(new T.Vector3(x,.055,z+1),new T.Vector3(0,0,-1));
      const hit=tree.raycastFirst(ray,T.DoubleSide,0,1.1);
      expect(hit?.point.z).toBeCloseTo(z,1);
    }
  }
  const down=(x:number,z:number)=>tree.raycastFirst(new T.Ray(new T.Vector3(x,25,z),new T.Vector3(0,-1,0)),T.DoubleSide);
  return {down,dispose(){source.dispose();g.dispose();material.dispose();}};
}

it.each(['overview-shell-fast','overview-low'])('clears the west rooms and keeps the trees rooted on the slope · %s',async file=>{
  const hill=await surface(file,'Urban_Clipped_Garden_Earth');
  let peak=0;
  for(let x=44.5;x<=63.5;x+=.5)for(let z=-114.5;z<=-104;z+=.5){
    peak=Math.max(peak,hill.down(x,z)!.point.y);
  }
  expect(peak).toBeLessThan(.16);
  for(const [x,z] of [[.1,-106],[4.01,-106],[6.1,-105.2],[8.1,-103.9],[12,-103.7],[18,-103.1],[23,-102.2],[27,-101.9]])
    expect(hill.down(x,z)!.point.y).toBeGreaterThan(.42);
  for(const {position:[x,y,z]} of bankTrees.filter(p=>p.position[2]< -100)){
    const soil=hill.down(x,z)!.point.y;
    expect(soil-y).toBeGreaterThan(0);
    expect(soil-y).toBeLessThan(.3);
  }
  hill.dispose();
});

it('restores each of the 43 treads across its width above the actual mobile hill',async()=>{
  const hill=await surface('overview-shell-fast','Urban_Clipped_Garden_Earth');
  const stairs=await surface('overview-fast-accents','Mobile_landscape');
  const point=(id:number)=>layout.pathNodes.find(n=>n.id==='moonsteps-'+id)!.position;
  let probes=0;
  for(const k of [1,2]){
    const [x,z,y]=point(k),[u,w,h]=point(k+1);
    const n=Math.ceil((y-h)/.19);
    for(let i=0;i<n;i++)for(const offset of [-.97,0,.97]){
      const r=offset/Math.hypot(u-x,w-z),t=(i+.5)/n;
      const px=x+(u-x)*t+r*(w-z),pz=-z+(z-w)*t+r*(u-x);
      const surface=stairs.down(px,pz)!;
      expect(surface.face!.normal.y).toBeGreaterThan(.999);
      expect(surface.point.y).toBeCloseTo(y+(h-y)*i/n,4);
      expect(surface.point.y-hill.down(px,pz)!.point.y).toBeGreaterThan(.15);
      probes++;
    }
  }
  expect(probes).toBe(129);
  stairs.dispose();hill.dispose();
});

it('keeps each outcrop sealed with smooth outward normals within the original 80 triangles',()=>{
  const g=bankRock(),p=g.getAttribute('position'),n=g.getAttribute('normal'),index=g.index!;
  expect(index.count/3).toBe(80);
  expect(p.count).toBe(42);
  const counts=new Map<number,number>();
  for(let i=0;i<index.count;i++){
    const a=index.getX(i),b=index.getX(i%3===2?i-2:i+1),pair=Math.min(a,b)*p.count+Math.max(a,b);
    counts.set(pair,(counts.get(pair)??0)+1);
  }
  expect([...counts.values()].every(c=>c===2)).toBe(true);
  for(let i=0;i<p.count;i++){
    const up=new T.Vector3().fromBufferAttribute(n,i);
    expect(up.dot(new T.Vector3().fromBufferAttribute(p,i))).toBeGreaterThan(.15);
  }
  g.dispose();
});

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const place=manifest.places.find(p=>p.id==='aojingxiguan') as unknown as ScenePlace;
const cuts=shots.filter(s=>s.placeId===place.id).map(shot=>{
  const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
  return {shot,score:stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,false)!};
});
const shores=[true,false].map(compact=>{
  const g=courtGarden(place.id,compact);
  return {compact,g,tree:new MeshBVH(g)};
});

it('keeps the stone throw, takeoff and six garden shots clear of the planted bank at both levels',()=>{
  expect(cuts).toHaveLength(6);
  const origin=new T.Vector3(...place.position);
  let blocked=0,probes=0;
  for(const {g,compact} of shores){
    expect(g.index!.count/3).toBeLessThan(compact?36000:55000);
    expect(g.getAttribute('position').count).toBeLessThan(65535);
  }
  for(const {shot,score} of cuts){
    const {base,yaw}=placementFor(shot);
    const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
    const waterY=waterLevel-base[1];
    const cast=score.visible.map(a=>({a,...readActor(a.id)}));
    for(const t of [0,.09,.18,.241,.32,.43,.506,.64,.79,.92,1]){
      const points=cast.flatMap(({a,root,rig})=>{
        poseActor(rig,root,score,a,t,false,actorPhase(a.id),null,null,waterY);
        return [rig.head.localToWorld(new T.Vector3(0,.057,.012)),palm(rig,'left'),palm(rig,'right')].map(v=>v.applyMatrix4(anchor));
      });
      for(const [w,h] of [[1470,753],[390,844]]){
        const eye=new T.Vector3(...siteFrame(place,shot,w,h,t).position).sub(origin);
        for(const q of points){
          const ray=new T.Ray(eye,q.clone().sub(eye).normalize());
          for(const {tree} of shores){
            probes++;
            if(tree.raycastFirst(ray,T.DoubleSide,0,eye.distanceTo(q)-.006))blocked++;
          }
        }
      }
    }
    if(shot.beatId==='water')for(let i=0;i<=80;i++){
      const t=i/80;
      const bird=craneFlight(t,waterY);
      const centre=new T.Vector3(bird.x,bird.y,bird.z).applyMatrix4(anchor);
      const stone=new T.Vector3(...hurledStone(stoneRelease+(stoneSplash-stoneRelease)*t,waterY)).applyMatrix4(anchor);
      for(const {tree} of shores){
        expect(tree.closestPointToPoint(centre)!.distance).toBeGreaterThan(.25);
        expect(tree.closestPointToPoint(stone)!.distance).toBeGreaterThan(.04);
      }
    }
  }
  expect(probes).toBeGreaterThan(1800);
  expect(blocked).toBe(0);
});

it.each(['miaoyu','xiangyun'])('keeps the moving woven skirt clear of both banks · %s',async id=>{
  const {root,rig}=readActor(id);
  const gown=(await io.read('public/models/characters-stream/'+id+'-low.glb')).getRoot();
  const node=gown.listNodes().find(n=>n.getName().startsWith(id+'_skirt_'))!;
  const part=root.getObjectByName(node.getName())!;
  const cloth=geometry(node.getMesh()!.listPrimitives()[0]);
  cloth.boundsTree=new MeshBVH(cloth);
  const world=new T.Matrix4();
  let count=0;
  for(const {shot,score} of cuts){
    const a=score.visible.find(p=>p.id===id);
    if(!a)continue;
    const {base,yaw}=placementFor(shot);
    const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
    for(let i=0;i<=24;i++){
      poseActor(rig,root,score,a,i/24,false,actorPhase(id),null,null,waterLevel-base[1]);
      root.updateMatrixWorld(true);
      world.multiplyMatrices(anchor,part.matrixWorld);
      for(const {tree} of shores){
        expect(tree.intersectsGeometry(cloth,world),shot.beatId+' '+i).toBe(false);
        count++;
      }
    }
  }
  expect(count).toBeGreaterThan(0);
  cloth.dispose();
});
