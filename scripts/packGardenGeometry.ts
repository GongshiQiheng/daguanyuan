import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {packetChecksum,type ShapeRecord} from '../src/arrival/geometry.ts';
import type {GardenFinish} from '../src/scene/restoreOverview.ts';

// Only the build reads Draco. Keep the original quantized integers and
// triangle order instead of simplifying or requantizing the garden.
const draco=createRequire(import.meta.url)('draco3dgltf');
const extension='KHR_draco_mesh_compression';
type Primitive={
  mode:number;material:number;indices:number;attributes:Record<string,number>;
  extensions:Record<string,{bufferView:number;attributes:Record<string,number>}>;
};
type Document={
  scenes:GardenFinish['scene'][];nodes:GardenFinish['nodes'];materials:GardenFinish['materials'];
  meshes:{name:string;primitives:Primitive[]}[];
  accessors:{count:number;componentType:number;type:string;normalized?:boolean}[];
  bufferViews:{byteOffset?:number;byteLength:number}[];
  extensionsUsed:string[];textures?:unknown;animations?:unknown;skins?:unknown;
};

function packet(kind:'DGS1'|'DGF1',source:string,meta:unknown,body:Uint8Array[]){
  const header=Buffer.from(JSON.stringify({source,meta}));
  const bytes=Buffer.concat([Buffer.alloc(12),header,...body]);
  bytes.write(kind);bytes.writeUInt32LE(header.length,4);
  bytes.writeUInt32LE(packetChecksum(bytes.subarray(12)),8);
  return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
}

