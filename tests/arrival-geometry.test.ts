import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {brotliCompressSync,constants} from 'node:zlib';
import {NodeIO,VertexLayout} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {packGardenGeometry} from '../scripts/packGardenGeometry.ts';
import {decodeShape,packetChecksum} from '../src/arrival/geometry';
import {restoreOverview} from '../src/scene/restoreOverview';
import {batchOverview} from '../src/scene/batchOverview';
import {finishMaterials} from '../src/scene/materials';
import manifest from '../public/scene-manifest.json';

const input=readFileSync('public/models/overview-shell-fast.glb');
const {shape,finish}=await packGardenGeometry(input);
const decoded=decodeShape(shape);
const sha=createHash('sha256').update(input).digest('hex');
const bytes=(a:ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);

describe('shared arrival geometry',()=>{
  it('keeps every architectural surface and landscape feature at the published placement',async()=>{
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const doc=await io.readBinary(input);
    const expected=doc.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives());
    expect(decoded.source).toBe(sha);
    expect(decoded.parts).toHaveLength(159);
    expect(decoded.parts).toHaveLength(expected.length);
    expect(decoded.parts.reduce((n,p)=>n+p.index.length/3,0)).toBe(165641);
    expect(new Set(decoded.parts.map(p=>p.placeId))).toEqual(new Set([null,...manifest.places.map(p=>p.id)]));
    const scene=restoreOverview(decoded,finish);
    const guide=decoded.parts.map((part,i)=>({part,ref:expected[i]}));
    const byIndex=new Map(guide.map(item=>[item.part.index,item]));
    for(const {part,ref} of guide){
      expect(bytes(part.position).equals(bytes(ref.getAttribute('POSITION')!.getArray()!))).toBe(true);
      expect(bytes(part.index).equals(bytes(ref.getIndices()!.getArray()!))).toBe(true);
      expect(part.material).toBe(ref.getMaterial()!.getName());
      expect(part.color).toEqual(ref.getMaterial()!.getBaseColorFactor().slice(0,3));
    }

    // Feed an independently unpacked copy to the regular Three loader so
    // node ordering, names, extras, material properties and transforms are
    // checked against the original runtime path, including the bridge.
    for(const ext of doc.getRoot().listExtensionsUsed())ext.dispose();
    const glb=await io.setVertexLayout(VertexLayout.SEPARATE).writeBinary(doc);
    const reference=(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')).scene;
    reference.updateMatrixWorld(true);
    const objects=(root:THREE.Object3D)=>{
      const list:THREE.Object3D[]=[];
      root.traverse(o=>list.push(o));
      return list;
    };
    const actual=objects(scene),original=objects(reference);
    expect(actual).toHaveLength(original.length);
    let seen=0;
    for(const [i,o] of actual.entries()){
      const ref=original[i];
      expect([o.type,o.name,o.parent?.name,o.userData,o.matrixWorld.elements]).toEqual(
        [ref.type,ref.name,ref.parent?.name,ref.userData,ref.matrixWorld.elements]);
      if(!(o instanceof THREE.Mesh)||!(ref instanceof THREE.Mesh))continue;
      seen++;
      const material=(m:THREE.MeshStandardMaterial)=>[m.name,m.userData,m.color.toArray(),m.metalness,m.roughness,m.side,m.vertexColors,m.flatShading];
      expect(material(o.material)).toEqual(material(ref.material));
      const g:THREE.BufferGeometry=o.geometry;
      const {part,ref:primitive}=byIndex.get(g.index!.array as Uint16Array)!;
      expect(part.matrix).toEqual(Float32Array.from(o.matrixWorld.elements));
      let ancestor:THREE.Object3D|null=o;
      while(ancestor&&!ancestor.userData.placeId)ancestor=ancestor.parent;
      expect(part.placeId).toBe(ancestor?.userData.placeId??null);
      for(const [name,key] of [['position','POSITION'],['normal','NORMAL'],['color','COLOR_0']]){
        const attribute=g.getAttribute(name),source=primitive.getAttribute(key);
        expect(!!attribute).toBe(!!source);
        if(!source)continue;
        expect(attribute.normalized).toBe(source.getNormalized());
        expect(bytes(attribute.array).equals(bytes(source.getArray()!))).toBe(true);
      }
    }
    expect(seen).toBe(expected.length);
  });

  it('preserves the guide when finishing and batching the detailed garden',()=>{
    const fingerprint=()=>{
      const h=createHash('sha256');
      for(const p of decoded.parts)h.update(bytes(p.position)).update(bytes(p.index));
      return h.digest('hex');
    };
    const before=fingerprint();
    const garden=restoreOverview(decoded,finish);
    finishMaterials(garden);
    const batch=batchOverview(garden),ids=new Set<string>();
    batch.traverse(o=>{
      if(!(o instanceof THREE.BatchedMesh))return;
      for(const id of o.userData.batchPlaceIds)if(id)ids.add(id);
      o.dispose();
    });
    expect(ids).toEqual(new Set(manifest.places.map(p=>p.id)));
    expect(fingerprint()).toBe(before);
  });

  it('rejects a damaged or mixed pair, overlong streams and inconsistent counts',()=>{
    expect(()=>decodeShape(shape.subarray(0,-1))).toThrow();
    expect(()=>decodeShape(finish)).toThrow();
    expect(()=>restoreOverview(decoded,finish.subarray(0,-1))).toThrow();
    expect(()=>restoreOverview({...decoded,source:'0'.repeat(64)},finish)).toThrow();
    const padded=new Uint8Array(shape.length+1);
    padded.set(shape);
    new DataView(padded.buffer).setUint32(8,packetChecksum(padded.subarray(12)),true);
    expect(()=>decodeShape(padded)).toThrow();
    expect(()=>restoreOverview({...decoded,parts:decoded.parts.slice(1)},finish)).toThrow();
    const invalid=shape.slice();
    const view=new DataView(invalid.buffer);
    const start=12+view.getUint32(4,true);
    invalid[start]=1; // Zigzag -1 cannot be the first quantized coordinate.
    view.setUint32(8,packetChecksum(invalid.subarray(12)),true);
    expect(()=>decodeShape(invalid)).toThrow();
  });

  it('saves more than 40% of the original geometry even without counting the decoder',()=>{
    const packed=(b:Uint8Array)=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:8}}).length;
    const first=packed(shape);
    expect(first).toBeLessThan(160_000);
    expect(first+packed(finish)).toBeLessThan(packed(input)*.6);
  });
});
