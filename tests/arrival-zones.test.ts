import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {brotliCompressSync,constants} from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {GLTFLoader} from 'three-stdlib';
import {BatchedMesh} from 'three';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {packGardenZone,packPavilion,packPavilionRoof} from '../scripts/packGardenZones.ts';
import {decodeGardenZone} from '../src/scene/zoneGeometry';
import {decodeZoneOffThread} from '../src/scene/zoneDelivery';
import {packetChecksum} from '../src/arrival/geometry';
import {batchOverview} from '../src/scene/batchOverview';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const dir='public/models/sunwen-fast/';
const files=readdirSync(dir).filter(name=>name.endsWith('.glb')).sort();
const scenery=['overview-fast-accents.glb','sunwen-architecture-fast.glb','sunwen-landscape-fast.glb','urban-context.glb'];
const bytes=(a:ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const size=(b:Uint8Array,quality=8)=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:quality}}).length;
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
// Replace only Vite's worker factory to exercise transfer, cancellation and
// cleanup in Vitest's Node environment without creating a browser.
vi.mock('../src/scene/zoneWorker?worker&inline',()=>({
  default:class {constructor(){return new Worker('local-zone-worker')}},
}));
afterEach(()=>{vi.unstubAllGlobals()});

// Ignore only storage references. Keep the original scene hierarchy, node
// transforms, accessor bindings, min/max, material assignments and extras.
function semantics(source:Uint8Array){
  const b=bytes(source),length=b.readUInt32LE(12);
  const doc=JSON.parse(b.toString('utf8',20,20+length));
  delete doc.extensionsUsed;delete doc.extensionsRequired;
  delete doc.buffers;delete doc.bufferViews;
  for(const a of doc.accessors)delete a.bufferView;
  for(const image of doc.images??[])delete image.bufferView;
  for(const mesh of doc.meshes)for(const p of mesh.primitives)delete p.extensions;
  return doc;
}

function blocks(source:Uint8Array){
  const b=bytes(source),size=b.readUInt32LE(12);
  const doc=JSON.parse(b.toString('utf8',20,20+size));
  const payload=(id:number)=>{
    const view=doc.bufferViews[id],first=28+size+(view.byteOffset??0);
    return sha(b.subarray(first,first+view.byteLength));
  };
  const compressed=[];
  for(const [i,mesh] of doc.meshes.entries())for(const p of mesh.primitives){
    const ext=p.extensions?.KHR_draco_mesh_compression;
    if(ext)compressed.push({i,name:mesh.name,attributes:ext.attributes,sha:payload(ext.bufferView)});
  }
  return {compressed,images:doc.images.map((image:{bufferView:number})=>payload(image.bufferView)),
    used:doc.extensionsUsed,required:doc.extensionsRequired};
}

async function compareGeometry(source:Uint8Array,output:Uint8Array,file:string,hybrid=false){
  const before=(await io.readBinary(source)).getRoot(),after=(await io.readBinary(output)).getRoot();
  if(!hybrid)expect(after.listExtensionsUsed()).toEqual([]);
  expect(semantics(output),file).toEqual(semantics(source));
  const accessors=after.listAccessors();
  expect(accessors).toHaveLength(before.listAccessors().length);
  for(const [i,ref] of before.listAccessors().entries()){
    const actual=accessors[i].getArray()!,expected=ref.getArray()!;
    expect(actual.constructor).toBe(expected.constructor);
    expect(bytes(expected).equals(bytes(actual)),file+' accessor '+i).toBe(true);
  }
  const images=after.listTextures();
  expect(images).toHaveLength(before.listTextures().length);
  for(const [i,texture] of before.listTextures().entries()){
    expect(bytes(images[i].getImage()!).equals(bytes(texture.getImage()!)),file+' image '+i).toBe(true);
  }
}

