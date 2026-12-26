/** First-view and spatial LODs. Never modify the Blender masters or source GLBs. */
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {dedup,weld,simplifyPrimitive,prune,draco,getBounds} from '@gltf-transform/functions';
import {MeshoptSimplifier as simplifier} from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {brotliCompressSync,constants} from 'node:zlib';
import {bakeSky} from './fast_garden_shade.mjs';
import {buildTowerExterior} from './fast_tower.mjs';
import {groupBeds,buildSectors,triangles} from './fast_sunwen_layers.mjs';

await simplifier.ready;
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
 'draco3d.decoder':await draco3d.createDecoderModule(),'draco3d.encoder':await draco3d.createEncoderModule(),
});
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(readFileSync('public/scene-manifest.json'));
const model=name=>'public/models/'+name+'.glb';
const read=name=>io.read(model(name));
const reports=[],outputs=new Map();
// Vite serves public/ verbatim. Pack only the transforms used by the scene
// into one shared import. Preserve the per-prototype order, including trees.
const urbanSource='public/urban-context.json',urbanInput=readFileSync(urbanSource);
const urban=JSON.parse(urbanInput);
const placements={};
for(const {kind,position,rotation,scale} of urban.instances){
 const values=[...position,rotation,...scale];
 if(values.length!==7||!values.every(Number.isFinite))throw Error('Invalid urban transform '+kind);
 (placements[kind]??=[]).push(values);
}
outputs.set('config/urban-instances-fast.json',JSON.stringify({
 source:urbanSource,sourceSha256:hash(urbanInput),revision:urban.revision,model:urban.model,placements,
})+'\n');
const geometry=doc=>doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives());
const nodes=doc=>JSON.stringify(doc.getRoot().listNodes().map(n=>[n.getName(),n.getExtras(),n.getTranslation(),n.getRotation(),n.getScale()]));
const bounds=doc=>getBounds(doc.getRoot().listScenes()[0]);

async function pigments(doc){
 const colors=new Map();
 for(const material of doc.getRoot().listMaterials()) {
  material.setExtras({...material.getExtras(),deliveryPigment:true});
  const texture=material.getBaseColorTexture();
  if(texture) {
   if(!colors.has(texture)) {
    const {data,info}=await sharp(texture.getImage()).resize(16,16,{fit:'fill'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const rgb=[0,0,0];let weight=0;
    for(let i=0;i<data.length;i+=info.channels){
     const a=data[i+3]/255;weight+=a;
     for(let c=0;c<3;c++){const s=data[i+c]/255;rgb[c]+=(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)*a;}
    }
    colors.set(texture,rgb.map(c=>c/Math.max(weight,1)));
   }
   const factor=material.getBaseColorFactor(), rgb=colors.get(texture);
   material.setBaseColorFactor([factor[0]*rgb[0],factor[1]*rgb[1],factor[2]*rgb[2],factor[3]]);
  }
  for(const slot of ['BaseColor','Normal','Occlusion','Emissive','MetallicRoughness'])material['set'+slot+'Texture'](null);
 }
}

async function deliver(target,doc,sources,method,metrics={},sector=false){
 const before=triangles(doc);
 const textureHashes=d=>d.getRoot().listTextures().map(t=>hash(t.getImage())).sort();
 const originals=textureHashes(doc);
 const sourceBounds=bounds(doc);
 if(sector)doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({
  method:KHRDracoMeshCompression.EncoderMethod.SEQUENTIAL,encodeSpeed:3,decodeSpeed:4,
  quantizationBits:{POSITION:16,NORMAL:11,COLOR:8,TEX_COORD:14,GENERIC:12},
 });
 else {
  // Compress the static, shared opening view more tightly without dropping
  // another face or reducing coordinate, colour or normal precision.
  const overview=target===model('overview-fast');
  await doc.transform(draco({method:'edgebreaker',encodeSpeed:overview?1:3,decodeSpeed:overview?1:4,quantizePosition:14,quantizeNormal:8,quantizeColor:8}));
 }
 const bytes=Buffer.from(await io.writeBinary(doc)),decoded=await io.readBinary(bytes);
 const packed=brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:8}});
 if(JSON.stringify(originals)!==JSON.stringify(textureHashes(decoded)))throw Error('Texture integrity failure '+target);
 if(!sector&&originals.length)throw Error('Unexpected map '+target);
 if(sector&&before!==triangles(decoded))throw Error('Lost sector geometry '+target+' '+before+' -> '+triangles(decoded));
 const deliveredBounds=bounds(decoded);
 for(const p of geometry(decoded)){
  if(!p.getIndices().getCount()||!p.getAttribute('POSITION').getArray().every(Number.isFinite))throw Error('Invalid primitive '+target);
 }
 reports.push({sources:sources.map(name=>({file:model(name),sha256:hash(readFileSync(model(name)))})),target,sha256:hash(bytes),bytes:bytes.length,brotliBytes:packed.length,triangles:triangles(decoded),sourceBounds,deliveredBounds,textureRequests:0,embeddedMaps:originals,method,...metrics});
 outputs.set(target,bytes);
 console.log(target,triangles(decoded),'triangles',packed.length,'bytes (br)');
}

