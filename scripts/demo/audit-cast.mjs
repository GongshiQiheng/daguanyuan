/**
 * Offline provenance check for the desktop sample. Run from the project root.
 * --dist     also verify .demo-dist against the reviewed models and credits
 * --archives additionally verify acquisition files in the non-distributed archive
 * --json     print per-file fingerprints and attribution, without local raw data
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {posix} from 'node:path';

const flags=new Set(process.argv.slice(2));
for(const flag of flags)assert(['--dist','--archives','--json'].includes(flag),'Unknown option '+flag);
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function verify({path,sha256,bytes}) {
  const contents=readFileSync(path);
  assert.equal(digest(contents),sha256,'SHA-256 mismatch in '+path);
  if(bytes!==undefined)assert.equal(contents.length,bytes,'Length mismatch in '+path);
  return contents;
}
function glb(bytes) {
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,end));
  assert(doc.buffers.length===1&&!doc.buffers[0].uri,'Expected one embedded GLB buffer');
  return {doc,bin:bytes.subarray(end+8)};
}

const catalog=json('assets/manifest.json');
const leads=json('public/textures/characters/manifest.json');
const guests=json('assets/demo-cast/manifest.json');
const delivery=json('reports/characters/silk/character-delivery.json');
const houses=json('config/playhouses.json');
const bases=['baoyu','daiyu','baochai'], others=['qingwen','xiaohong','zhuier'];
const sources={};
for(const {assetId,provenance,sha256,license} of leads.externalAssets) {
  const approval=catalog.find(a=>a.assetId===assetId);
  assert.equal(approval?.status,'approved',assetId);
  assert.equal(approval.sourceFile,provenance);
  assert.equal(approval.sourceSha256,sha256);
  const info=JSON.parse(verify({path:provenance,sha256}));
  assert.equal(info.assetId,assetId);
  assert.equal(info.license,license);
  assert.equal(info.licenseEvidencePath,approval.licenseEvidencePath);
  assert(info.files.some(f=>f.path===info.licenseEvidencePath),'Missing fingerprint of '+info.licenseEvidencePath);
  info.files.forEach(verify);
  sources[assetId]=info;
}
const hm=sources['makehuman-hm08-anatomy'],mpfb=sources['mpfb-asian-character-bases'];
const cloth=sources['style3d-ming-clothing'];
assert.equal(hm.license,'CC0-1.0');
assert.equal(mpfb.license,'CC0-1.0');
assert.equal(cloth.license,'CC-BY-4.0');
const skirt=cloth.sources.find(s=>s.id==='standing-xiangyun');
assert.equal(skirt.license,cloth.license);
assert.equal(skirt.url,catalog.find(a=>a.assetId===cloth.assetId).sourceUrl);
const credits=readFileSync('assets/demo/CREDITS.txt','utf8');
for(const required of [skirt.title,skirt.author,skirt.url,skirt.licenseURL.replace('http:','https:'),'改编','MakeHuman Community','CC0']){
  assert(credits.includes(required),'Missing credit in CREDITS.txt: '+required);
}

// Acquisition copies are strictly optional on a fresh checkout. No URLs
// are fetched and none of the original packages are shipped with the game.
if(flags.has('--archives')){
  const folder='.local/characters-ming-20260927/';
  verify({path:folder+'makehuman_system_assets_cc0.zip',...mpfb.archive});
  verify({path:folder+'style3d-standing.glb',sha256:skirt.sourceSha256,bytes:skirt.sourceFile});
  const original=JSON.parse(verify({path:folder+'style3d-standing-metadata.json',
    sha256:'58158eeb39c8ac8c89697c854752bda2e6ee55f1c7129a180e6709d99dcd9be5'}));
  assert.equal(original.viewerUrl,skirt.url);
  assert.equal(original.user.displayName+' (@'+original.user.username+')',skirt.author);
  assert.equal(original.name,skirt.title);
  assert.equal(original.license.url,skirt.licenseURL);
  assert.equal(original.license.slug,'by');
}

verify({path:leads.generator,sha256:leads.generatorSha256});
leads.generatorDependencies.forEach(verify);
guests.inputs.forEach(verify);
guests.sources.forEach(verify);
assert.deepEqual(guests.sources.map(s=>s.assetId).sort(),[hm.assetId,mpfb.assetId].sort());
verify(mpfb.generator);
const current=verify({path:leads.configuration,sha256:leads.configurationSha256}).toString();
// The body files were made at v12. The v13 export bumped the revision
// label only. Check the full historical fingerprint AND each actual design.
const historical=current.replace('"garden-players-silk-v13"','"garden-players-silk-v12"');
assert.equal(digest(historical),mpfb.configuration.sha256,'MPFB body inputs changed');
for(const id of bases){
  const body=json('assets/characters/mpfb/generated/'+id+'.json');
  assert.equal(body.toolCommit,mpfb.commit);
  assert.deepEqual(body.design,JSON.parse(current).characters[id].anatomy);
}
const extras=json('config/character-extras.json').characters;
const inventory=new Map();
function include(source,path,sha256,bytes,origin){
  if(inventory.has(path))assert.equal(inventory.get(path).sha256,sha256);
  else inventory.set(path,{source,path,sha256,bytes,origin});
}
function verifyImages(id,doc,original,expected){
  const paths=[];
  for(const image of doc.images){
    assert.match(image.uri,/^\.\.\/\.\.\/textures\/characters-shared\/[a-f0-9]{64}\.(png|webp)$/);
    const path=posix.join('public/models/characters-stream',image.uri);
    const map=delivery.sharedMaps.find(m=>m.file===path);
    assert(map,'Unregistered texture '+path);
    verify({path,...map});
    const sidecar=json(path+'.json');
    assert.equal(map.sha256,sidecar.sha256);
    assert.equal(posix.parse(path).name,map.sha256);
    const origin=image.name==='Authored woven silk'?'project':image.name==='brown_eye'?hm.assetId:cloth.assetId;
    if(origin!=='project'){
      const evidence=catalog.find(a=>a.assetId===origin).sourceFile;
      assert(sidecar.sourceLicenseEvidence.split('; ').includes(evidence),'Missing texture provenance '+path);
    }
    if(origin===cloth.assetId)assert(['daiyu','baochai'].includes(id),'Unexpected garment source for '+id);
    if(original){
      const entry=original.doc.images.find(i=>i.name===image.name);
      assert(entry,'Missing pre-conversion texture '+image.name);
      const {byteOffset=0,byteLength}=original.doc.bufferViews[entry.bufferView];
      const before=original.bin.subarray(byteOffset,byteOffset+byteLength);
      assert.equal(digest(before),sidecar.sourcePixelSha256,'Embedded pixels changed for '+image.name);
      if(entry.mimeType==='image/png')assert.equal(digest(before),map.sha256);
    }
    include(path,path.slice(7),map.sha256,map.bytes,origin);
    paths.push(path);
  }
  assert.deepEqual([...new Set(paths)].sort(),[...expected].sort(),id+' map set');
}
for(const id of [...bases,...others]){
  const path='models/characters-stream/'+id+'.glb';
  let raw,original,expected,source;
  if(bases.includes(id)){
    source='public/'+path;
    const row=delivery.models.find(m=>m.target===source);
    const base=leads.files.find(f=>f.path===row.source&&f.agent===id&&f.detail==='high');
    assert.equal(base.sha256,row.sourceSha256);
    for(const {assetId} of leads.externalAssets){
      const ref=catalog.find(a=>a.assetId===assetId);
      const index=ref.derivativeFiles.indexOf(base.path);
      if(assetId===cloth.assetId&&id==='baoyu')assert.equal(index,-1);
      else assert.equal(ref.derivativeSha256[index],base.sha256,'Derivative missing for '+assetId+' / '+id);
    }
    original=glb(verify(base));
    raw=verify({path:source,sha256:row.sha256,bytes:row.geometryBytes});
    expected=row.maps;
  }else{
    const row=guests.models.find(m=>m.id===id);
    assert.equal(row.path,'assets/demo-cast/'+id+'.glb');
    assert(bases.includes(extras[id].base));
    source=row.path;
    raw=verify(row);
    row.maps.forEach(verify);
    expected=row.maps.map(r=>r.path);
  }
  const {doc}=glb(raw);
  assert.equal(doc.nodes.find(n=>n.name===id)?.extras?.detailLevel,'high',id);
  verifyImages(id,doc,original,expected);
  const adapted=['baochai','daiyu'].includes(id);
  assert.equal(doc.images.filter(i=>i.mimeType==='image/webp').length,adapted?5:0);
  include(source,path,digest(raw),raw.length,[hm.assetId,mpfb.assetId,...(adapted?[cloth.assetId]:[])]);
}
assert.equal(inventory.size,6+9,'Re-review the six actors and nine shared maps');
for(const [path,sha256] of Object.entries(houses.inputs))verify({path,sha256});
assert.equal(houses.interpretation,'staged');
const dist=flags.has('--dist')?json('.demo-dist/content.json').content:null;
for(const name of ['gate','pavilion','peach']){
  const path='models/playhouses/'+name+'.glb';
  if(name==='peach'&&dist&&!dist.some(x=>x.path===path))continue;
  const set=houses.sets[name];
  const {doc}=glb(verify({path:'public/'+path,...set}));
  assert.equal(doc.images?.length??0,0,'Scene now depends on images: '+name);
  include('public/'+path,path,set.sha256,set.bytes,'project');
}
if(dist){
  for(const row of inventory.values()){
    const info=dist.find(r=>r.path===row.path);
    assert(info,'Missing demo item '+row.path);
    assert.equal(info.source,row.source);
    assert.equal(info.sha256,row.sha256);
    assert.equal(info.bytes,row.bytes);
    verify({...row,path:'.demo-dist/'+row.path});
  }
  verify({path:'.demo-dist/CREDITS.txt',sha256:digest(credits)});
  for(const dir of ['models','textures']){
    const files=readdirSync('.demo-dist/'+dir,{recursive:true,withFileTypes:true});
    for(const file of files.filter(f=>!f.isDirectory())){
      assert(file.isFile(),'Unexpected link in '+dir);
      const rel=posix.join(file.parentPath.replaceAll('\\','/'),file.name).replace(/^\.demo-dist\//,'');
      assert(inventory.has(rel),'Unreviewed desktop asset '+rel);
    }
  }
}
const files=[...inventory.values()],bytes=files.reduce((sum,x)=>sum+x.bytes,0);
const summary={cast:6,sharedTextures:9,playhouses:files.length-15,bytes,dist:!!dist,archives:flags.has('--archives')};
console.log(flags.has('--json')?JSON.stringify({...summary,files},null,2):summary);