describe('local sectors and distant scenery',()=>{
  it('restores all 22 geometries, vertex colors, ordered triangles and embedded textures under budget',async()=>{
    expect(files).toHaveLength(18);
    let original=0,packed=0,distant=0,distantPacked=0;
    for(const file of [...files,...scenery]){
      const far=scenery.includes(file);
      const source=readFileSync((far?'public/models/':dir)+file);
      const packet=await packGardenZone(source);
      const output=new Uint8Array(decodeGardenZone(packet,sha(source)));
      await compareGeometry(source,output,file);
      expect(packet.length,file).toBeLessThan(3_000_000);
      expect(output.length,file).toBeLessThan(8_000_000);
      if(far){
        // Test the published compression settings and the actual loader.
        // Byte RGB values become padded GLB attributes when Draco is removed.
        const inputSize=size(source,file==='overview-fast-accents.glb'?11:8),packetSize=size(packet,11);
        expect(packetSize,file).toBeLessThan(inputSize*.85);
        distant+=inputSize;distantPacked+=packetSize;
        const {scene}=await new GLTFLoader().parseAsync(output.buffer,'');
        const batches=batchOverview(scene);
        expect(batches.children.length).toBeGreaterThan(0);
        if(file==='overview-fast-accents.glb'){
          expect(batches.children.some(o=>o instanceof BatchedMesh&&o.geometry.attributes.color?.normalized)).toBe(true);
        }
        for(const o of batches.children)if(o instanceof BatchedMesh)o.dispose();
      }else{
        const inputSize=size(source),packetSize=size(packet);
        expect(packetSize,file).toBeLessThan(inputSize*.68);
        original+=inputSize;packed+=packetSize;
      }
    }
    expect(packed).toBeLessThan(4_400_000);
    expect(packed).toBeLessThan(original*.55);
    expect(distant-distantPacked).toBeGreaterThan(200_000);
  },20_000);

  it('replaces only the high-detail tower timber and retains all other compressed blocks and map sources',async()=>{
    const path='public/models/places/fast/daguanlou.glb';
    const source=readFileSync(path),packet=await packPavilion(source);
    const output=new Uint8Array(decodeGardenZone(packet,sha(source)));
    await compareGeometry(source,output,path,true);
    const before=blocks(source),after=blocks(output);
    const passthrough=before.compressed.filter(p=>p.name!=='daguanlou_wood');
    expect(passthrough).toHaveLength(30);
    expect(after).toEqual({...before,compressed:passthrough});
    expect(after.images).toHaveLength(26);
    expect(packet.length).toBeLessThan(8*1024*1024);
    expect(output.length).toBeLessThan(29_000_000);
    expect(size(packet)).toBeLessThan(size(source)*.7);
    await expect(packPavilion(readFileSync('public/models/places-low/fast/daguanlou.glb'))).rejects.toThrow();
    await expect(packPavilion(readFileSync('public/models/places/fast/daguanlou-finish.glb'))).rejects.toThrow();
  },20_000);

  it('replaces just the main tile sheet of the low-detail Daguanlou finish',async()=>{
    const path='public/models/places-low/fast/daguanlou-finish.glb';
    const source=readFileSync(path),packet=await packPavilionRoof(source);
    const output=new Uint8Array(decodeGardenZone(packet,sha(source)));
    await compareGeometry(source,output,path,true);
    const before=blocks(source),after=blocks(output);
    const passthrough=before.compressed.filter(p=>p.name!=='r15_daguanlou_Sunwen_r18_ceremonial_goldtile.001');
    expect(passthrough).toHaveLength(4);
    expect(after).toEqual({...before,compressed:passthrough});
    expect(after.images).toHaveLength(7);
    expect(packet.length).toBeLessThan(5_000_000);
    expect(output.length).toBeLessThan(14_000_000);
    expect(size(packet)).toBeLessThan(size(source)*.73);
    await expect(packPavilionRoof(readFileSync('public/models/places/fast/daguanlou-finish.glb'))).rejects.toThrow();
  },20_000);

  it('rejects stale, corrupted or mis-sized sector responses',async()=>{
    const source=readFileSync(dir+'daguanyuan_gate.glb'),packet=await packGardenZone(source);
    expect(()=>decodeGardenZone(packet,'0'.repeat(64))).toThrow();
    expect(()=>decodeGardenZone(packet.subarray(0,-1))).toThrow();
    expect(()=>decodeGardenZone(source)).toThrow();
    const invalid=packet.slice(),view=new DataView(invalid.buffer);
    const start=12+view.getUint32(4,true);
    view.setUint32(start+8,0xffffffff,true);
    view.setUint32(8,packetChecksum(invalid.subarray(12)),true);
    expect(()=>decodeGardenZone(invalid)).toThrow();
  });

  it('terminates each worker on success, failure and a change of court',async()=>{
    const source=readFileSync(dir+'daguanyuan_gate.glb'),packet=await packGardenZone(source);
    const closed=vi.fn();
    class LocalWorker{
      terminate=closed;
      onmessage!:(event:{data:ArrayBuffer|null})=>void;
      postMessage(message:{packet:Uint8Array;expectedSHA:string},transfer:ArrayBuffer[]){
        const input=structuredClone(message,{transfer});
        queueMicrotask(()=>{
          let data:ArrayBuffer|null=null;
          try{data=decodeGardenZone(input.packet,input.expectedSHA)}catch{/* invalid packet */}
          this.onmessage({data});
        });
      }
    }
    vi.stubGlobal('Worker',LocalWorker);
    const copy=packet.slice();
    const received=await decodeZoneOffThread(copy,sha(source));
    expect(copy.byteLength).toBe(0);
    expect(bytes(new Uint8Array(received)).toString('ascii',0,4)).toBe('glTF');
    await expect(decodeZoneOffThread(packet.slice(),'bad-version')).rejects.toThrow();
    vi.stubGlobal('Worker',class extends LocalWorker{postMessage(){/* still decoding */}});
    const controller=new AbortController();
    const pending=decodeZoneOffThread(packet.slice(),sha(source),controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({name:'AbortError'});
    await expect(decodeZoneOffThread(packet,sha(source),controller.signal)).rejects.toMatchObject({name:'AbortError'});
    vi.stubGlobal('Worker',undefined);
    await expect(decodeZoneOffThread(packet,sha(source))).rejects.toThrow();
    expect(closed).toHaveBeenCalledTimes(3);
    expect(packet.byteLength).toBeGreaterThan(0);
  });
});
