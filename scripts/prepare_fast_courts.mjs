/**
 * Pack each dense court into a base plus a deferred finish. Keep UVs, colour,
 * winding, metadata and all image bytes. Never run an already reduced LOD
 * through a blanket mesh weld: even the Draco encoder can drop small faces.
 */
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {brotliCompressSync,constants} from 'node:zlib';
import {getBounds,NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression as Draco} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import {checkTowerRoof,finishRoles,highFoliage,readGlb,splitCourt,writeGlb} from './split_courts.mjs';

const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
 'draco3d.decoder':await draco.createDecoderModule(),'draco3d.encoder':await draco.createEncoderModule(),
});
const sha=b=>createHash('sha256').update(b).digest('hex');
const br=b=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:8}}).byteLength;
const extension='KHR_draco_mesh_compression';
const attr=(p,key)=>p.getAttribute(key).getArray();
// Decoded fingerprints include the complete attributes (including colours
// and normals), the ordered indices, material binding and world transform.
function fingerprints(root){
 return root.listNodes().filter(n=>n.getMesh()).map(n=>sha(JSON.stringify([
  n.getName(),n.getWorldMatrix(),n.getMesh().getName(),n.getMesh().listPrimitives().map(p=>[
   p.getMaterial().getName(),p.getMode(),sha(p.getIndices().getArray()),
   p.listSemantics().sort().map(k=>[k,sha(attr(p,k))]),
  ]),
 ])));
}
const triangles=root=>root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((v,p)=>v+p.getIndices().getCount()/3,0);
const digest=items=>sha(items.sort().join('/'));
// Draco may rotate triangle corners, but must preserve winding, multiplicity
// and the source position/UV association. Vertex order is free to change.
function faces(p,ids){
 const a=p.getIndices().getArray(),keys=new BigUint64Array(a.length/3);
 if(ids.length>=2**21)throw Error('Triangle key overflow');
 for(let i=0;i<a.length;i+=3){
  let x=ids[a[i]],y=ids[a[i+1]],z=ids[a[i+2]];
  if(y<x&&y<=z)[x,y,z]=[y,z,x];
  else if(z<x&&z<y)[x,y,z]=[z,x,y];
  keys[i/3]=(BigInt(x)<<42n)|(BigInt(y)<<21n)|BigInt(z);
 }
 return keys.sort();
}
function verify(before,after){
 if(before.getIndices().getCount()!==after.getIndices().getCount())return null;
 const pos=attr(before,'POSITION'),n=attr(before,'NORMAL'),uv=attr(before,'TEXCOORD_0');
 const next=attr(after,'POSITION'),norm=attr(after,'NORMAL'),tex=attr(after,'TEXCOORD_0');
 const lo=before.getAttribute('POSITION').getMin([]),hi=before.getAttribute('POSITION').getMax([]);
 const scale=65535/Math.max(...hi.map((v,i)=>v-lo[i]));
 const key=(array,i)=>((Math.round((array[i]-lo[0])*scale)*65536+Math.round((array[i+1]-lo[1])*scale))*65536+Math.round((array[i+2]-lo[2])*scale));
 const heads=new Map(),link=new Int32Array(pos.length/3),original=new Uint32Array(pos.length/3),mapped=new Uint32Array(next.length/3);
 let maxPosition=0,maxUV=0,maxNormal=0;
 for(let i=0;i<pos.length/3;i++){
  const k=key(pos,i*3);
  link[i]=heads.get(k)??-1;heads.set(k,i);
  original[i]=i;
  for(let j=link[i];j>=0;j=link[j])if(uv[i*2]===uv[j*2]&&uv[i*2+1]===uv[j*2+1]){original[i]=original[j];break;}
 }
 for(let i=0;i<next.length/3;i++){
  let found=false;
  for(let j=heads.get(key(next,i*3))??-1;j>=0;j=link[j]){
   const deltaP=Math.hypot(pos[j*3]-next[i*3],pos[j*3+1]-next[i*3+1],pos[j*3+2]-next[i*3+2]);
   const deltaUV=Math.max(Math.abs(uv[j*2]-tex[i*2]),Math.abs(uv[j*2+1]-tex[i*2+1]));
   const deltaN=Math.hypot(n[j*3]-norm[i*3],n[j*3+1]-norm[i*3+1],n[j*3+2]-norm[i*3+2]);
   if(deltaP!==0||deltaUV!==0||deltaN>2*Math.sin(Math.PI/720))continue;
   maxPosition=Math.max(maxPosition,deltaP);maxUV=Math.max(maxUV,deltaUV);maxNormal=Math.max(maxNormal,deltaN);
   mapped[i]=original[j];found=true;break;
  }
  if(!found)return null;
 }
 const oldFaces=faces(before,original),newFaces=faces(after,mapped);
 if(!Buffer.from(oldFaces.buffer).equals(Buffer.from(newFaces.buffer)))return null;
 return {maxPosition,maxUV,maxNormalDegrees:2*Math.asin(maxNormal/2)*180/Math.PI};
}

