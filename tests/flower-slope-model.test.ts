import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {describe,expect,it,vi} from 'vitest';
import {BufferAttribute,BufferGeometry,DoubleSide,FrontSide,Group,InstancedMesh,Matrix4,PerspectiveCamera,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {hillside} from '../src/fate/slope';
import {burial} from '../src/fate/burial';
import {fallHands} from '../src/repertory/demoFall';
import {flowerFold,poetryMark} from '../src/repertory/poetryActions';
import type {Manifest} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {placementFor,siteFrame,toGarden} from '../src/scene/sitePlacements';
import {flowerSlope} from '../src/scene/flowerSlopeModel';
import {slopeSeconds} from '../src/scene/flowerSlopePetals';
import {rockGeometry,screenOrigin} from '../src/scene/rockery';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const run=hillside(book,'shut',false).run;
const before=burial(book,false).run;
const shots=[...before.shots,...run.shots],scores=[...before.scores,...run.scores];
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const down=v(0,-1,0);

it('keeps the shots clear of the streamed west ridge before and after the rockery swap',async()=>{
  const place=manifest.places.find(p=>p.id===run.shots[0].placeId)!;
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const blocks:BufferGeometry[]=[];
  const overview=(await io.read('public/models/overview-fast-accents.glb')).getRoot();
  for(const node of overview.listNodes())for(const part of node.getMesh()?.listPrimitives()??[]){
    if(part.getMaterial()?.getName()!=='limestone')continue;
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(part.getAttribute('POSITION')!.getArray()!.slice(),3));
    g.setIndex(new BufferAttribute(part.getIndices()!.getArray()!.slice(),1));
    blocks.push(g.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix())));
  }
  expect(blocks.length).toBeGreaterThan(0);
  for(const low of [true,false])blocks.push(rockGeometry('overview',low).translate(...screenOrigin));
  for(const block of blocks){
    const tree=new MeshBVH(block);
    for(const shot of shots)for(const t of [0,.25,.5,.75,1]){
      const frame=siteFrame(place,shot,1440,846,t);
      const eye=v(...frame.position),axis=v(...frame.target).sub(eye);
      const d=axis.length();
      expect(tree.raycastFirst(new Ray(eye,axis.normalize()),DoubleSide,0,d)).toBeNull();
      const top=v(...frame.target);top.y+=6;
      expect(tree.raycastFirst(new Ray(top,down),DoubleSide,0,top.y-placementFor(shot).base[1])).toBeNull();
    }
    block.dispose();
  }
});

