/** Derive small list images from the same reviewed renders as the full portraits. */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function prepareCharacterPortraits(){
 const out='public/models/characters-stream/portraits';
 fs.mkdirSync(out,{recursive:true});
 const width=144,height=144,files=[];
 const revision=read('config/simulation.characters.json').revision;
 const standing=new Set(['daiyu','baochai','wangxifeng']);
 for(const name of ['manifest','extras']){
  const manifest='public/textures/characters/'+name+'.json';
  const provenance=read(manifest);
  assert.equal(provenance.revision,revision);
  const cast=read(provenance.configuration).characters;
  for(const agent of Object.keys(cast)){
   assert(/^[a-z0-9]+$/.test(agent)&&!files.some(f=>f.agent===agent));
   const source='public/textures/characters/'+agent+'.png';
   const original=fs.readFileSync(source),sourceSha256=hash(original);
   const record=provenance.files.find(f=>f.path===source&&f.agent===agent);
   assert.equal(record?.sha256,sourceSha256,'unreviewed portrait '+source);
   const assetIds=provenance.externalAssets.map(a=>a.assetId)
    .filter(a=>a!=='style3d-ming-clothing'||standing.has(agent));
   const pixels=await sharp(original).resize({width,height,fit:'cover',position:'north'})
    .webp({quality:87,alphaQuality:96,effort:6}).toBuffer();
   const path=out+'/'+agent+'.webp';
   fs.writeFileSync(path,pixels);
   const image=await sharp(path).metadata();
   assert(image.width===width&&image.height===height&&image.format==='webp'&&image.hasAlpha,path);
   files.push({agent,source,sourceSha256,path,sha256:hash(pixels),bytes:pixels.length,manifest,assetIds});
  }
 }
 const totalBytes=files.reduce((n,f)=>n+f.bytes,0);
 const report={revision,width,height,files,totalBytes};
 fs.mkdirSync('reports/characters/silk',{recursive:true});
 fs.writeFileSync('reports/characters/silk/character-portraits.json',JSON.stringify(report,null,2)+'\n');
 console.log('Prepared '+files.length+' transparent list portraits, '+totalBytes+' bytes');
 return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await prepareCharacterPortraits();