async function tightenFoliageAndTiles(tier,id,doc,packed){
 const models=doc.getRoot().listMeshes(),{json}=packed;
 // Keep the original 16-bit position and 12-bit UV grids. Recode only the
 // dense bamboo and roof tile primitives, accepting at most half a degree
 // of normal deviation. All other Draco buffers are copied byte-for-byte.
 doc.createExtension(Draco).setRequired(true).setEncoderOptions({
  method:Draco.EncoderMethod.EDGEBREAKER,encodeSpeed:5,decodeSpeed:5,
  quantizationBits:{POSITION:16,NORMAL:9,TEX_COORD:12,COLOR:8,GENERIC:12},
 });
 const alternative=Buffer.from(await io.writeBinary(doc)),candidate=readGlb(alternative);
 const test=await io.readBinary(alternative);
 const adjusted=[];
 for(const [i,mesh] of json.meshes.entries())for(const [k,primitive] of mesh.primitives.entries()){
  const role=json.materials[primitive.material].name;
  if(!finishRoles[id].includes(role))continue;
  if(Object.keys(primitive.attributes).sort().join(',')!=='NORMAL,POSITION,TEXCOORD_0')continue;
  const alternativePrimitive=candidate.json.meshes[i].primitives[k];
  const view=primitive.extensions[extension].bufferView;
  const alt=alternativePrimitive.extensions[extension];
  const src=br(packed.views[view]),dst=br(candidate.views[alt.bufferView]);
  if(src-dst<2500)continue;
  const before=models[i].listPrimitives()[k],after=test.getRoot().listMeshes()[i].listPrimitives()[k];
  if(before.getMaterial().getName()!==role||after.getMaterial().getName()!==role)throw Error('Unexpected primitive remap');
  const precision=verify(before,after);
  if(!precision){console.log('Keeping original Draco',tier,id,role);continue;}
  packed.views[view]=candidate.views[alt.bufferView];
  primitive.extensions[extension].attributes=alt.attributes;
  for(const [key,a] of Object.entries(primitive.attributes))json.accessors[a].count=after.getAttribute(key).getCount();
  adjusted.push({role,src,dst,dracoSha256:sha(packed.views[view]),...precision});
 }
 return adjusted;
}

