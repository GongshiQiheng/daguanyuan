/** Externalize identical character maps across LODs; preserve every geometry/morph/skin byte. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {prepareCharacterPortraits} from './prepare_character_portraits.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
// Compare both the binary payload and its uses. A wrong remapped Draco,
// morph or inverse-bind view can leave a syntactically valid, broken GLB.
function verifyDelivery(source,target,expectedMaps){
 const decode=bytes=>{
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+size));
  const bin=bytes.subarray(28+size);
  function resolveViews(value){
   if(!value||typeof value!=='object')return;
   for(const [key,item] of Object.entries(value)){
    if(key==='bufferView'){
     const {byteOffset=0,byteLength,...meta}=doc.bufferViews[item];
     assert(byteOffset+byteLength<=bin.length);
     value[key]={...meta,sha256:hash(bin.subarray(byteOffset,byteOffset+byteLength))};
    }else resolveViews(item);
   }
  }
  const content={nodes:doc.nodes,skins:doc.skins,meshes:doc.meshes,accessors:doc.accessors,animations:doc.animations};
  resolveViews(content);
  return {content,images:doc.images};
 };
 const before=decode(source),after=decode(fs.readFileSync(target));
 assert.deepEqual(before.content,after.content,'Rig or geometry changed in '+target);
 assert.equal(after.images.length,before.images.length);
 for(const [i,image] of after.images.entries()){
  const file=path.resolve(path.dirname(target),image.uri);
  assert.equal(file,path.resolve(expectedMaps[i]));
  assert.equal(hash(fs.readFileSync(file)),path.parse(file).name);
 }
}
const directory='public/textures/characters-shared';fs.mkdirSync(directory,{recursive:true});
fs.mkdirSync('public/models/characters-stream',{recursive:true});
const encoded=new Map(),reports=[],sources=new Map();
const {characters:extras,periodVariants}=JSON.parse(fs.readFileSync('config/character-extras.json','utf8'));
const variants=JSON.parse(fs.readFileSync('public/textures/characters/periods.json','utf8')).files;
assert.deepEqual(variants.map(v=>v.variant).sort(),Object.keys(periodVariants).sort());
const main=JSON.parse(fs.readFileSync('config/simulation.characters.json','utf8')).characters;
for(const agent of [...Object.keys(main),...Object.keys(extras),...Object.keys(periodVariants)])for(const suffix of (main[agent]?['','-low']:['-low'])){
 const source=`public/models/characters/${agent}${suffix}.glb`,target=`public/models/characters-stream/${agent}${suffix}.glb`;
 const input=fs.readFileSync(source),size=input.readUInt32LE(12),doc=JSON.parse(input.subarray(20,20+size)),bin=input.subarray(28+size),removed=new Set(),maps=[];
 const period=periodVariants[agent];
 if(period){
  const entry=variants.find(v=>v.variant===agent);
  assert(entry.agent===period.agent&&entry.path===source&&hash(input)===entry.sha256,'period source '+agent);
  assert(doc.nodes.some(n=>n.name===period.agent&&n.extras?.periodVariant===agent),'stage ID '+agent);
 }
 for(const image of doc.images??[]){
  if(image.bufferView===undefined)throw Error('Expected reviewed self-contained source character');
  const view=doc.bufferViews[image.bufferView],original=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength),key=hash(original);
  if(!encoded.has(key)){
   const jpeg=image.mimeType==='image/jpeg';
   const pixels=jpeg?await sharp(original).webp({quality:92,effort:6}).toBuffer():original;
   const extension=jpeg?'webp':'png',sha256=hash(pixels),file=`${directory}/${sha256}.${extension}`;
   fs.writeFileSync(file,pixels);
   const provenance=image.name==='Authored woven silk'?[]:image.name==='brown_eye'?['assets/characters/makehuman/provenance.json']:['assets/characters/style3d/provenance.json'];
   const modifications=jpeg?'JPEG -> WebP quality92, unchanged dimensions; identical textures shared across high/low characters.':'Lossless relocation of original PNG; unchanged alpha and dimensions.';
   sources.set(key,{source,sourcePixelSha256:key,sha256,provenance,modifications,manifests:new Set()});
   encoded.set(key,{file,bytes:pixels.length,mimeType:jpeg?'image/webp':'image/png'});
  }
  const group=period?'periods':main[agent]?'manifest':'extras';
  sources.get(key).manifests.add('public/textures/characters/'+group+'.json');
  const delivery=encoded.get(key);maps.push(delivery.file);removed.add(image.bufferView);delete image.bufferView;image.uri=path.relative(path.dirname(target),delivery.file).replaceAll('\\','/');image.mimeType=delivery.mimeType;
 }
 const used=new Set();function scan(value){if(!value||typeof value!=='object')return;for(const [k,v]of Object.entries(value)){if(k==='bufferView')used.add(v);else scan(v);}}scan(doc);for(const index of used)removed.delete(index);
 const remap=new Map(),views=[],chunks=[];let offset=0;
 for(const [index,view]of doc.bufferViews.entries()){
  if(removed.has(index))continue;
  const data=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength),padding=(4-data.length%4)%4;
  remap.set(index,views.length);views.push({...view,byteOffset:offset});chunks.push(data,Buffer.alloc(padding));offset+=data.length+padding;
 }
 function rewrite(value){if(!value||typeof value!=='object')return;for(const [k,v]of Object.entries(value)){if(k==='bufferView')value[k]=remap.get(v);else rewrite(v);}}
 rewrite(doc);doc.bufferViews=views;doc.buffers=[{byteLength:offset}];
 if(doc.images.some(i=>i.mimeType==='image/webp')){
  doc.extensionsUsed=[...new Set([...(doc.extensionsUsed??[]),'EXT_texture_webp'])];
  doc.extensionsRequired=[...new Set([...(doc.extensionsRequired??[]),'EXT_texture_webp'])];
  for(const texture of doc.textures??[])if(doc.images[texture.source]?.mimeType==='image/webp'){texture.extensions={...texture.extensions,EXT_texture_webp:{source:texture.source}};delete texture.source;}
 }
 let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
 const header=Buffer.alloc(20),binary=Buffer.alloc(8);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);binary.writeUInt32LE(offset);binary.writeUInt32LE(0x004e4942,4);
 const bytes=Buffer.concat([header,json,binary,...chunks]);fs.writeFileSync(target,bytes);
 verifyDelivery(input,target,maps);
 reports.push({source,variant:period?agent:undefined,sourceSha256:hash(input),target,sha256:hash(bytes),sourceBytes:input.length,geometryBytes:bytes.length,maps:[...new Set(maps)],unchangedGeometryMorphsAndSkinBytes:true});
 console.log(target,(bytes.length/1048576).toFixed(2)+' MiB geometry');
}
for(const [key,entry] of sources){
 const {manifests,provenance,...details}=entry;
 const sourceLicenseEvidence=[...manifests,...provenance].join('; ');
 fs.writeFileSync(encoded.get(key).file+'.json',JSON.stringify({...details,sourceLicenseEvidence})+'\n');
}
fs.mkdirSync('reports/characters/silk',{recursive:true});
fs.writeFileSync('reports/characters/silk/character-delivery.json',JSON.stringify({models:reports,sharedMaps:[...encoded.values()].map(e=>({...e,sha256:hash(fs.readFileSync(e.file))})),uniqueMapBytes:[...encoded.values()].reduce((n,e)=>n+e.bytes,0)},null,2)+'\n');
await prepareCharacterPortraits();
