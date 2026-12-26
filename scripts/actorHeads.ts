import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {GLTF} from '@gltf-transform/core';
import type {Plugin} from 'vite';
import type {AssetIndex} from '../src/loading/firstDelivery';

const draco='KHR_draco_mesh_compression';
const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const cast=['daiyu','baoyu','baochai','wangxifeng'];

function document(bytes:Buffer){
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const end=20+bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16),0x4e4f534a);
  assert.equal(bytes.readUInt32LE(end+4),0x004e4942);
  const gltf=JSON.parse(bytes.subarray(20,end).toString()) as GLTF.IGLTF;
  const bin=bytes.subarray(end+8);
  assert.equal(bytes.readUInt32LE(end),bin.length);
  assert.equal(gltf.buffers?.length,1);
  return {gltf,bin};
}

// The streamed head's frame, expression channels and material bindings
// match the existing player. Keep the two high-density surfaces and their
// sparse targets only. No duplicate eyes, rig, cloth, textures or scripts.
export function packActorHead(id:string,full:Buffer,base:Buffer){
  const {gltf,bin}=document(full),low=document(base).gltf;
  const accessors:GLTF.IAccessor[]=[],bufferViews:GLTF.IBufferView[]=[];
  const nodes:GLTF.INode[]=[],meshes:GLTF.IMesh[]=[];
  const chunks:Buffer[]=[];
  let offset=0;
  function copyView(old:number){
    const view=gltf.bufferViews![old];
    assert.equal(view.buffer,0);
    const {byteOffset=0,byteLength}=view;
    assert(byteOffset>=0&&byteLength>0&&byteOffset+byteLength<=bin.length);
    const index=bufferViews.push({...view,byteOffset:offset})-1;
    const padding=(4-byteLength%4)%4;
    chunks.push(bin.subarray(byteOffset,byteOffset+byteLength),Buffer.alloc(padding));
    offset+=byteLength+padding;
    return index;
  }
  function copyAccessor(old:number){
    const a=structuredClone(gltf.accessors![old]);
    if(a.bufferView!==undefined)a.bufferView=copyView(a.bufferView);
    if(a.sparse){
      for(const item of [a.sparse.indices,a.sparse.values])item.bufferView=copyView(item.bufferView);
    }
    return accessors.push(a)-1;
  }
  for(const suffix of ['face','cranium_Combed_dark_hair']){
    const name=id+'_'+suffix;
    const node=gltf.nodes!.find(n=>n.name===name),existing=low.nodes!.find(n=>n.name===name);
    assert(node?.mesh!==undefined&&existing?.mesh!==undefined&&!node.children&&node.skin===undefined);
    for(const prop of ['matrix','rotation','translation','scale'] as const)assert.deepEqual(node[prop],existing[prop]);
    const mesh=gltf.meshes![node.mesh],compact=low.meshes![existing.mesh];
    assert.equal(mesh.primitives.length,1);
    const p=mesh.primitives[0],q=compact.primitives[0];
    assert.deepEqual(mesh.extras?.targetNames,compact.extras?.targetNames);
    assert.deepEqual(Object.keys(p.attributes).sort(),Object.keys(q.attributes).sort());
    assert.equal(gltf.materials![p.material!].name,low.materials![q.material!].name);
    const compressed=p.extensions?.[draco] as {bufferView:number};
    assert(compressed&&p.indices!==undefined);
    compressed.bufferView=copyView(compressed.bufferView);
    delete p.material;
    p.indices=copyAccessor(p.indices);
    for(const attributes of [p.attributes,...p.targets??[]])
      for(const key of Object.keys(attributes))attributes[key]=copyAccessor(attributes[key]);
    nodes.push({name,mesh:meshes.push(mesh)-1});
  }
  const result:GLTF.IGLTF={
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes,meshes,accessors,bufferViews,
    buffers:[{byteLength:offset}],extensionsUsed:[draco],extensionsRequired:[draco],
  };
  const json=Buffer.from(JSON.stringify(result)),length=(json.length+3)&~3;
  const header=Buffer.alloc(28+length,32);
  full.copy(header,0,0,20);
  header.writeUInt32LE(header.length+offset,8);
  header.writeUInt32LE(length,12);
  json.copy(header,20);
  header.writeUInt32LE(offset,20+length);
  header.writeUInt32LE(0x004e4942,24+length);
  return Buffer.concat([header,...chunks]);
}

export function actorHeadFiles(root:string){
  const index:AssetIndex=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8')).entries;
  function verified(file:string){
    const path='models/characters-stream/'+file+'.glb';
    const bytes=readFileSync(join(root,'public',path));
    assert(index[path]?.bytes===bytes.length&&index[path].sha256===sha(bytes),'Unverified cast file '+path);
    return bytes;
  }
  return cast.map(id=>{
    const source=packActorHead(id,verified(id),verified(id+'-low')),sha256=sha(source);
    const path='assets/actor-head-'+id+'-'+sha256.slice(0,20)+'.bin';
    return {id,source,entry:{path,sha256,bytes:source.length}};
  });
}

export function actorHeads(root:string):Plugin{
  const files=actorHeadFiles(root);
  const index=Object.fromEntries(files.map(f=>[f.id,f.entry]));
  let dev=false;
  return {
    name:'garden-actor-heads',
    config(_,env){
      dev=env.command==='serve';
      return {define:{__GARDEN_HEADS__:JSON.stringify(index)}};
    },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const path=req.url?.split('?')[0],file=files.find(f=>'/'+f.entry.path===path);
        if(!file)return next();
        res.setHeader('Content-Type','application/octet-stream');
        res.setHeader('Content-Length',file.source.length);
        res.end(file.source);
      });
    },
    buildStart(){
      if(dev)return;
      for(const {entry:{path},source} of files)
        this.emitFile({type:'asset',fileName:path,name:path.slice('assets/'.length),source});
    },
  };
}
