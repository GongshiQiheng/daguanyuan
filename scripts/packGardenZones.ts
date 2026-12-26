import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {packetChecksum} from '../src/arrival/geometry.ts';
import type {ZonePlan,ZoneStream} from '../src/scene/zoneGeometry.ts';

const draco=createRequire(import.meta.url)('draco3dgltf');
const extension='KHR_draco_mesh_compression';
type View={buffer:number;byteOffset:number;byteLength:number;byteStride?:number};
type Primitive={
  attributes:Record<string,number>;mode:number;indices:number;material:number;
  extensions?:Record<string,{bufferView:number;attributes:Record<string,number>}>;
};
type Document={
  buffers:{byteLength:number}[];bufferViews:View[];
  accessors:{bufferView?:number;type:string;count:number;componentType:number;normalized?:boolean;sparse?:unknown}[];
  meshes:{name:string;primitives:Primitive[]}[];
  materials:{name:string}[];
  nodes:{extras?:{entityType?:string;placeId?:string}}[];
  extensionsUsed?:string[];extensionsRequired?:string[];images?:{bufferView:number;uri?:string}[];
};
let modulePromise:Promise<any>|undefined;
const align4=(n:number)=>(n+3)&~3;

/**
 * Transcode the Sun Wen sectors and distant scenery. Extract their quantized values
 * without another lossy pass. At runtime no extension or loader plugin is
 * needed, and texture payloads and accessor order stay in the original GLB.
 */
export async function packGardenZone(source:Uint8Array):Promise<Uint8Array>{
  return encode(source);
}

/** Only the large timber assembly of the high-detail Daguanlou core benefits
 * enough to justify decoding. Leave every other Draco block intact. */
export async function packPavilion(source:Uint8Array):Promise<Uint8Array>{
  return encode(source,{name:'daguanlou_wood',material:'wood',vertices:567552});
}

/** The lightweight finish keeps its ridge, highlighted tiles and planting
 * in their existing blocks. Only the primary tile sheet is repacked. */
export async function packPavilionRoof(source:Uint8Array):Promise<Uint8Array>{
  return encode(source,{name:'r15_daguanlou_Sunwen_r18_ceremonial_goldtile.001',material:'goldtile',vertices:334486});
}

// Coincident vertices are not interchangeable: each can have its own
// crease normal, color and texture seam. Compact position runs only.
function timberPositions(values:Int32Array){
  const runs=new Uint8Array(values.length/3);
  let n=0;
  for(let i=0;i<values.length;i+=3){
    const a=values[i],b=values[i+1],c=values[i+2],k=n*3;
    if(n&&runs[n-1]<255&&a===values[k-3]&&b===values[k-2]&&c===values[k-1]){
      runs[n-1]++;
    }else{
      runs[n++]=1;
      values[k]=a;values[k+1]=b;values[k+2]=c;
    }
  }
  return {values:values.subarray(0,n*3),runs:runs.subarray(0,n)};
}

function timberColors(rgba:Uint16Array){
  const keys=new BigUint64Array(rgba.buffer,rgba.byteOffset,rgba.length/4);
  const map=new Map<bigint,number>(),palette:number[]=[],values=new Uint8Array(keys.length);
  for(let i=0;i<keys.length;i++){
    const key=keys[i];
    let id=map.get(key);
    if(id===undefined){
      id=map.size;assert(id<256);
      map.set(key,id);palette.push(...rgba.subarray(4*i,4*i+4));
    }
    values[i]=id;
  }
  return {palette,values};
}

