/** node scripts/demo-cast/build.mjs [--check]
 * The regular Blender preview path supports the extras at full subdivision.
 * Give it a private project root, including the public/ and evidence folders.
 * No mother scene, production build, external models or network access.
 */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
process.chdir(root);
const preview='.local/demo-cast/studio',folder='assets/demo-cast';
const script='scripts/demo-cast/build.mjs',generator='blender/build_simulation_characters.py';
const inputs=[generator,'blender/character_anatomy.py','blender/style3d_clothing.py',
  'config/simulation.characters.json','config/character-extras.json'];
const roles=['qingwen','xiaohong','zhuier'];
// Keep the measured height and joints, and change the portrait data before
// subdivision so the eyelids, lashes and expression keys all follow the fit.
const fittings={
  qingwen:{brow:'#512F30',tilt:.075,lip:'#B34F54',smile:.0014,
    shape:{aperture:1.075,lipWidth:.98,cheek:.0037,arch:.12,nose:.0004}},
  xiaohong:{fringe:'sweep',width:.006,tilt:.025,brow:'#4E322D',hair:'#35211E',
    shape:{aperture:1.145,arch:-.28,cheek:.0035,lipWidth:.99,jawLength:.965}},
  zhuier:{fringe:'calm',width:-.034,taper:.143,tilt:-.006,skin:'#E5B896',brow:'#5D4036',
    shape:{aperture:1.195,jawLength:1.064,nose:-.0024,arch:-.28,cheek:.0027}},
};
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function record(path){
  const raw=readFileSync(path);
  return {path,bytes:raw.length,sha256:hash(raw)};
}
const sources=['makehuman','mpfb'].map(name=>{
  const path='assets/characters/'+name+'/provenance.json';
  const {assetId,author,license,files}=read(path);
  for(const file of files)assert.equal(record(file.path).sha256,file.sha256,file.path);
  return {...record(path),assetId,author,license};
});
const studio=path=>resolve(preview,path);
function build(){
  for(const path of inputs){
    mkdirSync(dirname(studio(path)),{recursive:true});
    copyFileSync(path,studio(path));
  }
  for(const dir of ['assets/characters/makehuman','assets/characters/mpfb'])cpSync(dir,studio(dir),{recursive:true});
  const config=studio('config/character-extras.json'),design=read(config);
  for(const id of roles){
    const {shape,...styling}=fittings[id];
    Object.assign(design.characters[id],styling);
    Object.assign(design.characters[id].shape,shape);
  }
  writeFileSync(config,JSON.stringify(design));
  const blender=process.env.BLENDER_BIN||resolve('.tools/blender-4.5.9/Blender.app/Contents/MacOS/Blender');
  const models=[];
  for(const id of roles){
    const {status,error}=spawnSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',studio(generator)],{
      cwd:studio('.'),stdio:'inherit',env:{...process.env,GARDEN_CHARACTER_PREVIEW:id,GARDEN_CHARACTER_LOW:''},
    });
    if(error)throw error;
    assert.equal(status,0,'Blender preview failed for '+id);
    const source=readFileSync(studio('.local/cast/'+id+'-preview.glb'));
    models.push([id,shareImages(source)]);
  }
  mkdirSync(folder,{recursive:true});
  for(const [id,model] of models)writeFileSync(folder+'/'+id+'.glb',model);
}
function inspect(bytes){
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const size=bytes.readUInt32LE(12);
  return {doc:JSON.parse(bytes.subarray(20,20+size)),bin:bytes.subarray(28+size)};
}
const viewBytes=(bin,{byteOffset=0,byteLength})=>bin.subarray(byteOffset,byteOffset+byteLength);
function shareImages(source){
  // Only the two unmodified, already reviewed PNG maps are allowed. Keep the
  // Blender Draco and morph streams intact when remapping view indices.
  const {doc,bin}=inspect(source);
  const removed=new Set();
  for(const image of doc.images){
    const src=viewBytes(bin,doc.bufferViews[image.bufferView]);
    assert.equal(image.mimeType,'image/png');
    const name=hash(src)+'.png';
    assert.deepEqual(src,readFileSync('public/textures/characters-shared/'+name));
    removed.add(image.bufferView);
    delete image.bufferView;
    image.uri='../../textures/characters-shared/'+name;
  }
  const originalViews=doc.bufferViews,views=[],chunks=[],indices=new Map();
  let size=0;
  for(const [i,view] of doc.bufferViews.entries()){
    if(removed.has(i))continue;
    const data=viewBytes(bin,view),padding=Buffer.alloc((4-data.length%4)%4);
    indices.set(i,views.length);
    views.push({...view,byteOffset:size});
    chunks.push(data,padding);
    size+=data.length+padding.length;
  }
  function remap(obj){
    if(!obj||typeof obj!=='object')return;
    for(const [name,value] of Object.entries(obj)){
      if(name==='bufferView'){
        assert(indices.has(value));
        obj[name]=indices.get(value);
      }else remap(value);
    }
  }
  remap(doc);
  doc.bufferViews=views;
  doc.buffers=[{byteLength:size}];
  const json=Buffer.from(JSON.stringify(doc));
  const spaces=Buffer.alloc((4-json.length%4)%4,32);
  const head=Buffer.from(source.subarray(0,20)),body=Buffer.alloc(8);
  head.writeUInt32LE(28+json.length+spaces.length+size,8);
  head.writeUInt32LE(json.length+spaces.length,12);
  body.writeUInt32LE(size,0);
  body.writeUInt32LE(0x004e4942,4);
  const bytes=Buffer.concat([head,json,spaces,body,...chunks]);
  const after=inspect(bytes);
  for(const [i,j] of indices){
    assert.deepEqual(viewBytes(bin,originalViews[i]),viewBytes(after.bin,after.doc.bufferViews[j]));
  }
  return bytes;
}
function modelRecord(id){
  const file=folder+'/'+id+'.glb',path='public/models/characters-stream/'+id+'-low.glb';
  const high=inspect(readFileSync(file)).doc,low=inspect(readFileSync(path)).doc;
  const node=(doc,part)=>doc.nodes.find(n=>n.name===id+part);
  assert.equal(node(high,'').extras.detailLevel,'high');
  const primitive=(doc,part)=>doc.meshes[node(doc,part).mesh].primitives[0];
  const count=(doc,part)=>doc.accessors[primitive(doc,part).attributes.POSITION].count;
  for(const part of ['_face','_brows','_lashes','_leftHand','_rightHand']){
    const names=doc=>doc.meshes[node(doc,part).mesh].extras.targetNames;
    assert.deepEqual(names(low),names(high));
  }
  assert(count(high,'_face')>count(low,'_face')*3);
  for(const side of ['left','right']){
    assert(count(high,'_'+side+'Hand')>count(low,'_'+side+'Hand'));
    for(const name of ['Arm','Forearm']){
      const part='_'+side+name;
      assert.deepEqual(node(high,part).translation,node(low,part).translation);
    }
  }
  assert.deepEqual(high.images.map(i=>i.uri).sort(),low.images.map(i=>i.uri).sort());
  const maps=high.images.map(({uri})=>{
    assert.match(uri,/^\.\.\/\.\.\/textures\/characters-shared\/[0-9a-f]{64}\.png$/);
    const ref=record('public/'+uri.slice(6));
    assert(uri.endsWith(ref.sha256+'.png'));
    return ref;
  });
  const triangles=high.meshes.reduce((n,m)=>n+m.primitives.reduce((s,p)=>s+high.accessors[p.indices].count/3,0),0);
  return {id,...record(file),triangles,faceVertices:count(high,'_face'),handVertices:count(high,'_leftHand'),maps};
}
const check=process.argv.includes('--check');
if(!check)build();
const manifest={purpose:'第二十六至二十八回试玩样章。相貌、身量、服饰与动作均为舞台设计。',sources,
  inputs:[script,...inputs].map(record),fittings,models:roles.map(modelRecord)};
const target=folder+'/manifest.json';
if(check)assert.deepEqual(read(target),manifest);
else writeFileSync(target,JSON.stringify(manifest,null,2)+'\n');
for(const m of manifest.models)console.log(m.id,m.triangles+' triangles',m.bytes+' bytes',m.sha256);
