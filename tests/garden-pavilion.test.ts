import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {shots} from '../data/canon/garden-shots.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {propState,stagePlan} from '../src/repertory/director';
import {poseActor,actorPhase,sharedContacts} from '../src/repertory/poseActor';
import {jadeButterfly} from '../src/repertory/JadeButterfly';
import {pavilionWindow} from '../src/scene/pavilionJoinery';
import {fitCourtJoinery} from '../src/scene/gateScreens';
import {placementFor,siteFrame} from '../src/scene/sitePlacements';
import {palm,readActor} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const place=manifest.places.find(p=>p.id==='dicuiting') as unknown as ScenePlace;
const cuts=shots.filter(s=>s.placeId===place.id&&s.chapter===27).map(shot=>{
  const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
  const score=stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,false)!;
  return {shot,score};
});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

async function pavilion(folder:string){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=await io.read('public/models/'+folder+'/dicuiting.glb');
  const walls:MeshBVH[]=[];
  for(const node of doc.getRoot().listNodes()){
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      if(p.getIndices())g.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!,1));
      fitCourtJoinery(g,node.getName(),p.getMaterial()?.getName()??'');
      g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
      walls.push(new MeshBVH(g));
    }
  }
  return walls;
}

describe('chapter 27 on the Dicui Pavilion deck',()=>{
  it('keeps a single mark throughout and releases the three local meshes',()=>{
    const screen=pavilionWindow(),released=[];
    expect(cuts.map(c=>c.shot.beatId)).toEqual(['chase','hear','open','pretend','believe','moment']);
    for(const {shot} of cuts){
      const {base,yaw,eye,aim}=placementFor(shot);
      expect(base).toEqual([0,.6,1.1]);
      expect(yaw).toBe(0);
      expect(v(...eye).distanceTo(v(...aim))).toBeGreaterThan(1.78);
    }
    let triangles=0;
    expect(screen.root.children).toHaveLength(3);
    for(const m of screen.root.children){
      if(!(m instanceof T.Mesh))throw Error('Unexpected window group');
      const g=m.geometry as T.BufferGeometry;
      triangles+=(g.index??g.attributes.position).count/3;
      for(const k of ['position','normal','color'])expect(g.attributes[k].array.every(Number.isFinite)).toBe(true);
      expect(m.material.map).toBeNull();
      released.push(vi.spyOn(g,'dispose'),vi.spyOn(m.material,'dispose'));
    }
    expect(triangles).toBeLessThan(21_000);
    screen.dispose();
    for(const release of released)expect(release).toHaveBeenCalledOnce();
  });

  it('opens the sightline and brings the two palms to the moving rings, even on a seek',()=>{
    const screen=pavilionWindow(),tree=new MeshBVH(screen.sash.geometry);
    const open=cuts.find(c=>c.shot.beatId==='open')!.score;
    const pair=open.visible.map(a=>({a,...readActor(a.id)}));
    for(const t of [.25,1,.31,.86,0,.56,.29]){
      screen.update(open,t);screen.root.updateMatrixWorld(true);
      const local=screen.sash.matrixWorld.clone().invert();
      const ray=new T.Ray(v(.321,1.367,-1),v(0,0,1)).applyMatrix4(local);
      if(t<.3||t>.8)expect(!!tree.raycastFirst(ray,T.DoubleSide,0,2)).toBe(t<.3);
      for(const {a,root,rig} of pair){
        poseActor(rig,root,open,a,t,false,actorPhase(a.id),null,null);
        const grip=sharedContacts(open,a,t)[0];
        const target=v(...grip.point).applyMatrix4(local);
        expect(target.distanceTo(v(a.id==='xiaohong'?.137:-.137,-1.2,-.052))).toBeLessThan(.0001);
        // At the centre of the ring, the nearest metal is one radius away.
        expect(tree.closestPointToPoint(target)!.distance).toBeCloseTo(.036,2);
        if(grip.weight===1)expect(palm(rig,grip.side).distanceTo(v(...grip.point))).toBeLessThan(.002);
      }
    }
    for(const {score} of cuts){
      screen.update(score,0);
      expect(screen.sash.rotation.x).toBeCloseTo(['pretend','believe','moment'].includes(score.beat.id)?-1.3:0);
    }
    screen.dispose();
  });

  it('keeps the actors and the fan in the frame and clear of the actual columns in both tiers',async()=>{
    const buildings=await Promise.all(['places','places-low'].map(pavilion));
    const screen=pavilionWindow();
    const panels=[screen.fixed,screen.sash].map(mesh=>({mesh,tree:new MeshBVH(mesh.geometry)}));
    const leaf=new T.CircleGeometry(.162,48).translate(0,.29,0);
    const insects=[jadeButterfly(0),jadeButterfly(1)];
    const down=v(0,-1,0),offset=v(...place.position);
    for(const {shot,score} of cuts){
      const {base,eye}=placementFor(shot),origin=v(...eye);
      screen.root.position.fromArray(base);
      const cameras=[[1470,753],[390,844]].map(([w,h])=>{
        const {position,target,vertical}=siteFrame(place,shot,w,h);
        const cam=new T.PerspectiveCamera(vertical,w/h,.08,100);
        cam.position.fromArray(position).sub(offset);
        cam.lookAt(v(...target).sub(offset));cam.updateMatrixWorld(true);
        return cam;
      });
      let edge=0,clipping=0,occluded=0,spacing=Infinity;
      function inspect(local:T.Vector3,cast=true){
        const point=local.clone().add(screen.root.position);
        if(cast){
          const delta=point.clone().sub(origin),length=delta.length();
          const ray=new T.Ray(origin,delta.normalize());
          if(buildings.flat().some(b=>b.raycastFirst(ray,T.DoubleSide,0,length-.01)))occluded++;
          for(const {mesh,tree} of panels){
            const r=ray.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
            if(tree.raycastFirst(r,T.DoubleSide,0,length-.01))occluded++;
          }
        }
        for(const cam of cameras){
          const q=point.clone().project(cam);
          edge=Math.max(edge,Math.abs(q.x));
          clipping=Math.max(clipping,Math.abs(q.y));
        }
      }
      const players=score.visible.map(a=>{
        const actor=readActor(a.id),fan=a.id==='baochai'&&propState(score,0).fan?new T.Group():null;
        if(fan)actor.root.add(fan);
        return {...actor,a,fan};
      });
      for(let i=0;i<=44;i++){
        const t=i/44;
        screen.update(score,t);screen.root.updateMatrixWorld(true);
        const heads=players.map(({a,rig,root,fan})=>{
          poseActor(rig,root,score,a,t,false,actorPhase(a.id),null,fan);
          root.updateMatrixWorld(true);
          const head=rig.head.localToWorld(v(0,.057,.01));
          inspect(head);inspect(palm(rig,'left'));inspect(palm(rig,'right'));
          if(i%11===0){
            const foot=root.position.clone().add(screen.root.position);
            const ray=new T.Ray(v(foot.x,1,foot.z),down);
            for(const walls of buildings){
              expect(walls.some(b=>Math.abs((b.raycastFirst(ray,T.DoubleSide)?.point.y??0)-foot.y)<.02)).toBe(true);
            }
          }
          if(fan){
            for(const {mesh,tree} of panels){
              const transform=mesh.matrixWorld.clone().invert().multiply(screen.root.matrixWorld).multiply(fan.matrixWorld);
              expect(tree.intersectsGeometry(leaf,transform),score.id).toBe(false);
            }
            inspect(fan.localToWorld(v(0,.29,0)));
            for(let j=0;j<16;j++){
              const a=j*Math.PI/8;
              inspect(fan.localToWorld(v(.162*Math.cos(a),.29+.162*Math.sin(a),0)),false);
            }
          }
          return head.add(screen.root.position).project(cameras[1]).x;
        });
        if(shot.beatId==='moment'){
          heads.sort((a,b)=>a-b);
          for(let j=1;j<heads.length;j++)spacing=Math.min(spacing,heads[j]-heads[j-1]);
        }
        if(shot.beatId==='chase'){
          for(const insect of insects){
            insect.at(t);insect.root.updateMatrixWorld(true);
            inspect(insect.root.position);
            for(const m of insect.root.children){
              if(!(m instanceof T.Mesh)||m.material.side!==T.DoubleSide)continue;
              const points=m.geometry.attributes.position;
              for(let j=0;j<points.count;j+=4)inspect(m.localToWorld(v().fromBufferAttribute(points,j)),false);
            }
          }
        }
      }
      expect(occluded,score.id).toBe(0);
      expect(edge,score.id).toBeLessThan(shot.beatId==='moment'?.72:.955);
      expect(clipping,score.id).toBeLessThan(.87);
      expect(spacing,score.id).toBeGreaterThan(.085);
    }
    for(const tree of buildings.flat())tree.geometry.dispose();
    for(const insect of insects)insect.dispose();
    leaf.dispose();
    screen.dispose();
  });
});
