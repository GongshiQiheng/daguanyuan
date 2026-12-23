/** Partition a texture-free Draco GLB by whole primitives. No re-encoding or
 * simplification. Keep place ancestors intact for batch picking and hiding. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {brotliCompressSync, constants} from 'node:zlib';

const sha256=b=>createHash('sha256').update(b).digest('hex');
const packedSize=b=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:8}}).length;
const draco='KHR_draco_mesh_compression';
const structure=new Set(['earth','bankstone','paving','courtbase','stone','wood','screen','plaster','roof','goldroof','thatch','qing_clay','clay']);
function firstView(place,node,material){
 // Keep the welcome tower, land, paths, banks and roofs in every direction.
 // Open water pavilions also need their supporting framework before details.
 return place==='daguanlou'||place==='qujingtongyou'||structure.has(material)||
   (node==='Mobile_landscape'&&material!=='Baked_Mobile_landscape')||
   (['ouxiangxie','dicuiting'].includes(place)&&['darkwood','latticewood'].includes(material));
}

function align4(bytes){return (bytes+3)&~3;}
function pack(g,bin){
 const text=Buffer.from(JSON.stringify(g)),n=align4(text.length),out=Buffer.alloc(28+n+bin.length);
 out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
 out.writeUInt32LE(n,12);out.write('JSON',16);out.fill(32,20,20+n);text.copy(out,20);
 out.writeUInt32LE(bin.length,20+n);out.write('BIN\0',24+n);bin.copy(out,28+n);
 return out;
}

export function splitOverview(source){
 const n=source.readUInt32LE(12);
 const g=JSON.parse(source.subarray(20,20+n).toString()),binary=source.subarray(28+n);
 assert.equal(g.buffers.length,1);assert.equal(g.scenes.length,1);
 assert.deepEqual(g.extensionsUsed,[draco]);
 assert.ok(!g.images&&!g.textures&&!g.animations&&!g.skins);
 assert.ok(g.accessors.every(a=>a.bufferView===undefined&&!a.sparse));
 const owners=new Map();
 function visit(i,place){
  const node=g.nodes[i];place=node.extras?.placeId??place;
  if(node.mesh!==undefined){
   if(!owners.has(node.mesh))owners.set(node.mesh,[]);
   owners.get(node.mesh).push({name:node.name,place});
  }
  for(const j of node.children??[])visit(j,place);
 }
 for(const i of g.scenes[0].nodes)visit(i);
 assert.equal(owners.size,g.meshes.length);
 const seen=new Set(),placeIds=new Set([...owners.values()].flat().map(o=>o.place).filter(Boolean));
 const report={sourceSha256:sha256(source),sourceBrotliBytes:packedSize(source),parts:{}};
 function layer(first){
  const next={...g,materials:[],meshes:[],accessors:[],bufferViews:[]};
  const ids=new Map(),materialIds=new Map(),places=new Set(),parts=[];
  let length=0,triangles=0;
  const accessor=i=>next.accessors.push(g.accessors[i])-1;
  for(const [i,mesh] of g.meshes.entries()){
   const instances=owners.get(i);
   const primitives=[];
   for(const p of mesh.primitives){
    if(instances.some(({place,name})=>firstView(place,name,g.materials[p.material].name))!==first)continue;
    assert.ok(!p.targets&&p.indices!==undefined);
    for(const {place} of instances)if(place)places.add(place);
    const ext=p.extensions[draco],view=g.bufferViews[ext.bufferView],start=view.byteOffset??0;
    assert.ok(!seen.has(ext.bufferView),'Duplicate Draco block');
    seen.add(ext.bufferView);
    const block=binary.subarray(start,start+view.byteLength);
    assert.equal(block.length,view.byteLength);
    const bufferView=next.bufferViews.push({...view,byteOffset:length})-1;
    parts.push(block,Buffer.alloc(align4(block.length)-block.length));length+=align4(block.length);
    if(!materialIds.has(p.material))materialIds.set(p.material,next.materials.push(g.materials[p.material])-1);
    triangles+=g.accessors[p.indices].count/3;
    const attributes=Object.fromEntries(Object.entries(p.attributes).map(([key,id])=>[key,accessor(id)]));
    primitives.push({...p,attributes,material:materialIds.get(p.material),indices:accessor(p.indices),extensions:{[draco]:{...ext,bufferView}}});
   }
   if(primitives.length)ids.set(i,next.meshes.push({...mesh,primitives})-1);
  }
  // Preserve the complete node hierarchy, including transforms and extras.
  // Undefined mesh references are omitted by JSON.stringify.
  next.nodes=g.nodes.map(node=>({...node,mesh:ids.get(node.mesh)}));
  next.buffers=[{byteLength:length}];
  const bytes=pack(next,Buffer.concat(parts));
  if(first)assert.deepEqual(places,placeIds);
  report.parts[first?'shell':'accents']={sha256:sha256(bytes),bytes:bytes.length,brotliBytes:packedSize(bytes),triangles,blocks:next.bufferViews.length,places:[...places].sort()};
  return bytes;
 }
 const shell=layer(true),accents=layer(false);
 assert.equal(seen.size,g.bufferViews.length);
 return {shell,accents,report};
}