async function prepare(tier,id){
 const file='public/models/'+tier+'/'+id+'.glb',target='public/models/'+tier+'/fast/'+id+'.glb';
 const source=readFileSync(file),packed=readGlb(source),{json}=packed;
 const doc=await io.read(file),models=doc.getRoot().listMeshes();
 // At the door the camera looks along the wall. Keep every original Draco
 // stream unchanged for the close shot, including normals on the plants.
 const exact=id==='yihongyuan';
 const adjusted=exact?[]:await tightenFoliageAndTiles(tier,id,doc,packed);
 const maps=new Map();
 for(const image of json.images){
  const path=join(dirname(file),image.uri);
  if(!/^public\/textures\/shared\/[0-9a-f]{64}\.(png|jpg|webp)$/.test(path))throw Error('Unexpected external image '+path);
  if(!maps.has(path)){
   const bytes=readFileSync(path),hash=sha(bytes);
   if(!path.includes(hash)||JSON.parse(readFileSync(path+'.json')).sha256!==hash)throw Error('Image integrity '+path);
   maps.set(path,{file:path,sha256:hash,bytes:bytes.length,view:packed.views.length});
   packed.views.push(bytes);
  }
  image.bufferView=maps.get(path).view;
  delete image.uri;
 }
 const combined=writeGlb(packed),reference=(await io.readBinary(combined)).getRoot();
 const textures=root=>root.listTextures().map(t=>sha(t.getImage()));
 const before=doc.getRoot(),originalTextures=textures(before);
 if(digest(originalTextures)!==digest(textures(reference))||triangles(before)!==triangles(reference)||
    reference.listMeshes().length!==models.length)throw Error('Packed scene mismatch '+target);
 const unsplit={sha256:sha(combined),bytes:combined.length,bytesBr:br(combined),decodedSha256:digest(fingerprints(reference))};
 const sourceBytes=br(source)+[...maps.values()].reduce((v,p)=>v+p.bytes,0);
 const outputs=[],parts=[],decoded=[],images=[];
 for(const layer of ['base','finish']){
  const part=splitCourt(packed,id,layer,tier);
  if(id==='yihongyuan'&&tier==='places'&&layer==='finish'){
   // The plant-only scene still needs the measured floor for trimGarden.
   // Store bounds in court space without repeating a floor mesh or texture.
   const floors=before.listNodes().filter(n=>n.getName().endsWith('_floorwood'));
   if(floors.length!==1||part.json.scenes.length!==1)throw Error('Review Yihongyuan study bounds');
   const trimFloor=getBounds(floors[0]),scene=part.json.scenes[0];
   if(!trimFloor.min.every((v,i)=>Number.isFinite(v)&&v<trimFloor.max[i]))throw Error('Empty floor bounds');
   scene.extras={...scene.extras,trimFloor};
  }
  const bytes=writeGlb(part);
  const root=(await io.readBinary(bytes)).getRoot();
  decoded.push(...fingerprints(root));
  images.push(...textures(root));
  const output=layer==='base'?target:target.replace(/\.glb$/,'-finish.glb');
  const embedded=part.json.images.map(image=>{
   const view=image.bufferView,hash=sha(part.views[view]);
   const map=[...maps.values()].find(m=>m.sha256===hash);
   if(!map)throw Error('Unknown embedded map at '+output);
   return {...map,view};
  });
  const roof=layer==='base'&&id==='daguanlou'?checkTowerRoof(root):undefined;
  parts.push({layer,target:output,sha256:sha(bytes),bytes:bytes.length,bytesBr:br(bytes),triangles:triangles(root),
   materials:part.json.materials.map(m=>m.name),maps:embedded,roof});
  outputs.push(bytes);
 }
 const decodedSha256=digest(decoded),count=parts[0].triangles+parts[1].triangles;
 const bytesBr=parts[0].bytesBr+parts[1].bytesBr;
 if(decodedSha256!==unsplit.decodedSha256||count!==triangles(before)||
    digest([...new Set(images)])!==digest([...new Set(originalTextures)]))throw Error('Split precision mismatch '+target);
 if(exact&&decodedSha256!==digest(fingerprints(before)))throw Error('Original mesh data changed '+target);
 if(bytesBr>=sourceBytes||(!exact&&!adjusted.length))throw Error('No compression gain: '+target);
 mkdirSync(dirname(target),{recursive:true});
 parts.forEach((p,i)=>writeFileSync(p.target,outputs[i]));
 console.log(target,unsplit.bytesBr,'->',parts[0].bytesBr,'+',parts[1].bytesBr,'br',count,'triangles');
 return {file,sourceSha256:sha(source),sourceBytes,target,sha256:parts[0].sha256,unsplit,parts,
  bytesBr,splitOverheadBr:bytesBr-unsplit.bytesBr,triangles:count,decodedSha256,adjusted};
}
const courts=[];
for(const tier of ['places','places-low'])for(const id of Object.keys(finishRoles))courts.push(await prepare(tier,id));
const report='reports/acceptance/garden-streaming/close-courts.json';
mkdirSync(dirname(report),{recursive:true});
writeFileSync(report,JSON.stringify({
 method:'Cold Brotli 8 body bytes. Source includes original unique external images. Row bytesBr and triangles sum both parts. Each GLB embeds only its own required image bytes.',
 selection:{...finishRoles,additionalHighYihongyuan:highFoliage,reason:'Hand-selected material boundaries. Keep walls, roof shells, structure, ground and hotspots in the base. Defer the dense bamboo and stems, applied gold tiles on Daguanlou, and garden planting inside Yihongyuan. Never defer its mixed mobile mesh. Check the upper goldroof shell independently at 0.25 m intervals.'},
 precision:'Yihongyuan copies original compressed mesh streams in both tiers. Other courts before split: selective Draco 16/9/12 with exact positions, UVs and oriented faces, normal error <0.5 degrees. Other streams unchanged. Split: byte copies only. Both decodedSha256 values cover the same mesh nodes, world matrices, material bindings, all attribute arrays and ordered indices.',
 courts,
},null,2)+'\n');