async function fast(name,doc,landscape=false){
 const before=nodes(doc),sourceTriangles=triangles(doc),originalBounds=bounds(doc);
 await pigments(doc);
 // Drop unused seams before welding. Keep smooth normals on the continuous
 // ground, tree crowns and rocks. Other faces use glTF flat-shaded normals.
 for(const p of geometry(doc)){
  p.setAttribute('TEXCOORD_0',null);
  if(!/^(earth|limestone|gardenstone|Mobile_VertexColor|Sunwen21_Root_Surface)$/.test(p.getMaterial().getName()))p.setAttribute('NORMAL',null);
 }
 await doc.transform(dedup(),weld());
 const towerSurfaces=new Set(doc.getRoot().listNodes()
  .filter(n=>n.getName().includes('daguanlou')&&n.getExtras().preserveEnvelope)
  .flatMap(n=>n.getMesh()?.listPrimitives()??[]));
 for(const p of geometry(doc)){
  const m=p.getMaterial().getName();
  if(p.getIndices().getCount()<=180||['earth','paving','Sunwen21_Root_Surface','roof','goldroof','screen'].includes(m))continue;
  if(towerSurfaces.has(p)||/^(?:Sunwen18_.*_(?:paper|wood|stone|jade)|darkwood|cutstone)$/.test(m))continue;
  const leaves=/^botanical_/.test(m);
  const structure=/^floor|roof|tiledark|tilelight|courtbase|^screen|^plaster|^Baked_|^Sunwen18_/.test(m);
  const settings=landscape?{ratio:.055,error:.012,lockBorder:false}
   :leaves?{ratio:.27,error:.002,lockBorder:false}
   :structure?{ratio:.35,error:.00035,lockBorder:true}
   :{ratio:.28,error:.0015,lockBorder:true};
  // Small isolated decorative meshes must survive even if every triangle
  // falls below the screen error threshold.
  const keep=p.clone();
  simplifyPrimitive(p,{simplifier,...settings});
  if(!p.getIndices().getCount()){
   p.setIndices(keep.getIndices());
   for(const key of keep.listSemantics())p.setAttribute(key,keep.getAttribute(key));
  }
  keep.dispose();
 }
 const tower=name==='overview-low'?buildTowerExterior(doc,manifest):undefined;
 const shade=name==='overview-low'?bakeSky(doc):null;
 await doc.transform(prune({keepLeaves:true,keepExtras:true}));
 if(before!==nodes(doc))throw Error('Semantic nodes or placement changed '+name);
 const target=model(landscape?'sunwen-landscape-fast':name.replace('-low','-fast'));
 const towerSources=tower?['scripts/fast_tower.mjs','blender/r8_architecture.py','blender/qing_enclosures.py','blender/reference_world.py','blender/spatial_world.py','data/canon/places.json','data/canon/sources.json'].map(file=>({file,sha256:hash(readFileSync(file))})):undefined;
 const towerInterpretation=tower?{
  name:'大观楼',sourceRef:'reference-world-daguanlou',chapter:18,
  evidence:'第十八回给出了正楼的名称。手绘简体字形依项目地点名。',
  design:'正楼门楣的题匾位置、右起横排、青绿金饰、牌坊菱花、屋脊和院墙做法均为远景美术设计。笔画由项目内的折线坐标直接建模，未引用字库。',
 }:undefined;
 await deliver(target,doc,[name],'Structure-aware weld, flat hard surfaces, locked architectural borders, linear-light pigments, Draco',{sourceTriangles,originalBounds,shade,tower,towerSources,towerInterpretation});
}