export async function packGardenGeometry(source:Uint8Array):Promise<{shape:Uint8Array;finish:Uint8Array}>{
  const bytes=Buffer.from(source.buffer,source.byteOffset,source.byteLength);
  const sha=createHash('sha256').update(bytes).digest('hex');
  assert(bytes.toString('ascii',0,4)==='glTF'&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length);
  const length=bytes.readUInt32LE(12),binary=bytes.subarray(28+length);
  assert.equal(bytes.readUInt32LE(20+length),binary.length);
  const doc:Document=JSON.parse(bytes.toString('utf8',20,20+length));
  assert.deepEqual(doc.extensionsUsed,[extension]);
  assert(doc.scenes.length===1&&!doc.textures&&!doc.animations&&!doc.skins);
  const detail:GardenFinish={scene:doc.scenes[0],nodes:doc.nodes,materials:doc.materials,meshes:[]};
  const owners=new Map<number,{place:string|null;x:number;y:number;z:number}>();
  const visited=new Set<number>();
  function visit(i:number,parent:string|null,x:number,y:number,z:number){
    const node=doc.nodes[i];
    assert(!visited.has(i)&&!('rotation' in node||'scale' in node||'matrix' in node));
    visited.add(i);
    const place=node.extras?.placeId??parent;
    if(node.translation){x+=node.translation[0];y+=node.translation[1];z+=node.translation[2]}
    if(node.mesh!==undefined){
      assert(!owners.has(node.mesh));
      owners.set(node.mesh,{place,x,y,z});
    }
    for(const j of node.children??[])visit(j,place,x,y,z);
  }
  for(const i of detail.scene.nodes)visit(i,null,0,0,0);
  assert(visited.size===doc.nodes.length&&owners.size===doc.meshes.length);

  const d=await draco.createDecoderModule(),decoder=new d.Decoder();
  decoder.SkipAttributeTransform(d.POSITION);
  decoder.SkipAttributeTransform(d.NORMAL);
  const descriptors:ShapeRecord[]=[],surfaces:Uint8Array[]=[];
  const blocks:{xyz:Int32Array;indices:Uint16Array}[]=[];
  let entries=0;
  function read(size:number,copy:(ptr:number)=>boolean):Uint8Array{
    const ptr=d._malloc(size);
    try{
      assert(copy(ptr));
      return d.HEAPU8.slice(ptr,ptr+size);
    }finally{d._free(ptr)}
  }
  try{
    for(const [mi,mesh] of doc.meshes.entries()){
      const {place,x,y,z}=owners.get(mi)!;
      const parts:GardenFinish['meshes'][number]['parts']=[];
      detail.meshes.push({name:mesh.name,parts});
      for(const p of mesh.primitives){
        assert(p.mode===4&&Object.keys(p.attributes).every(a=>['POSITION','NORMAL','COLOR_0'].includes(a)));
        const ext=p.extensions[extension],view=doc.bufferViews[ext.bufferView],start=view.byteOffset??0;
        const compressed=binary.subarray(start,start+view.byteLength);
        assert.equal(compressed.length,view.byteLength);
        const model=new d.Mesh(),quant=new d.AttributeQuantizationTransform(),oct=new d.AttributeOctahedronTransform();
        try{
          const status=decoder.DecodeArrayToMesh(compressed,compressed.length,model);
          if(!status.ok())throw Error(status.error_msg());
          const vertices=model.num_points(),indices=model.num_faces()*3;
          assert(vertices<=65535&&indices===doc.accessors[p.indices].count);
          const attribute=(name:string)=>{
            const accessor=doc.accessors[p.attributes[name]];
            assert(accessor.type==='VEC3'&&accessor.count===vertices);
            return decoder.GetAttributeByUniqueId(model,ext.attributes[name]);
          };
          const values=(attr:unknown,type:number,size:number)=>read(size,ptr=>
            decoder.GetAttributeDataArrayForAllPoints(model,attr,type,size,ptr));
          const pos=attribute('POSITION');
          assert(quant.InitFromAttribute(pos)&&quant.quantization_bits()===14);
          const step=Math.fround(quant.range()/16383),material=doc.materials[p.material];
          const [r,g,b,a]=material.pbrMetallicRoughness.baseColorFactor??[1,1,1,1];
          assert(material.doubleSided&&a===1&&step>0);
          descriptors.push([vertices,indices,material.name,place,x,y,z,r,g,b,
            quant.min_value(0),quant.min_value(1),quant.min_value(2),step]);
          const xyz=new Int32Array(values(pos,d.DT_INT32,vertices*12).buffer);
          const faces=read(indices*2,ptr=>decoder.GetTrianglesUInt16Array(model,indices*2,ptr));
          blocks.push({xyz,indices:new Uint16Array(faces.buffer)});
          entries+=vertices*3+indices;
          const normal='NORMAL' in p.attributes;
          if(normal){
            const source=attribute('NORMAL');
            assert(oct.InitFromAttribute(source)&&oct.quantization_bits()===8);
            const coords=new Int32Array(values(source,d.DT_INT32,vertices*8).buffer);
            assert(coords.every(v=>v>=0&&v<=254));
            surfaces.push(Uint8Array.from(coords));
          }
          const color=doc.accessors[p.attributes.COLOR_0];
          if(color){
            assert(color.componentType===5121&&color.normalized||color.componentType===5126&&!color.normalized);
            const byte=color.componentType===5121;
            surfaces.push(values(attribute('COLOR_0'),byte?d.DT_UINT8:d.DT_FLOAT32,vertices*(byte?3:12)));
          }
          parts.push([p.material,normal,color?.componentType??0]);
        }finally{d.destroy(oct);d.destroy(quant);d.destroy(model)}
      }
    }
  }finally{d.destroy(decoder)}
  const low=new Uint8Array(entries),large:number[]=[];
  let cursor=0;
  function write(delta:number){
    const code=(delta<<1)^(delta>>31);
    assert(code<=65535&&code>=0);
    low[cursor++]=Math.min(code,255);
    if(code>=255)large.push(code&255,code>>8);
  }
  for(let axis=0;axis<3;axis++)for(const {xyz} of blocks){
    for(let i=axis;i<xyz.length;i+=3)write(xyz[i]-(i<3?0:xyz[i-3]));
  }
  for(const {indices} of blocks){
    for(let i=0;i<indices.length;i++)write(indices[i]-(i===0?0:indices[i-1]));
  }
  assert.equal(cursor,entries);
  return {
    shape:packet('DGS1',sha,descriptors,[low,Uint8Array.from(large)]),
    finish:packet('DGF1',sha,detail,surfaces),
  };
}