describe.each([true,false])('chapters 27–28 · hillside (compact %s)',compact=>{
  it('fits the hillside, flying petals and contacts in six batches and releases them',()=>{
    const model=flowerSlope(compact),spies=[];
    expect(model.root.children).toHaveLength(6);
    let total=0,bytes=0;
    for(const mesh of model.objects){
      const g=mesh.geometry;
      const count=mesh instanceof InstancedMesh?mesh.count:1;
      expect(mesh.material.map).toBeNull();
      expect(mesh.castShadow).toBe(false);
      expect(g.groups).toHaveLength(0);
      expect(g.index!.array.BYTES_PER_ELEMENT).toBe(2);
      expect(g.index!.array.every(i=>i<g.attributes.position.count)).toBe(true);
      for(const a of Object.values(g.attributes)){
        expect(a.array.every(Number.isFinite)).toBe(true);
        expect(a.count).toBe(g.attributes.position.count);
        bytes+=a.array.byteLength;
      }
      total+=g.index!.count*count/3;
      bytes+=g.index!.array.byteLength;
      spies.push(vi.spyOn(g,'dispose'),vi.spyOn(mesh.material,'dispose'));
      if(mesh instanceof InstancedMesh)spies.push(vi.spyOn(mesh,'dispose'));
    }
    expect(total).toBeLessThan(compact?26000:40000);
    expect(bytes/1048576).toBeLessThan(compact?1.06:1.64);
    model.dispose();
    for(const spy of spies)expect(spy).toHaveBeenCalledOnce();
  });

  it('keeps the flower in frame on return and leaves faces and feet clear across all nine cuts',()=>{
    const slope=flowerSlope(compact);
    const [path,stones,trees,petals]=slope.objects.map(mesh=>new MeshBVH(mesh.geometry));
    const bloom=petals.raycastFirst(new Ray(v(.06,.104,.53),down),DoubleSide,0,.104);
    expect(bloom?.point.y).toBeGreaterThan(.012);
    for(const [i,shot] of shots.entries()){
      const place=manifest.places.find(p=>p.id===shot.placeId)!;
      const {base,yaw}=placementFor(shot),score=scores[i];
      const local=new Matrix4().makeRotationY(yaw).setPosition(...toGarden(place,base)).invert();
      for(const t of [0,.125,.25,.5,.875,1])for(const [w,h] of [[1440,846],[390,844]]){
        const {position,target,vertical}=siteFrame(place,shot,w,h,t);
        const eye=v(...position).applyMatrix4(local);
        const aim=v(...target).applyMatrix4(local);
        if(shot.beatId==='return'&&!t){
          const camera=new PerspectiveCamera(vertical,w/h,.01,100);
          camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld(true);
          const p=bloom!.point.clone().project(camera);
          expect(Math.max(Math.abs(p.x),Math.abs(p.y))).toBeLessThan(.38);
        }
        for(const actor of score.visible){
          const mark=score.siteMark?.(actor,t)??poetryMark(score,actor,t)!;
          const floor=path.raycastFirst(new Ray(v(mark.x,.082,mark.z),down),FrontSide,0,.13);
          expect(floor?.point.y).toBeCloseTo(0,5);
          for(const y of [.124,1.16,1.51,1.68]){
            const delta=v(mark.x,y,mark.z).sub(eye),d=delta.length();
            const ray=new Ray(eye,delta.normalize());
            for(const b of [stones,trees])expect(b.raycastFirst(ray,DoubleSide,0,d)).toBeNull();
          }
        }
      }
    }
    slope.dispose();
  });

  it('follows actual beat durations, pauses without uploads and reproduces each seek',()=>{
    const model=flowerSlope(compact);
    const drift=model.objects.find(m=>m instanceof InstancedMesh)!;
    const matrix=drift.instanceMatrix;
    let start=-before.scores.reduce((n,s)=>n+s.beat.durationMs,0)/1000;
    model.pose('carry',0);
    for(const score of scores){
      const {id,durationMs}=score.beat;
      expect(slopeSeconds(id,0)).toBeCloseTo(start,8);
      const before=matrix.array.slice();
      model.pose(id,0);
      expect(matrix.array).toEqual(before);
      model.pose(id,.346);
      const middle=matrix.array.slice(),version=matrix.version;
      expect(middle).not.toEqual(before);
      model.pose(id,.346);expect(matrix.version).toBe(version);
      model.pose(id,.96);model.pose(id,.346);
      expect(matrix.array).toEqual(middle);
      model.pose(id,1);
      start+=durationMs/1000;
      expect(slopeSeconds(id,1)).toBeCloseTo(start,8);
      expect(matrix.array.every(Number.isFinite)).toBe(true);
    }
    model.pose('ask',.327,false);
    expect(drift.visible).toBe(false);
    model.dispose();
  });

  it('carries, drops and rewinds the actual flowers and restores all contacts without an extra batch',()=>{
    const model=flowerSlope(compact),hem=new Group();
    const [,,,petals,contacts]=model.objects;
    const {position,normal}=petals.geometry.attributes;
    if(!(position instanceof BufferAttribute))throw Error('expected a separate vertex buffer');
    const tint=contacts.geometry.attributes.color;
    const snapshot=()=>[position.array.slice(),normal.array.slice(),tint.array.slice()];
    const resting=snapshot();
    for(const {beat} of before.scores){
      model.pose(beat.id,.83);
      expect(petals.visible||contacts.visible).toBe(false);
    }
    for(const score of before.scores){
      const fold=flowerFold(score,.58);
      model.pose(score.beat.id,.58,true,hem,fold);
      expect(hem.visible&&petals.visible&&!contacts.visible).toBe(true);
      expect(hem.position.toArray()).toEqual(fold.center);
      const version=position.version;
      model.pose(score.beat.id,.792,true,hem,flowerFold(score,.792));
      expect(position.version).toBe(version);
    }
    const previous=flowerFold(before.scores.at(-1)!,1);
    model.pose('fall',0,true,hem);
    expect(hem.position.distanceTo(v(...previous.center))).toBeLessThan(.001);
    expect(hem.rotation.y).toBeCloseTo(previous.yaw,5);
    expect(hem.visible&&petals.visible&&!contacts.visible).toBe(true);
    const point=new Vector3();
    let far=0;
    for(let i=0;i<position.count;i++){
      far=Math.max(far,point.fromBufferAttribute(position,i).distanceTo(hem.position));
    }
    expect(far).toBeLessThan(.232);
    model.pose('fall',.432,true,hem);
    expect(hem.position.toArray()).toEqual(fallHands(.432).center);
    model.pose('fall',.612,true,hem);
    expect(hem.visible).toBe(false);
    expect(contacts.visible).toBe(true);
    const flight=snapshot(),uploads=position.version;
    let grounded=0,aloft=0;
    for(let i=0;i<position.count;i++){
      const y=position.getY(i);
      if(y<.048)grounded++;
      if(y>.177)aloft++;
    }
    expect(grounded).toBeGreaterThan(0);expect(aloft).toBeGreaterThan(0);
    model.pose('fall',.612,true,hem);
    expect(position.version).toBe(uploads);
    model.pose('fall',1,true,hem);
    expect(snapshot()).toEqual(resting);
    const settled=position.version;
    model.pose('return',0);
    expect(position.version).toBe(settled);
    model.pose('fall',.612,true,hem);
    expect(snapshot()).toEqual(flight);
    model.pose('verse',.35);
    expect(petals.visible||contacts.visible).toBe(false);
    model.pose('ask',.29);
    expect(snapshot()).toEqual(resting);
    expect(petals.visible&&contacts.visible).toBe(true);
    model.dispose();
  });
});
