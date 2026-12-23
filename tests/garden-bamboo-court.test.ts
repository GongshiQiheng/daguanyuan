import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it,vi} from 'vitest';
import {shots} from '../data/canon/garden-shots.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {prepareFolds} from '../src/repertory/floorPose';
import {drapeSeated} from '../src/repertory/movement';
import {createRainProps} from '../src/repertory/RainProps';
import {stringBreak} from '../src/repertory/rainActions';
import {siteFrame,placementFor} from '../src/scene/sitePlacements';
import {bambooCourtProps} from '../src/scene/bambooCourtJoinery';
import {bambooCourtShots} from '../src/scene/bambooCourtShots';
import {palm,readActor} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(book.characters.filter(a=>a.modelId).map(a=>a.id));
const place=manifest.places.find(p=>p.id==='xiaoxiangguan') as unknown as ScenePlace;
const cuts=shots.filter(s=>s.sceneId+'/'+s.beatId in bambooCourtShots).map(shot=>{
  const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
  const score=stagePlan(scene,scene.beats.find(b=>b.id===shot.beatId)!,available,false)!;
  return {shot,score};
});

describe('Xiaoxiang Lodge, from the bamboo court',()=>{
  it('pins the three embroidered folds to the drying rail and clears it after chapter 34',()=>{
    const {score}=cuts.find(c=>c.shot.chapter===34)!;
    const part=bambooCourtProps(score)!,cloth=part.cloth!;
    const release=[part.fixed.geometry,part.fixed.material,cloth.geometry,cloth.material].map(x=>vi.spyOn(x,'dispose'));
    const at=(t:number)=>{
      part.update(t);
      return new Float32Array(cloth.geometry.attributes.position.array);
    };
    const a=at(.141),b=at(.364);
    let fixed=0,moving=0;
    for(let i=0;i<a.length;i+=3){
      if(a[i+1]>1.268&&a[i+2]===b[i+2])fixed++;
      if(Math.abs(a[i+2]-b[i+2])>.015)moving++;
    }
    expect(fixed).toBeGreaterThan(200);
    expect(moving).toBeGreaterThan(200);
    expect(at(.141)).toEqual(a);
    const start=score.visible.find(a=>a.id==='chunxian')!,{root,rig}=readActor(start.id);
    poseActor(rig,root,score,start,.022,false,actorPhase(start.id),null,null);
    const contact=cloth.worldToLocal(palm(rig,'right'));
    expect(new MeshBVH(cloth.geometry).closestPointToPoint(contact)!.distance).toBeLessThan(.046);
    part.dispose();
    for(const dispose of release)expect(dispose).toHaveBeenCalledOnce();
    expect(bambooCourtProps({id:'cheng120.108.revisit/moment'})).toBeUndefined();
  });

  it('keeps the speakers framed on opposite sides of the same opening and at the string break',()=>{
    expect(cuts).toHaveLength(5);
    for(const {shot,score} of cuts){
      expect(shot.placeId).toBe(place.id);
      const {base,yaw}=placementFor(shot);
      const anchor=new T.Matrix4().makeRotationY(yaw).setPosition(...base);
      const part=bambooCourtProps(score);
      const screen=shot.chapter===48?new MeshBVH(part!.fixed.geometry):null;
      for(const a of score.visible){
        const {rig,root}=readActor(a.id);
        let edge=0,blocked=0;
        for(const t of [0,.163,.214,.337,stringBreak,.613,.678,.748,.805,.898,1]){
          if(a.id==='miaoyu'&&t>.805)continue; // She leaves the shot.
          poseActor(rig,root,score,a,t,false,actorPhase(a.id),null,null);
          if(!root.visible)continue;
          const face=rig.head.localToWorld(new T.Vector3(0,.057,.01));
          if(screen){
            expect(Math.sign(face.z)).toBe(a.id==='tanchun'?-1:1);
            const origin=new T.Vector3(...placementFor(shot).eye).applyMatrix4(anchor.clone().invert());
            const ray=new T.Ray(origin,face.clone().sub(origin).normalize());
            if(screen.raycastFirst(ray,T.DoubleSide,0,face.distanceTo(origin)-.03))blocked++;
          }
          for(const [width,height] of [[1470,753],[390,844]]){
            const frame=siteFrame(place,shot,width,height,t);
            const cam=new T.PerspectiveCamera(frame.vertical,width/height,.08,110);
            cam.position.fromArray(frame.position);cam.lookAt(...frame.target);cam.updateMatrixWorld(true);
            const point=face.clone().applyMatrix4(anchor).add(new T.Vector3(...place.position)).project(cam);
            edge=Math.max(edge,Math.abs(point.x),Math.abs(point.y));
          }
        }
        expect(edge,score.id+' '+a.id).toBeLessThan(.88);
        expect(blocked).toBe(0);
      }
      part?.dispose();
    }
  });

  it.each([['miaoyu',false],['baoyu',false],['baoyu',true]] as const)(
    'clears the folded costume and shoes over the actual stone profile (%s, high %s)',async(id,high)=>{
      const {score}=cuts.find(c=>c.shot.chapter===87)!;
      const a=score.visible.find(a=>a.id===id)!,{rig,root}=readActor(id,id,high);
      const rocks=createRainProps(score);
      const stone=rocks.root.getObjectByName('two-rock-seats') as T.Mesh;
      const tree=new MeshBVH(stone.geometry);
      const draco=createRequire(import.meta.url)('draco3dgltf');
      const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
        .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
      const doc=await io.read('public/models/characters-stream/'+id+(high?'':'-low')+'.glb');
      const lower:T.Mesh[]=[];
      for(const node of doc.getRoot().listNodes()){
        if(!/_(skirt|leftLeg|rightLeg|ming)_/.test(node.getName()))continue;
        const source=root.getObjectByName(node.getName())!;
        for(const primitive of node.getMesh()?.listPrimitives()??[]){
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!,3));
          if(primitive.getIndices())g.setIndex(new T.BufferAttribute(primitive.getIndices()!.getArray()!,1));
          const mesh=new T.Mesh(g);
          mesh.name=node.getName();
          mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);
          source.parent!.add(mesh);lower.push(mesh);
        }
      }
      expect(lower.length).toBeGreaterThanOrEqual(3);
      const folds=id==='miaoyu'?prepareFolds(root,id,'rise'):null;
      const release=id==='baoyu'?drapeSeated(root,id):null;
      const shapes=lower.map(mesh=>{
        const posed=mesh.geometry.clone();
        posed.boundsTree=new MeshBVH(posed);
        return {mesh,posed};
      });
      const point=new T.Vector3();
      for(const t of [0,stringBreak,...Array.from({length:49},(_,i)=>.58+.42*i/48)]){
        folds?.update('moment',t);
        poseActor(rig,root,score,a,t,false,actorPhase(id),null,null);
        root.updateMatrixWorld(true);
        let lowest=1;
        for(const {mesh,posed} of shapes){
          const pos=posed.attributes.position;
          for(let k=0;k<pos.count;k++){
            mesh.getVertexPosition(k,point);
            pos.setXYZ(k,point.x,point.y,point.z);
            if(mesh.name.includes('Leg'))lowest=Math.min(lowest,point.applyMatrix4(mesh.matrixWorld).y);
          }
          posed.computeBoundingBox();posed.boundsTree!.refit();
          expect(tree.intersectsGeometry(posed,mesh.matrixWorld),mesh.name+' at '+t).toBe(false);
          if(mesh.name.includes('_skirt_')&&(t===0||t===stringBreak)){
            const contact=tree.closestPointToGeometry(posed,mesh.matrixWorld,undefined,undefined,.011,.012);
            expect(contact?.distance).toBeLessThan(.012);
          }
        }
        expect(lowest).toBeGreaterThan(-.002);
        expect(lowest).toBeLessThan(.011);
      }
      for(const {posed} of shapes)posed.dispose();
      folds?.dispose();release?.();rocks.dispose();
    });
});