async function encode(source:Uint8Array,pavilion?:{name:string;material:'wood'|'goldtile';vertices:number}){
  const bytes=Buffer.from(source.buffer,source.byteOffset,source.byteLength);
  assert(bytes.toString('ascii',0,4)==='glTF'&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length);
  const jsonLength=bytes.readUInt32LE(12),bin=bytes.subarray(28+jsonLength);
  assert.equal(bytes.readUInt32LE(20+jsonLength),bin.length);
  const doc:Document=JSON.parse(bytes.toString('utf8',20,20+jsonLength));
  assert.deepEqual(doc.extensionsUsed,[extension]);
  assert.deepEqual(doc.extensionsRequired,[extension]);
  assert(doc.buffers.length===1&&doc.accessors.every(a=>a.bufferView===undefined&&!a.sparse));
  const all=doc.meshes.flatMap(m=>m.primitives);
  let primitives=all;
  if(pavilion){
    assert.deepEqual(doc.nodes.filter(n=>n.extras?.entityType==='place').map(n=>n.extras?.placeId),['daguanlou']);
    primitives=doc.meshes.filter(m=>m.name===pavilion.name).flatMap(m=>m.primitives);
    assert(primitives.length===1&&doc.materials[primitives[0].material].name===pavilion.material);
    assert(doc.accessors[primitives[0].attributes.POSITION].count===pavilion.vertices);
  }else{
    delete doc.extensionsRequired;
    delete doc.extensionsUsed;
  }
  const original=doc.bufferViews,used=new Set<number>();
  const block=(id:number)=>{
    const v=original[id],start=v.byteOffset??0;
    assert(!used.has(id)&&v.buffer===0&&start+v.byteLength<=bin.length);
    used.add(id);
    return bin.subarray(start,start+v.byteLength);
  };
  doc.bufferViews=[];
  let offset=0;
  const allocate=(bytes:number)=>{
    const id=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes})-1;
    offset+=align4(bytes);
    return id;
  };
  const prefix:Buffer[]=[];
  function copyBlock(id:number){
    const data=block(id);
    prefix.push(data,Buffer.alloc(align4(data.length)-data.length));
    return allocate(data.length);
  }
  for(const image of doc.images??[]){
    assert(image.uri===undefined);
    image.bufferView=copyBlock(image.bufferView);
  }
  if(pavilion)for(const p of all){
    if(p===primitives[0])continue;
    const ext=p.extensions![extension];
    ext.bufferView=copyBlock(ext.bufferView);
  }
  // Pigment triples already repeat well in the original order. Keep them
  // verbatim in the GLB prefix, adding only glTF's required vertex padding.
  const colors=new Map<number,Buffer>();
  for(const p of primitives){
    const id=p.attributes.COLOR_0;
    if(id===undefined||pavilion?.material==='wood')continue;
    const a=doc.accessors[id],byte=a.componentType===5121;
    assert(a.type==='VEC3'&&!colors.has(id)&&(byte?a.normalized:a.componentType===5126&&!a.normalized));
    const raw=Buffer.alloc(a.count*(byte?4:12));
    a.bufferView=allocate(raw.length);
    if(byte)doc.bufferViews[a.bufferView].byteStride=4;
    colors.set(id,raw);prefix.push(raw);
  }
  const prefixBytes=offset;
  const streams:ZoneStream[]=[],planes:{values:Int32Array|Uint8Array;axes:number;runs?:Uint8Array}[]=[];
  let entries=0;
  const d=await (modulePromise??=draco.createDecoderModule());
  const decoder=new d.Decoder();
  for(const type of [d.POSITION,d.NORMAL,d.TEX_COORD])decoder.SkipAttributeTransform(type);
  function read(axes:number,count:number,copy:(ptr:number,size:number)=>boolean){
    const size=count*axes*4,ptr=d._malloc(size);
    try{
      assert(copy(ptr,size));
      const values=new Int32Array(d.HEAP32.buffer,ptr,count*axes).slice();
      const stream=streams[streams.length-1];
      if(pavilion?.material==='wood'&&stream.kind==='POSITION'){
        const compressed=timberPositions(values);
        stream.runs=compressed.runs.length;
        planes.push({...compressed,axes});
        entries+=compressed.values.length+compressed.runs.length;
      }else{
        planes.push({values,axes});
        entries+=values.length;
      }
    }finally{d._free(ptr)}
  }
  try{
    for(const primitive of primitives){
      assert(primitive.mode===4&&primitive.extensions);
      assert.deepEqual(Object.keys(primitive.extensions),[extension]);
      const ext=primitive.extensions[extension],compressed=block(ext.bufferView);
      delete primitive.extensions;
      const model=new d.Mesh();
      try{
        const status=decoder.DecodeArrayToMesh(compressed,compressed.length,model);
        if(!status.ok())throw Error(status.error_msg());
        const vertices=model.num_points();
        for(const [kind,id] of Object.entries(primitive.attributes)){
          const accessor=doc.accessors[id];
          assert(accessor.count===vertices);
          const attribute=decoder.GetAttributeByUniqueId(model,ext.attributes[kind]);
          if(kind==='COLOR_0'&&pavilion?.material==='wood'){
            assert(accessor.type==='VEC4'&&accessor.componentType===5123&&accessor.normalized);
            const size=vertices*8,ptr=d._malloc(size);
            try{
              assert(decoder.GetAttributeDataArrayForAllPoints(model,attribute,d.DT_UINT16,size,ptr));
              const {palette,values}=timberColors(new Uint16Array(d.HEAPU16.buffer,ptr,vertices*4));
              accessor.bufferView=allocate(size);
              streams.push({kind:'RGBA16',count:vertices,palette});
              planes.push({values,axes:1});
              entries+=values.length;
            }finally{d._free(ptr)}
            continue;
          }
          if(kind==='COLOR_0'){
            const target=colors.get(id)!,byte=accessor.componentType===5121;
            const size=vertices*(byte?3:12),ptr=d._malloc(size);
            try{
              assert(decoder.GetAttributeDataArrayForAllPoints(model,attribute,byte?d.DT_UINT8:d.DT_FLOAT32,size,ptr));
              const raw=d.HEAPU8.subarray(ptr,ptr+size);
              if(byte){
                for(let i=0;i<vertices;i++){
                  target[i*4]=raw[i*3];target[i*4+1]=raw[i*3+1];target[i*4+2]=raw[i*3+2];
                }
              }else target.set(raw);
            }finally{d._free(ptr)}
            continue;
          }
          // Refuse a new layout instead of silently dropping an attribute.
          assert(kind==='POSITION'||kind==='NORMAL'||kind==='TEXCOORD_0');
          const axes=kind==='POSITION'?3:2;
          const components=kind==='TEXCOORD_0'?2:3;
          assert(!accessor.normalized&&accessor.type==='VEC'+components&&accessor.componentType===5126);
          accessor.bufferView=allocate(vertices*components*4);
          const transform=kind==='NORMAL'?new d.AttributeOctahedronTransform():new d.AttributeQuantizationTransform();
          try{
            assert(attribute.num_components()===axes&&transform.InitFromAttribute(attribute));
            const bits=transform.quantization_bits();
            assert(bits>=2&&bits<=16);
            if(kind==='NORMAL')streams.push({kind,count:vertices,bits});
            else streams.push({kind,count:vertices,bits,step:Math.fround(transform.range()/((1<<bits)-1)),
              min:Array.from({length:axes},(_,i)=>transform.min_value(i))});
            read(axes,vertices,(ptr,size)=>decoder.GetAttributeDataArrayForAllPoints(model,attribute,d.DT_INT32,size,ptr));
          }finally{d.destroy(transform)}
        }
        const index=doc.accessors[primitive.indices];
        assert(!index.normalized&&index.type==='SCALAR'&&index.count===model.num_faces()*3);
        assert(index.componentType===5125||(index.componentType===5123&&vertices<=65536));
        const small=index.componentType===5123;
        index.bufferView=allocate(index.count*(small?2:4));
        streams.push({kind:small?'U16':'U32',count:index.count,vertices});
        read(1,index.count,(ptr,size)=>decoder.GetTrianglesUInt32Array(model,size,ptr));
      }finally{d.destroy(model)}
    }
  }finally{d.destroy(decoder)}
  assert(used.size===original.length&&(pavilion||doc.accessors.every(a=>a.bufferView!==undefined)));
  doc.buffers=[{byteLength:offset}];
  const json=Buffer.from(JSON.stringify(doc)),padded=align4(json.length);
  const glb=Buffer.alloc(28+padded,32);
  glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length+offset,8);
  glb.writeUInt32LE(padded,12);glb.write('JSON',16);json.copy(glb,20);
  glb.writeUInt32LE(offset,padded+20);glb.write('BIN\0',padded+24);
  const plan:ZonePlan={source:createHash('sha256').update(bytes).digest('hex'),prefix:glb.length+prefixBytes,entries,streams};
  const header=Buffer.from(JSON.stringify(plan));
  const low=Buffer.alloc(entries),extra=Buffer.alloc(entries*3);
  let i=0,j=0;
  for(const [n,{axes,values,runs}] of planes.entries()){
    // Adjacent 8-bit normal pairs benefit from staying together: either
    // component can change abruptly across the leaves of one tree.
    const stream=streams[n];
    if(runs){low.set(runs,i);i+=runs.length}
    if(stream.kind==='RGBA16'){
      low.set(values,i);i+=values.length;
      continue;
    }
    if(stream.kind==='NORMAL'&&stream.bits===8){
      assert(values.every(v=>v>=0&&v<=254));
      low.set(values,i);i+=values.length;
      continue;
    }
    for(let axis=0;axis<axes;axis++)for(let k=axis;k<values.length;k+=axes){
      const delta=values[k]-(k<axes?0:values[k-axes]);
      const code=(delta<<1)^(delta>>31);
      assert(code>=0&&code<0x1000000);
      if(code<254)low[i++]=code;
      else {
        low[i++]=code<65536?254:255;
        extra[j++]=code;extra[j++]=code>>8;
        if(code>=65536)extra[j++]=code>>16;
      }
    }
  }
  assert(i===entries&&entries+header.length+glb.length+prefixBytes+j+12<=16_000_000&&glb.length+offset<=32_000_000);
  const packet=Buffer.concat([Buffer.alloc(12),header,glb,...prefix,low,extra.subarray(0,j)]);
  packet.write('DGZ1');packet.writeUInt32LE(header.length,4);
  packet.writeUInt32LE(packetChecksum(packet.subarray(12)),8);
  return new Uint8Array(packet.buffer,packet.byteOffset,packet.byteLength);
}
