import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {describe,it,expect,vi} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {shots} from '../data/canon/garden-shots.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {arrival} from '../src/repertory/creekArrival';
import {placementFor,siteFrame} from '../src/scene/sitePlacements';
import {creekRock} from '../src/scene/creekRock';
import {palm,readActor} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const place=manifest.places.find(p=>p.id==='aojingxiguan') as unknown as ScenePlace;
const scene=book.scenes.find(s=>s.id===arrival)!;
const cuts=shots.filter(s=>s.sceneId===scene.id).map(shot=>{
  const score=stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,false)!;
  return {shot,score};
});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

describe('a third voice by the water, chapter 76',()=>{
  it('carves one grounded, pierced rock and batches all plants into a second draw',()=>{
    const {root,rock,leaves,dispose}=creekRock(true);
    expect(root.children).toHaveLength(2);
    const g=rock.geometry,p=g.attributes.position,i=g.index!.array;
    const edges=new Map<number,number>(),parents=Array.from({length:p.count},(_,j)=>j);
    const find=(j:number)=>{while(j!==parents[j])j=parents[j];return j};
    for(let k=0;k<i.length;k++){
      const a=i[k],b=i[k%3===2?k-2:k+1];
      const key=Math.min(a,b)*p.count+Math.max(a,b);
      edges.set(key,(edges.get(key)??0)+1);
      parents[find(a)]=find(b);
    }
    expect([...edges.values()].every(n=>n===2)).toBe(true);
    expect(new Set(parents.map(find)).size).toBe(1);
    expect(g.boundingBox!.min.y).toBeLessThan(0);
    expect(g.boundingBox!.max.y).toBeGreaterThan(1.84);
    const tree=new MeshBVH(g);
    const through=(x:number,y:number)=>!!tree.raycastFirst(new T.Ray(v(x,y,1),v(0,0,-1)),T.DoubleSide);
    expect(through(-1.48,1.125)).toBe(false);
    expect(through(-1.735,1.125)).toBe(true);
    expect(through(-1.164,1.125)).toBe(true);
    expect((i.length+leaves.geometry.index!.count)/3).toBeLessThan(22_000);
    const spies=[rock,leaves].flatMap(m=>{
      expect(m.material.map).toBeNull();
      for(const a of Object.values(m.geometry.attributes))expect(a.array.every(Number.isFinite)).toBe(true);
      return [vi.spyOn(m.geometry,'dispose'),vi.spyOn(m.material,'dispose')];
    });
    dispose();
    for(const spy of spies)expect(spy).toHaveBeenCalledOnce();
  });

  it.each([true,false])('hides Miaoyu behind stone before her turn, then releases the sight line (garden %s)',garden=>{
    expect(cuts.map(c=>c.shot.beatId)).toEqual(['voice','appear','invite']);
    expect(cuts[0].score.visible.map(a=>a.id)).toEqual(['daiyu','xiangyun']);
    const props=creekRock(garden);
    const trees=[props.rock,props.leaves].map(m=>new MeshBVH(m.geometry));
    for(const {shot,score} of cuts){
      const {base,yaw}=placementFor(shot);
      const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base).invert();
      const players=score.visible.map(a=>({a,...readActor(a.id)}));
      for(const t of [0,.08,.13,.267,.32,.443,.655,.83,1]){
        const cast=players.map(({a,root,rig})=>{
          poseActor(rig,root,score,a,t,false,actorPhase(a.id),null,null);
          return {id:a.id,points:[rig.head.localToWorld(v(0,.057,.01)),rig.head.localToWorld(v(0,.04,.102)),palm(rig,'left'),palm(rig,'right')]};
        });
        for(const [w,h] of [[1470,753],[390,844]]){
          const eye=garden?v(...siteFrame(place,shot,w,h,t).position).sub(v(...place.position)).applyMatrix4(anchor)
            :v(...viewAt(score,t,w/h,'director').eye);
          for(const {id,points} of cast)for(const q of points){
            const ray=new T.Ray(eye,q.clone().sub(eye).normalize());
            const covered=trees.some(tree=>tree.raycastFirst(ray,T.DoubleSide,0,eye.distanceTo(q)-.005));
            expect(covered,id+' '+shot.beatId+' '+t).toBe(id==='miaoyu'&&shot.beatId==='appear'&&t<.14);
          }
        }
      }
    }
    props.dispose();
  });

  it('leaves the moving skirt clear of both the original stream boulder and the new outcrop',async()=>{
    const {score}=cuts[1],a=score.visible.find(p=>p.id==='miaoyu')!;
    const {root,rig}=readActor(a.id);
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const read=async(file:string,pattern:RegExp)=>{
      const doc=await io.read('public/models/'+file+'.glb');
      return doc.getRoot().listNodes().filter(n=>pattern.test(n.getName())).flatMap(n=>
        n.getMesh()!.listPrimitives().map(p=>{
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
          if(p.getIndices())g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!,1));
          return {g,node:n};
        }));
    };
    const banks=await read('playhouses/stream',/^set-masonry/);
    const gown=await read('characters-stream/miaoyu-low',/^miaoyu_skirt_/);
    expect(banks.length).toBeGreaterThan(0);
    expect(gown.length).toBeGreaterThan(0);
    const props=creekRock(false);
    const obstacles=banks.map(({g,node})=>new MeshBVH(g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()))));
    obstacles.push(new MeshBVH(props.rock.geometry),new MeshBVH(props.leaves.geometry));
    for(const {g,node} of gown){
      g.boundsTree=new MeshBVH(g);
      const part=root.getObjectByName(node.getName())!;
      for(let i=0;i<=55;i++){
        poseActor(rig,root,score,a,i/55,false,actorPhase(a.id),null,null);
        root.updateMatrixWorld(true);
        expect(obstacles.some(tree=>tree.intersectsGeometry(g,part.matrixWorld))).toBe(false);
      }
      g.dispose();
    }
    for(const {g} of banks)g.dispose();
    props.dispose();
  });
});
