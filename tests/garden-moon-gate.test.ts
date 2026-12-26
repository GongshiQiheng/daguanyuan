import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {describe,it,expect,vi} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {siteShots} from '../src/repertory/court';
import {lifeMarks} from '../src/scene/dailySchedule';
import {fictionPlacement} from '../src/scene/fictionSites';
import {placementFor} from '../src/scene/sitePlacements';
import {doorJoinery} from '../src/scene/moonGate';
import {archCentre} from '../src/scene/moonStone';
import {gateOrchard} from '../src/scene/gateOrchard';
import {gateBeds} from '../src/scene/gateBeds';
import type {Manifest} from '../src/data/types';
import manifest from '../public/scene-manifest.json';
import {bambooCourtProps} from '../src/scene/bambooCourtJoinery';
import {bambooCourtShots} from '../src/scene/bambooCourtShots';

const gate=siteShots.filter(s=>s.sceneId==='original80.026.closed-door'||s.sceneId==='original80.027.farewell');
const files=['sunwen-architecture-fast','sunwen-fast/xiaoxiangguan'] as const;
const ray=(x:number,y:number,z:number)=>new T.Ray(new T.Vector3(x,y,z),new T.Vector3(0,0,-1));

describe('moon gate and paper bay',()=>{
  it('keeps the staged west flower bed out of a normal visit',()=>{
    const site=manifest as unknown as Manifest;
    const original=site.sunwenPlanting!,staged=gateBeds(site,true);
    const changed=staged.filter((p,i)=>p!==original[i]);
    expect(changed).toHaveLength(6);
    expect(changed.every(p=>p.kind==='peony'&&p.placeId==='yihongyuan'&&p.scale<1.08)).toBe(true);
    expect(gateBeds(site,false)).toBe(original);
  });

  it('holds the same landing under all five cuts, the visit and both alternate routes',()=>{
    expect(gate).toHaveLength(5);
    for(const shot of gate)expect(placementFor(shot).base).toEqual(lifeMarks.yihongyuan);
    for(const beatId of ['if-voice','if-stay','if-own','if-listen','if-unbolt','if-face']){
      const placement=fictionPlacement({...gate[0],beatId},placementFor(gate[0]));
      expect(placement.base).toEqual(lifeMarks.yihongyuan);
    }
    expect(archCentre+lifeMarks.yihongyuan[1]).toBeCloseTo(1.75,5);
  });

  it.each([true,false])('leaves the acting lane, a solid arch, a flush floor and one foliage draw (%s)',compact=>{
    const flowers=gateOrchard(compact);
    const release=vi.spyOn(flowers,'dispose');
    for(const locked of [true,false]){
      const part=doorJoinery(locked,compact);
      const all=[flowers,part.wood,part.silk];
      const frees=[part.wood,part.silk].map(g=>vi.spyOn(g,'dispose'));
      const tree=new MeshBVH(part.wood);
      for(const geometry of all){
        expect(geometry.index!.array.BYTES_PER_ELEMENT).toBe(2);
        expect(geometry.groups).toHaveLength(0);
        for(const attr of Object.values(geometry.attributes))expect(attr.array.every(Number.isFinite)).toBe(true);
      }
      const faces=all.reduce((count,g)=>count+g.index!.count/3,0);
      const memory=all.reduce((count,g)=>count+g.index!.array.byteLength+
        Object.values(g.attributes).reduce((total,a)=>total+a.array.byteLength,0),0);
      expect(faces).toBeLessThan(compact?53000:72764);
      expect(memory/1048576).toBeLessThan(compact?2.38:3.21);
      for(const x of [-1.68,-.36,0,.53,1.67])for(const z of [-1.86,-.66,.51,1.23,1.67,2.25]){
        const down=new T.Ray(new T.Vector3(x,.04,z),new T.Vector3(0,-1,0));
        const floor=tree.raycastFirst(down,T.FrontSide,0,.05);
        expect(floor?.point.y,[x,z].join('/')).toBeCloseTo(0,5);
      }
      for(const side of [-1,1]){
        const plinth=tree.raycastFirst(ray(2.4*side,1.45,1.63),T.FrontSide);
        expect(plinth?.point.z).toBeCloseTo(.577,2);
        for(const a of [-.55,-.18,.295,.86,1.27]){
          const hit=tree.raycastFirst(ray(1.85*side*Math.cos(a),archCentre+1.85*Math.sin(a),1.54),T.FrontSide);
          expect(hit?.point.z).toBeGreaterThan(.258);
        }
      }
      if(!locked)expect(tree.raycastFirst(ray(0,1.21,1.24),T.DoubleSide,0,2.5)).toBeNull();
      part.dispose();
      for(const free of frees)expect(free).toHaveBeenCalledOnce();
    }
    flowers.dispose();expect(release).toHaveBeenCalledOnce();
  });

  it('measures the delivered path, stone opening and both bamboo LODs against the replacement surfaces',async()=>{
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const meshes=async(file:string,match:RegExp)=>{
      const doc=(await io.read('public/models/'+file+'.glb')).getRoot();
      const group:T.BufferGeometry[]=[];
      for(const node of doc.listNodes())for(const p of node.getMesh()?.listPrimitives()??[]){
        if(!match.test(p.getMaterial()?.getName()??''))continue;
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
        geometry.setIndex(new T.BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
        geometry.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
        group.push(geometry);
      }
      return group;
    };
    for(const file of ['places-low/yihongyuan','places/yihongyuan']){
      const meshesHere=await meshes(file,/^(paving|stone)$/);
      const all=meshesHere.map(g=>new MeshBVH(g));
      const street=all.map(b=>b.raycastFirst(new T.Ray(new T.Vector3(0,.4,15.97),new T.Vector3(0,-1,0)),T.DoubleSide))
        .filter(x=>x!==null).map(hit=>hit.point.y);
      expect(lifeMarks.yihongyuan[1]-Math.max(...street)).toBeCloseTo(.006,2);
      expect(all.some(b=>b.raycastFirst(ray(1.85,1.75,14),T.DoubleSide,0,1.28))).toBe(true);
      for(const g of meshesHere)g.dispose();
    }
    const id='original80.034.railing/moment',part=bambooCourtProps({id})!;
    const copy=part.fixed.geometry.clone().translate(...bambooCourtShots[id].base);
    copy.translate(0,0,part.fixed.position.z);
    const window=new MeshBVH(copy);
    for(const file of files){
      const blocks=await meshes(file,/bamboo_(jade|paper|wood)$/);
      let front=-Infinity;
      for(const g of blocks){
        const p=g.attributes.position;
        for(let j=0;j<p.count;j++){
          const x=p.getX(j)+101,y=p.getY(j),z=p.getZ(j)-62;
          if(x>-5.72&&x< -3.08&&y>1.311&&y<3.54&&z< -3.2)front=Math.max(front,z);
        }
        g.dispose();
      }
      expect(front).toBeGreaterThan(-3.423);
      for(const x of [-5.54,-5.1,-4.4,-3.68,-3.17])for(const y of [1.55,1.94,2.74,3.25]){
        const paper=window.raycastFirst(ray(x,y,-2.15),T.FrontSide);
        expect(paper?.point.z).toBeGreaterThan(front+.009);
      }
    }
    part.dispose();copy.dispose();
  },9000);
});