const landscape=await read('sunwen-landscape'),architecture=await read('sunwen-architecture');
groupBeds(landscape,manifest.places);
await landscape.transform(prune({keepAttributes:true}));
await buildSectors({architecture,landscape,manifest,save:(id,doc)=>deliver(
 model('sunwen-fast/'+id),doc,['sunwen-architecture','sunwen-landscape'],
 'Full-detail ornaments and planted beds by authored place. Unassigned root clusters use nearest place for delivery only.',
 {fullDetailTriangles:triangles(doc)},true)});
await fast('overview-low',await read('overview-low'));
await fast('sunwen-architecture-low',await read('sunwen-architecture-low'));
await fast('sunwen-landscape',landscape,true);
// Only the opening camera uses this atlas. The original full and mobile
// versions remain available at close range and keep their licensed records.
const atlas='public/textures/vegetation/canopy-atlas.webp';
const preview='public/textures/vegetation/canopy-atlas-fast.webp';
const origin=JSON.parse(readFileSync(atlas+'.json'));
if(hash(readFileSync(atlas))!==origin.sha256)throw Error('Tree atlas source changed');
const thumbnail=await sharp(atlas).resize(96*origin.columns,96*origin.rows).webp({quality:76,alphaQuality:72,effort:5}).toBuffer();
outputs.set(preview,thumbnail);
outputs.set(preview+'.json',JSON.stringify({
 source:atlas,sourceSha256:origin.sha256,sourceLicenseEvidence:atlas+'.json',
 sha256:hash(thumbnail),tile:96,columns:origin.columns,rows:origin.rows,
 origin:'Project-authored local tree renders, downsampled for the opening view. See source atlas for all cameras and per-tile provenance.',
 method:'Lanczos3 downsample to 96px tiles; WebP quality 76, alpha 72'
},null,2)+'\n');
const initial=reports.filter(r=>r.target.endsWith('-fast.glb')).reduce((n,r)=>n+r.brotliBytes,0);
if(initial>1400000)throw Error('First-view geometry over 1.4MB Brotli: '+initial);
// These are data textures. Keep every original channel, including RGB under
// zero alpha in the shore mask, which WebP encoders can silently discard.
const textureReports=[];
for(const [name,ext] of [['garden-ground-zones','webp'],['pond-normal','webp'],['surface-zones','png']]){
 const source='public/textures/ground/'+name+'.png';
 const target='public/textures/ground/'+name+'-fast.'+ext;
 const input=readFileSync(source),provenance=JSON.parse(readFileSync(source+'.json'));
 if(hash(input)!==provenance.sha256)throw Error('Unverified ground texture '+source);
 const lossless=ext==='webp'?sharp(input).webp({lossless:true,effort:6})
  :sharp(input).png({compressionLevel:9,adaptiveFiltering:true,palette:false});
 const bytes=await lossless.toBuffer();
 const pixels=data=>sharp(data).raw().toBuffer({resolveWithObject:true});
 const original=await pixels(input),decoded=await pixels(bytes);
 const {width,height,channels}=original.info;
 if(bytes.length>=input.length||!decoded.data.equals(original.data)||decoded.info.width!==width||
  decoded.info.height!==height||decoded.info.channels!==channels)throw Error('Ground texture mismatch '+source);
 const record={
  source,sourceSha256:hash(input),sourceLicenseEvidence:source+'.json',target,sha256:hash(bytes),
  sourceBytes:input.length,bytes:bytes.length,width,height,channels,rawPixelSha256:hash(decoded.data),
  origin:provenance.origin,method:ext==='webp'?'Lossless WebP, effort 6':'PNG, level 9, adaptive filtering, no palette',
 };
 textureReports.push(record);
 outputs.set(target,bytes);
 outputs.set(target+'.json',JSON.stringify(record,null,2)+'\n');
 console.log(target,bytes.length,'bytes, identical decoded channels');
}
for(const [target,bytes] of outputs){
 mkdirSync(dirname(target),{recursive:true});
 writeFileSync(target,bytes);
}
const report='reports/acceptance/garden-streaming/fast-models.json';
mkdirSync(dirname(report),{recursive:true});
writeFileSync(report,JSON.stringify({interpretation:'Runtime LOD and sector delivery only. No new literary or architectural evidence.',manifestSha256:hash(readFileSync('public/scene-manifest.json')),brotliQuality:8,initial,models:reports,textures:textureReports},null,2)+'\n');

await import('./prepare_fast_courts.mjs');
await import('./prepare_courtyard_door.mjs');
await import('./prepare_overview.mjs');
