import {readFileSync,writeFileSync,existsSync,readdirSync,mkdirSync,statSync,renameSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {editionCatalogSchema, editionIds} from '../src/data/editions.ts';
import {ensembleCards} from './ensemble-cards.mjs';
import {validateGardenThread} from './validate-garden-thread.mjs';
import {validateEnsemble80} from './validate-ensemble80.mjs';
import {validateVariations} from './validate-repertory-variations.mjs';
import {validateMorning,validateRepertory} from './validate-repertory.mjs';
import {validateRepertoryMotifs} from './validate-repertory-motifs.mjs';
import {verifyCorpus, publishCorpus} from './corpus.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const corpusFiles=new Set(verifyCorpus().map(p=>'public/data/corpus/'+p));
if(!process.argv.includes('--publish'))for(const file of corpusFiles){if(!existsSync(file)||hash(file)!==hash(file.replace('public/data/','data/canon/')))throw Error('Published corpus mismatch: '+file)}
const write=(p,value)=>{writeFileSync(p+'.next',value);renameSync(p+'.next',p)};
const names=['places','characters','events','sources','relations','routes'];const d=Object.fromEntries(names.map(n=>[n,read(`data/canon/${n}.json`)]));
const refs=z.array(z.string()).min(1);const ids=z.string().min(1);const ch=z.number().int().min(1).max(120);
const schemas={places:z.object({id:ids,name:ids,aliases:z.array(z.string()),description:ids,sourceRefs:refs,spatialInterpretation:z.literal('interpretive')}),characters:z.object({id:ids,name:ids,shortBio:ids,sourceRefs:refs,introductionChapter:ch,residencies:z.array(z.object({placeId:ids,fromChapter:ch,toChapter:ch.nullable(),sourceRefs:refs}))}),events:z.object({id:ids,title:ids,chapter:ch,summary:ids,characterIds:z.array(ids).min(1),canonicalPlaceId:ids.nullable(),displayPlaceId:ids.nullable(),locationCertainty:z.enum(['explicit','display_only','residency_inference']),sourceRefs:refs,contentType:z.literal('canonical'),reviewStatus:z.literal('source_checked')}),sources:z.object({id:ids,title:ids,url:z.url(),rawSha256:z.string().length(64),normalizedTextSha256:z.string().length(64),paragraphIndex:z.number().int().min(0),evidenceExcerpt:ids,chapter:ch,reviewStatus:z.literal('source_checked')}),routes:z.object({id:ids,title:ids,orderedStops:z.array(ids).min(2),eventIds:refs,pathNodeIds:z.array(ids).min(2),routeType:z.literal('interpretive'),sourceRefs:refs}),relations:z.object({fromId:ids,toId:ids,relationType:ids,sourceRefs:refs})};
const checks=[];const assert=(value,message)=>{if(!value)throw Error(message);checks.push(message)};
validateMorning();
const repertory=validateRepertory();
const repertoryOutput='public/data/repertory.json';
const motifData=read('data/canon/repertory-motifs.json');
const motifReport=validateRepertoryMotifs(motifData);
assert(motifReport.motifs>=12&&motifReport.nodes>=67,'object trails and original text offsets');
const book=read('data/canon/repertory.json'),fiction=read('data/canon/repertory-variations.json');
const thread=validateGardenThread(book);
assert(thread.anchors===21&&thread.chapters===11,'garden thread and encore source passages');
const {shots:gardenShots,programs:gardenPrograms}=z.strictObject({
 reviewStatus:z.literal('staging_checked'),kind:z.literal('interpretive'),
 programs:z.record(ids,ids.max(12)),
 shots:z.array(z.strictObject({sceneId:ids,beatId:ids,label:ids.max(12),chapter:ch,placeId:ids})).min(1)
}).parse(read('data/canon/garden-shots.json'));
assert(new Set(gardenShots.map(s=>s.sceneId+'/'+s.beatId)).size===gardenShots.length,'distinct garden shots');
for(const shot of gardenShots){
 const scene=book.scenes.find(s=>s.id===shot.sceneId);
 assert(scene?.certainty==='explicit'&&scene.placeId===shot.placeId&&scene.chapter===shot.chapter&&
  scene.beats.some(b=>b.id===shot.beatId&&b.actors.length>0&&b.highlight),'original garden shot '+shot.sceneId+'/'+shot.beatId);
}
for(const id of new Set([...Object.keys(gardenPrograms),...gardenShots.map(s=>s.sceneId)])){
 const group=gardenShots.filter(s=>s.sceneId===id);
 const scene=book.scenes.find(s=>s.id===id);
 assert(group.length>0&&Boolean(gardenPrograms[id])===(group.length>1),'named sequences only for joined shots '+id);
 const start=scene.beats.findIndex(b=>b.id===group[0].beatId);
 assert(group.every((s,i)=>scene.beats[start+i]?.id===s.beatId),'contiguous garden sequence '+id);
}
const sightBook=z.strictObject({
 version:z.literal(1),reviewStatus:z.literal('staging_checked'),kind:z.literal('garden_sights'),
 sights:z.array(z.strictObject({placeId:ids,sceneId:ids,beatId:ids,title:ids.min(4).max(6),clue:ids.max(26),caption:ids.max(44),
   quote:ids.min(8).max(36),paragraphId:ids,start:z.number().int().nonnegative(),end:z.number().int().positive()})),
}).parse(read('data/canon/garden-sights.json'));
const sightsCorpus=read('data/canon/corpus/manifest.json').chapters;
const sightPlaces=new Set(gardenShots.map(s=>s.placeId));
assert(sightBook.sights.length===sightPlaces.size&&new Set(sightBook.sights.map(s=>s.placeId)).size===sightPlaces.size,'one literary view for every walk');
for(const row of sightBook.sights){
 const shot=gardenShots.find(s=>s.sceneId===row.sceneId&&s.beatId===row.beatId);
 const scene=book.scenes.find(s=>s.id===row.sceneId);
 const beat=scene?.beats.find(b=>b.id===row.beatId);
 const chapter=sightsCorpus.find(c=>c.chapter===shot?.chapter);
 const text=chapter?.paragraphs.find(p=>p.id===row.paragraphId)?.text;
 assert(shot?.placeId===row.placeId&&beat?.highlight?.paragraphId===row.paragraphId&&scene.chapterSha256===chapter?.sha256&&
   text&&row.end<=text.length&&text.slice(row.start,row.end)===row.quote,'view matches the cited paragraph at '+row.placeId);
}
const replyScript=z.strictObject({
 version:z.literal(1),kind:z.literal('fiction'),reviewStatus:z.literal('staging_checked'),title:z.literal('回话'),
 anchors:z.array(z.strictObject({sceneId:ids,beatId:ids,chapterSha256:ids,paragraphId:ids,start:z.int().nonnegative(),end:z.int().positive()})).length(3),
 routes:z.array(z.strictObject({origin:ids,memory:ids.max(21),arrival:ids.max(42),delivery:ids.max(42),question:ids.max(24),
   choices:z.array(z.strictObject({id:ids,title:ids.max(9),result:ids.max(28),beats:z.array(z.strictObject({id:ids,text:ids.max(36)})).length(3)})).length(2)})).length(2),
}).parse(read('data/canon/garden-replies.json'));
const [door,railing,delivery]=replyScript.anchors;
for(const anchor of replyScript.anchors){
 const scene=book.scenes.find(s=>s.id===anchor.sceneId);
 const h=scene?.beats.find(b=>b.id===anchor.beatId)?.highlight;
 assert(scene?.chapterSha256===anchor.chapterSha256&&scene.editionId==='original80'&&
   h?.paragraphId===anchor.paragraphId&&h.start===anchor.start&&h.end===anchor.end&&
   gardenShots.some(s=>s.sceneId===anchor.sceneId&&s.beatId===anchor.beatId),'reply source '+anchor.sceneId);
}
const forkFor=a=>fiction.variations.find(f=>f.sceneId===a.sceneId&&f.after===a.beatId&&f.chapterSha256===a.chapterSha256);
const firstChoices=forkFor(door),lastChoices=forkFor(delivery);
assert(firstChoices&&lastChoices&&railing.sceneId==='original80.034.railing'&&
 new Set(replyScript.routes.map(r=>r.origin)).size===2,'reply sequence');
for(const route of replyScript.routes){
 assert(firstChoices.options.some(o=>o.id===route.origin)&&new Set(route.choices.map(c=>c.id)).size===2,'two distinct replies');
 for(const choice of route.choices){
   const clip=lastChoices.options.find(o=>o.id===choice.id);
   assert(clip&&clip.beats.length===choice.beats.length&&choice.beats.every((b,i)=>b.id===clip.beats[i].id&&
     b.text.length<=clip.beats[i].durationMs/160),'reply dialogue matches existing actions');
 }
}
const notebook=z.strictObject({
 version:z.literal(1),reviewStatus:z.literal('staging_checked'),kind:z.literal('reading_companion'),note:ids,
 volumes:z.array(z.strictObject({id:ids,title:ids.max(12),lead:ids,after:ids,
   steps:z.array(z.strictObject({sceneId:ids,beatId:ids,seal:ids.max(6),question:ids,answer:ids,other:ids,insight:ids,hint:ids.max(32),curtain:ids.min(2).max(8).optional(),readExcerpt:z.boolean().optional()})).min(1)})).min(1),
}).parse(read('data/canon/garden-volumes.json'));
const sequences=notebook.volumes.flatMap(v=>v.steps);
assert(new Set(notebook.volumes.map(v=>v.id)).size===notebook.volumes.length,'distinct journey volumes');
assert(new Set(sequences.map(p=>p.sceneId)).size===sequences.length&&sequences.length===new Set(gardenShots.map(s=>s.sceneId)).size,'one reading per garden programme');
for(const volume of notebook.volumes){
 let prev=0;
 for(const q of volume.steps){
  const s=gardenShots.find(x=>x.sceneId===q.sceneId&&x.beatId===q.beatId);
  assert([q.answer,q.other].every(a=>a!==q.insight&&!/[。！？]/.test(a)),'choices separate from commentary '+q.sceneId);
  assert(s&&s.chapter>=prev&&q.answer!==q.other,'journey follows the cited garden scene '+q.sceneId);
  prev=s.chapter;
 }
}
const ensembleReport=validateEnsemble80();
assert(ensembleReport.people===20,'reviewed end-of-chapter 80 identities');
const cardModule=ensembleCards(readFileSync('data/canon/ensemble80.json','utf8'),book);
const cardPath='server/ensemble-cards.mjs';
if(!process.argv.includes('--publish'))assert(readFileSync(cardPath,'utf8')===cardModule,'continuation cards match the chapter 80 review');
const choices=validateVariations(fiction,book);
assert(choices.forks===11&&choices.alternatives===22&&choices.beats===66,'independent staged variations');
const repertoryBody=JSON.stringify({...book,motifs:motifData.motifs,fiction});
assert(repertory.scenes>=213&&repertory.characters>=112,'checked public repertory');
if(!process.argv.includes('--publish'))assert(readFileSync(repertoryOutput,'utf8')===repertoryBody,'published repertory matches canon');
const editions=editionCatalogSchema.parse(read('data/canon/editionCatalog.json'));
assert(new Set(editions.editions.map(e=>e.id)).size===3&&editionIds.every(id=>editions.editions.some(e=>e.id===id)),'three separate literary editions');
assert(new Set(editions.nodes.map(n=>n.id)).size===editions.nodes.length,'unique story nodes');
assert(new Set(editions.sources.map(s=>s.id)).size===editions.sources.length,'unique edition evidence');
for(const s of editions.sources){assert(s.rawPath.startsWith('data/raw/')&&s.textPath.startsWith('data/raw/'),'edition raw archive path '+s.id);assert(hash(s.rawPath)===s.rawSha256&&hash(s.textPath)===s.normalizedTextSha256,'edition source hashes '+s.id);assert(readFileSync(s.textPath,'utf8').includes(s.excerpt),'edition excerpt located '+s.id)}
const comicArt=read('data/canon/comicArt.json');
for(const a of comicArt){assert(hash(a.original)===a.sourceSha256&&a.prompt.length>100&&a.licenseNote.length>30,'comic original provenance '+a.id);for(const f of a.derivatives)assert(f.file.startsWith('public/comics/')&&hash(f.file)===f.sha256,'comic derivative hash '+f.file)}
const dreamRefs=read('data/canon/dreamReferences.json');
assert(dreamRefs.reviewStatus==='source_checked'&&dreamRefs.styleVersion==='honglou-silk-v1','reviewed dream style catalog');
assert(new Set(dreamRefs.refs.map(r=>r.id)).size===dreamRefs.refs.length,'unique dream references');
const referenceArt=read('public/art/manifest.json');
const archivedSceneCatalog='references/dream-scene-sources/manifest.json';
const archivedSceneArt=read(archivedSceneCatalog);
assert(archivedSceneArt.length===5&&archivedSceneArt.every(a=>a.kind==='archived-generated-art'&&a.originalCatalog==='public/art/manifest.json'&&a.originalPath==='public/'+a.url&&a.archivePath==='references/dream-scene-sources/'+path.basename(a.url)&&/^[a-f0-9]{40}$/.test(a.sourceCommit)&&/^[a-f0-9]{64}$/.test(a.originalCatalogSha256)),'retired scene sources retain explicit archive provenance');
for(const a of archivedSceneArt)assert(hash(a.archivePath)===a.sha256&&!existsSync(a.originalPath),'archived scene source preserved outside garden gallery '+a.id);
for(const ref of dreamRefs.refs){
 assert(/^dream-(style|characters|scenes)\/[a-z0-9-]+\.webp$/.test(ref.path)&&ref.reviewStatus==='source_checked','local reviewed dream reference '+ref.id);
 assert(hash('public/'+ref.path)===ref.sha256&&statSync('public/'+ref.path).size===ref.bytes,'dream reference hash '+ref.id);
 assert(ref.temporary===true&&ref.note.length>20&&ref.origin.length>40&&ref.sources.length>0,'temporary provenance explicit '+ref.id);
 for(const source of ref.sources){
  const approved=source.catalog==='data/canon/comicArt.json'?comicArt.find(a=>a.id===source.sourceId)?.derivatives.some(f=>f.file===source.path&&f.sha256===source.sha256):source.catalog===archivedSceneCatalog?archivedSceneArt.some(a=>a.id===source.sourceId&&a.archivePath===source.path&&a.sha256===source.sha256&&a.originalPath===source.originalPath&&a.originalCatalog===source.originalCatalog&&a.prompt===source.prompt&&a.provenance===source.licenseNote):source.catalog==='public/art/manifest.json'&&referenceArt.some(a=>a.id===source.sourceId&&'public/'+a.url===source.path&&a.sha256===source.sha256);
  assert(approved&&hash(source.path)===source.sha256&&source.prompt.length>100&&source.licenseNote.length>30,'dream source chain '+ref.id+' '+source.sourceId);
 }
}
assert(dreamRefs.refs.some(r=>r.id===dreamRefs.styleRef&&r.role==='style'),'dedicated style layer');
for(const id of ['daiyu','baoyu','baochai','wangxifeng'])assert(dreamRefs.refs.some(r=>r.id===dreamRefs.characterRefs[id]&&r.characterId===id&&r.role==='character'),'dedicated character layer '+id);
for(const [placeId,id] of Object.entries(dreamRefs.sceneRefs))assert(d.places.some(p=>p.id===placeId)&&dreamRefs.refs.some(r=>r.id===id&&r.placeId===placeId&&r.role==='scene'),'dedicated scene layer '+placeId);
for(const [cast,id] of Object.entries(dreamRefs.characterSheets))assert(dreamRefs.refs.some(r=>r.id===id&&(r.role==='character'?cast===r.characterId:r.role==='character-sheet'&&r.cast.join('+')===cast)),'exact cast reference sheet '+cast);
for(const n of editions.nodes){assert(n.editions.every(id=>n.chapter<=editions.editions.find(e=>e.id===id).chapters),'story chapter within edition '+n.id);assert(n.sourceRefs.every(id=>editions.sources.some(s=>s.id===id)),'story evidence keys '+n.id);assert(d.places.some(p=>p.id===n.place)&&d.characters.some(c=>c.id===n.focus),'story stage anchors '+n.id);assert(comicArt.some(a=>a.id===n.art),'story has authored art '+n.id);assert(!n.eventId||d.events.some(e=>e.id===n.eventId&&e.chapter===n.chapter),'story event trigger '+n.id)}
for(const n of names){z.array(schemas[n]).parse(d[n]);if(n!=='relations')assert(new Set(d[n].map(x=>x.id)).size===d[n].length,n+' unique IDs')}
const places=new Set(d.places.map(x=>x.id)),chars=new Set(d.characters.map(x=>x.id)),sources=new Set(d.sources.map(x=>x.id)),events=new Set(d.events.map(x=>x.id));
assert(places.size===15,'15 places including the three reference additions');assert(chars.size>=12,'at least 12 characters');assert(events.size>=16,'at least 16 events');assert(new Set(d.events.map(x=>x.chapter)).size>=8,'at least 8 chapters');assert(d.routes.length===3,'3 planned routes');
for(const name of names.filter(n=>n!=='sources'))for(const obj of d[name])for(const ref of obj.sourceRefs)assert(sources.has(ref),'source foreign key '+ref);
for(const e of d.events){assert(e.characterIds.every(id=>chars.has(id)),'event character keys '+e.id);assert([e.canonicalPlaceId,e.displayPlaceId].every(id=>id===null||places.has(id)),'event place keys '+e.id);assert(e.locationCertainty!=='display_only'||e.canonicalPlaceId===null,'display location honest '+e.id)}
for(const c of d.characters)for(const r of c.residencies){assert(places.has(r.placeId),'residency place '+c.id);assert(r.sourceRefs.every(id=>sources.has(id)),'residency sources '+c.id)}
for(const r of d.relations)assert(chars.has(r.fromId)&&chars.has(r.toId),'relation keys');
for(const s of d.sources){const prefix=`data/raw/chapter-${String(s.chapter).padStart(3,'0')}`,raw=read(prefix+'.json');assert(s.rawSha256===hash(prefix+'.html'),'raw SHA256 '+s.id);assert(s.normalizedTextSha256===hash(prefix+'.txt'),'normalized SHA256 '+s.id);assert(raw.paragraphs[s.paragraphIndex].includes(s.evidenceExcerpt),'evidence located '+s.id)}
const m=read('public/scene-manifest.json');assert(m.places.length===places.size&&m.places.every(p=>places.has(p.id)),'manifest matches canon places');
if(existsSync('config/sunwen.architecture.json')){
 const architecture=read('public/architecture-scenes.json'),design=read('config/sunwen.architecture.json');
 const scenery=z.array(z.object({id:ids,name:ids,position:z.tuple([z.number(),z.number(),z.number()]),cameraPosition:z.tuple([z.number(),z.number(),z.number()]),cameraTarget:z.tuple([z.number(),z.number(),z.number()]),height:z.number().positive(),character:ids,interpretation:ids})).parse(architecture.scenes);
 assert(architecture.revision===design.revision&&read('config/garden.sunwen.json').architectureRevision===design.revision,'architectural scene revision');
 assert(JSON.stringify(m.architecturalScenes)===JSON.stringify(architecture.scenes),'architectural camera metadata matches published manifest');
 assert(new Set(scenery.map(p=>p.id)).size===scenery.length&&scenery.length===3,'three unique supplementary scenery identities');
 for(const p of scenery){assert(!places.has(p.id),'supplementary scenery stays distinct from canon '+p.id);assert(design.additionalScenes.some(n=>n.id===p.id&&n.name===p.name),'scenery matches architectural design '+p.id)}
}
const pathIDs=new Set(m.pathNodes.map(n=>n.id)),edgeKeys=new Set(m.pathEdges.flatMap(e=>[e.from+'|'+e.to,e.to+'|'+e.from]));
if(existsSync('config/garden.urban.json')){
 const urban=read('public/urban-context.json'),design=read('config/garden.urban.json');
 const vector=z.tuple([z.number().finite(),z.number().finite(),z.number().finite()]);
 const kinds=['hall','house','annex','range','gallery','gate','shop','shop-upper','warehouse','temple','paifang','bell-pavilion','well','screen','stall','cart','hitching','lane-gate','drain','slab-bridge','wall','paving','court-paving','tree','screen-bed','screen-rock','bamboo-screen','estate-bed'];
 const rows=z.array(z.object({kind:z.enum(kinds),position:vector,scale:vector,rotation:z.number().finite(),district:ids})).parse(urban.instances);
 assert(urban.revision===design.revision&&(read('config/garden.sunwen.json').urbanRevision??m.assetRevision.split('-').at(-1))===design.revision,'urban component revision matches its authored configuration');
 assert(urban.model==='models/urban-context.glb'&&existsSync('public/'+urban.model),'local urban model');
 assert(urban.courts.length>=200&&rows.length>2000,'continuous mansion and capital setting');
 assert(new Set(urban.courts.map(c=>c.type)).size>=8,'distinct mansion, home, shop, temple and service compounds');
 assert(new Set(urban.courts.map(c=>Math.round(c.bounds[2]-c.bounds[0]))).size>=20,'unequal plot widths');
 assert(new Set(urban.courts.map(c=>Math.round(c.bounds[3]-c.bounds[1]))).size>=20,'unequal plot depths');
 for(const kind of kinds)assert(rows.some(row=>row.kind===kind),'urban prototype used: '+kind);
 assert(urban.streets.length>50&&new Set(urban.streets.map(s=>s.width)).size>3,'hierarchy of streets and offset hutongs');
 assert(urban.interpretation===design.basis,'urban layout remains identified as spatial interpretation');
 for(const row of rows)assert(row.scale.every(s=>s>0),'positive urban transform');
}
const gardenBounds=read('reports/acceptance/model-optimization.json').find(x=>x.file==='public/models/overview.glb').bounds;
assert(m.pathNodes.every(n=>n.position[0]>gardenBounds.min[0]+1.5&&n.position[0]<gardenBounds.max[0]-1.5&&n.position[2]>gardenBounds.min[2]+1.5&&n.position[2]<gardenBounds.max[2]-1.5),'all route nodes and road margins supported by garden base');
for(const r of d.routes){assert(r.orderedStops.every(id=>places.has(id))&&r.eventIds.every(id=>events.has(id)),'route foreign keys '+r.id);assert(r.pathNodeIds.every(id=>pathIDs.has(id)),'route path nodes '+r.id);assert(r.pathNodeIds.slice(1).every((id,i)=>edgeKeys.has(r.pathNodeIds[i]+'|'+id)),'route uses connected edges '+r.id)}
function glbJSON(file){const b=readFileSync(file);assert(b.subarray(0,4).toString()==='glTF','GLB magic '+file);assert(b.readUInt32LE(8)===b.length,'GLB size '+file);const length=b.readUInt32LE(12);return JSON.parse(b.subarray(20,20+length).toString())}
const cast=read('public/textures/characters/manifest.json'),castDesign=read('config/simulation.characters.json');
const castIds=['baoyu','daiyu','baochai','wangxifeng'];
assert(cast.revision===castDesign.revision&&cast.basis===castDesign.basis,'character design revision and interpretation');
assert(cast.externalAssets.length===3&&cast.externalAssets.every(a=>['CC0-1.0','CC-BY-4.0'].includes(a.license)),'reviewed anatomy and Ming clothing provenance');
for(const source of cast.externalAssets){assert(hash(source.provenance)===source.sha256,'anatomy provenance hash');const record=read(source.provenance);assert(existsSync(record.licenseEvidencePath),'anatomy license evidence');for(const file of record.files)assert(hash(file.path)===file.sha256,'anatomy source hash '+file.path)}
assert(cast.generator==='blender/build_simulation_characters.py'&&hash(cast.generator)===cast.generatorSha256&&cast.configuration==='config/simulation.characters.json'&&hash(cast.configuration)===cast.configurationSha256,'character generator and configuration hashes');
for(const dependency of cast.generatorDependencies)assert(hash(dependency.path)===dependency.sha256,'anatomy adapter source hash');
assert(cast.files.length===12&&new Set(cast.files.map(f=>f.path)).size===12,'four detailed characters, four lighter characters and four matching portraits');
for(const item of cast.files)assert(hash(item.path)===item.sha256&&statSync(item.path).size===item.bytes,'character derivative hash '+item.path);
const supporting=read('public/textures/characters/extras.json'),supportDesign=read('config/character-extras.json');
const extraIds=Object.keys(supportDesign.characters);
assert(supporting.configuration==='config/character-extras.json'&&supporting.basis===supportDesign.basis&&supporting.generator===cast.generator&&hash(supporting.generator)===supporting.generatorSha256&&hash(supporting.configuration)===supporting.configurationSha256,'supporting cast generator and config hashes');
assert(supporting.externalAssets.length===2&&supporting.externalAssets.every(a=>a.license==='CC0-1.0'&&cast.externalAssets.some(x=>x.provenance===a.provenance&&x.sha256===a.sha256)),'supporting cast provenance and licenses');
for(const dep of supporting.generatorDependencies)assert(hash(dep.path)===dep.sha256,'costume input hash '+dep.path);
const indexed=read('data/canon/repertory.json').characters.filter(c=>c.modelId);
const allCast=[...castIds,...extraIds];
const portraits=read('reports/characters/silk/character-portraits.json');
assert(portraits.revision===castDesign.revision&&portraits.width===144&&portraits.height===144&&portraits.files.length===allCast.length,'cast thumbnail edition');
assert(portraits.files.reduce((n,file)=>n+file.bytes,0)===portraits.totalBytes&&portraits.totalBytes<4450*allCast.length,'cast thumbnail size');
for(const id of allCast){
 const item=portraits.files.find(f=>f.agent===id);
 assert(item?.source==='public/textures/characters/'+id+'.png'&&hash(item.source)===item.sourceSha256&&item.path==='public/models/characters-stream/portraits/'+id+'.webp','portrait source '+id);
 const manifest=castIds.includes(id)?cast:supporting;
 assert(item.manifest==='public/textures/characters/'+(castIds.includes(id)?'manifest':'extras')+'.json'&&item.assetIds.length&&item.assetIds.every(asset=>manifest.externalAssets.some(r=>r.assetId===asset)),'portrait attribution '+id);
 assert(hash(item.path)===item.sha256&&statSync(item.path).size===item.bytes,'portrait digest '+id);
}
assert(indexed.length===allCast.length&&extraIds.length===96&&allCast.every(id=>indexed.some(c=>c.id===id&&c.modelId===id)),'reviewed role mapping');
assert(supporting.files.length===2*extraIds.length&&new Set(supporting.files.map(f=>f.path)).size===supporting.files.length,'supporting models and portraits');
for(const item of supporting.files)assert(extraIds.includes(item.agent)&&hash(item.path)===item.sha256&&statSync(item.path).size===item.bytes,'character derivative hash '+item.path);
for(const id of allCast){
 const files=castIds.includes(id)?cast.files:supporting.files;
 for(const path of [`public/textures/characters/${id}.png`,`public/models/characters/${id}-low.glb`])assert(files.some(f=>f.path===path&&f.agent===id),'role derivative '+path);
}
for(const id of allCast)for(const detail of castIds.includes(id)?['high','low']:['low']){
 const model='public/models/characters/'+id+(detail==='low'?'-low':'')+'.glb';
 const figure=glbJSON(model),joints=['body','skirt','head','eyes','leftArm','rightArm','leftForearm','rightForearm','leftLeg','rightLeg','book','brush'];
 for(const part of joints)assert(figure.nodes.filter(n=>n.name===id+'_'+part).length===1,'unique articulated joint '+id+' '+detail+' '+part);
 for(const side of ['left','right'])assert(figure.nodes.find(n=>n.name===id+'_'+side+'Arm').children.includes(figure.nodes.findIndex(n=>n.name===id+'_'+side+'Forearm')),'sleeve and hand hierarchy '+id+' '+detail+' '+side);
 assert(figure.buffers.every(b=>!b.uri)&&figure.images.every(i=>i.bufferView!==undefined&&!i.uri),'self-contained character textures '+id+' '+detail);
 const primitives=figure.meshes.flatMap(m=>m.primitives),triangles=primitives.reduce((total,p)=>total+figure.accessors[p.indices??p.attributes.POSITION].count/3,0),budget=castDesign.geometryBudget[detail];
 assert(primitives.length<=budget.primitives&&triangles<budget.triangles&&statSync(model).size<budget.bytes,'character geometry budget '+id+' '+detail);
 assert(figure.extensionsUsed.includes('KHR_draco_mesh_compression'),'compressed character delivery '+id+' '+detail);
 for(const part of ['face','leftHand','rightHand']){const node=figure.nodes.find(n=>n.name===id+'_'+part),mesh=node&&figure.meshes[node.mesh],names=mesh?.extras?.targetNames??[];assert(part==='face'?names.includes('blink')&&names.includes('speak'):names.includes('grasp'),'anatomical expressions '+id+' '+detail+' '+part)}
}
const periods=read('public/textures/characters/periods.json');
const variants=Object.keys(supportDesign.periodVariants);
assert(variants.length>=6&&periods.files.length===variants.length&&periods.configuration===supporting.configuration&&periods.configurationSha256===supporting.configurationSha256&&periods.generatorSha256===cast.generatorSha256,'costume period pipeline');
for(const dep of periods.generatorDependencies)assert(hash(dep.path)===dep.sha256,'period input hash '+dep.path);
for(const key of variants){
 const spec=supportDesign.periodVariants[key],entry=periods.files.find(f=>f.variant===key);
 const file='public/models/characters/'+key+'-low.glb';
 assert(entry&&entry.agent===spec.agent&&allCast.includes(entry.agent)&&!allCast.includes(key)&&entry.path===file&&entry.heightM===spec.heightM&&entry.chapters.join()===spec.chapters.join(),'costume actor identity '+key);
 assert(hash(file)===entry.sha256&&statSync(file).size===entry.bytes&&entry.bytes<castDesign.geometryBudget.low.bytes,'costume source '+key);
 assert(entry.assetIds.length>0&&entry.assetIds.every(id=>periods.externalAssets.some(x=>x.assetId===id&&cast.externalAssets.some(a=>a.assetId===id&&a.sha256===x.sha256&&a.license===x.license))),'period licensing '+key);
 assert(entry.sourceTexts.length===entry.chapters.length&&entry.sourceTexts.every(t=>entry.chapters.includes(t.chapter)&&t.path==='data/canon/corpus/chapters/'+String(t.chapter).padStart(3,'0')+'.txt'&&hash(t.path)===t.sha256),'reviewed source chapter '+key);
 const figure=glbJSON(file);
 assert(figure.nodes.some(n=>n.extras?.periodVariant===key&&n.extras.periodHeightM===entry.heightM)&&figure.nodes.some(n=>n.name===entry.agent+'_face'),'authored period rig '+key);
}
if(!process.argv.includes('--publish')){
 const delivery=read('reports/characters/silk/character-delivery.json');
 const sourceFiles=[...cast.files,...supporting.files,...periods.files].filter(f=>f.path.endsWith('.glb'));
 const targets=new Set(delivery.models.map(m=>m.target));
 assert(sourceFiles.length===delivery.models.length&&targets.size===sourceFiles.length,'complete stream inventory');
 assert(delivery.sharedMaps.reduce((n,a)=>n+a.bytes,0)===delivery.uniqueMapBytes,'shared texture accounting');
 for(const map of delivery.sharedMaps)assert(map.file.startsWith('public/textures/characters-shared/'+map.sha256+'.')&&hash(map.file)===map.sha256&&statSync(map.file).size===map.bytes,'shared map integrity '+map.file);
 for(const item of sourceFiles){
  const model=delivery.models.find(f=>f.source===item.path);
  assert(model?.sourceSha256===item.sha256&&model.unchangedGeometryMorphsAndSkinBytes===true&&model.target===item.path.replace('/characters/','/characters-stream/'),'stream matches source '+item.path);
  assert(hash(model.target)===model.sha256&&statSync(model.target).size===model.geometryBytes&&model.maps.every(path=>delivery.sharedMaps.some(m=>m.file===path)),'stream geometry and textures '+item.path);
 }
}
const overview=glbJSON('public/models/overview.glb');
const low=glbJSON('public/models/overview-low.glb');
for(const p of m.places)assert(low.nodes.some(n=>n.extras?.placeId===p.id),'low overview place '+p.id);
for(const p of m.places){const mobile=glbJSON('public/'+p.mobileModel);assert(mobile.nodes.some(n=>n.extras?.placeId===p.id),'mobile partition place '+p.id);assert(p.hotspots.every(h=>mobile.nodes.some(n=>n.extras?.hotspotId===h.id)),'mobile partition hotspots '+p.id);assert(mobile.extensionsUsed?.includes('KHR_draco_mesh_compression'),'mobile partition compressed '+p.id)}
for(const p of d.places)for(const f of p.features??[])assert(f.sourceRefs.every(id=>sources.has(id)),'architectural feature sources '+p.id);
for(const p of m.places){assert(overview.nodes.some(n=>n.extras?.placeId===p.id),'overview extras '+p.id);const part=glbJSON('public/'+p.model);assert(part.nodes.some(n=>n.extras?.placeId===p.id),'partition extras '+p.id);for(const h of p.hotspots){const node=part.nodes.find(n=>n.extras?.hotspotId===h.id);assert(!!node,'hotspot exported '+h.id);assert(h.position.every((v,i)=>Math.abs(v-(node.translation?.[i]??0))<.001),'hotspot coordinate conversion '+h.id)}const root=part.nodes.find(n=>n.extras?.entityType==='place');assert(!root.translation||root.translation.every(v=>v===0),'partition origin identity '+p.id)}
const playhouses=read('config/playhouses.json');
assert(playhouses.interpretation==='staged'&&playhouses.version===1,'dramatic sets independent of garden locations');
for(const [file,digest] of Object.entries(playhouses.inputs))assert(hash(file)===digest,'set input hash '+file);
for(const [id,set] of Object.entries(playhouses.sets)){
 const file='public/models/playhouses/'+id+'.glb',gltf=glbJSON(file);
 assert(id===set.id&&hash(file)===set.sha256&&statSync(file).size===set.bytes,'set derivative '+id);
 assert((set.reference===null||places.has(set.reference))&&gltf.nodes.some(n=>n.name==='set'&&n.extras?.interpretation==='staged'),'staged interpretation '+id);
 assert(Object.keys(set.hinges).every(n=>gltf.nodes.some(o=>o.name===n))&&gltf.extensionsUsed.includes('KHR_draco_mesh_compression'),'set mechanics and compression '+id);
}
const assets=read('assets/manifest.json');for(const a of assets.filter(a=>a.status==='approved')){assert(existsSync(a.licenseEvidencePath),'license '+a.assetId);assert(hash(a.sourceFile)===a.sourceSha256,'asset hash '+a.assetId);for(const dep of a.dependencies??[])assert(hash(dep.file)===dep.sha256,'asset dependency '+dep.file)}
for(const a of assets.filter(a=>a.status==='approved'))for(const [i,file]of (a.derivativeFiles??[]).entries())assert(hash(file)===a.derivativeSha256[i],'derivative hash '+file);
assert(hash('public/licenses/openstory/LICENSE.txt')===hash('third_party/openstory/LICENSE'),'OpenStory license matches reviewed source');
const sound=read('assets/demo/audio/credits.json');
for(const track of ['pond','trees','eaves']){
 const file=sound.assets.find(s=>s.track===track);
 assert(file?.source.startsWith('OpenAI Sound')&&/^[a-f0-9]{64}$/.test(file.sourceSHA256)&&
  hash('assets/demo/audio/'+track+'.ogg')===file.sha256,'garden ambience '+track);
}
const face=read('public/credits/garden/source.json');
assert(hash('src/assets/garden-titles.woff2')===face.subsetSHA256&&hash('public/credits/garden/mashanzheng-OFL.txt')===face.licenseSHA256,'garden display face and license');
const walk=p=>readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p+'/'+e.name):[p+'/'+e.name]);
assert(walk('public').filter(f=>!corpusFiles.has(f)).every(f=>/^(public\/licenses\/openstory\/LICENSE\.txt|public\/credits\/garden\/(mashanzheng-OFL\.txt|source\.json)|public\/models\/.*\.glb|public\/models\/characters-stream\/portraits\/[a-z0-9]+\.webp|public\/data\/(places|characters|events|sources|routes|relations|editionCatalog|comicArt|dreamReferences|repertory)\.json|public\/(scene-manifest|architecture-scenes|urban-context|asset-index)\.json|public\/textures\/.*\.(jpg|png|webp|hdr|json)|public\/comics\/[a-z0-9-]+\.webp(?:\.json)?|public\/dream-(style|characters|scenes)\/[a-z0-9-]+\.webp(?:\.json)?|public\/art\/[a-z0-9-]+\.(webp|json|webp\.json)|public\/draco\/(draco_decoder.js|draco_decoder.wasm|draco_wasm_wrapper.js|LICENSE|AUTHORS))$/.test(f)),'public file allowlist');
for(const f of walk('public').filter(f=>/^public\/dream-/.test(f)))assert(dreamRefs.refs.some(r=>'public/'+r.path===f.replace(/\.json$/,'')),'no unreviewed dream reference '+f);
for(const result of read('reports/acceptance/model-optimization.json')){
 assert(hash(result.file)===result.sha256,'optimized model hash '+result.file);
 for(const img of glbJSON(result.file).images??[]){if(img.bufferView!==undefined)continue;assert(!!img.uri&&!/^(https?:|data:|\/)/.test(img.uri),'local model texture '+result.file);const target=path.resolve(path.dirname(result.file),img.uri);assert(target.startsWith(path.resolve('public/textures/shared')+path.sep)&&existsSync(target),'shared texture exists '+img.uri);assert(hash(target)===path.basename(target).split('.')[0],'shared texture content hash '+img.uri)}
}
const art=read('public/art/manifest.json');assert(art.length===15,'15 approved visual references');for(const image of art){assert(image.placeId===null||places.has(image.placeId),'image links to a real destination '+image.id);assert(hash('public/'+image.url)===image.sha256,'published reference hash '+image.id);assert(image.kind==='historical-painting'&&image.artist==='孙温'&&image.repositoryCommit==='9e9352d51a5f4a7006f77946ee8ace29d427a937','Sun Wen source provenance '+image.id);assert(hash(image.sourceFile)===image.sourceSha256,'original plate hash '+image.id);assert(hash('public/'+image.thumbnail)===image.thumbnailSha256,'reference thumbnail hash '+image.id)}
assert(!existsSync('public/data/raw')&&!existsSync('public/data/pending'),'private raw and pending excluded');
if(process.argv.includes('--publish')){publishCorpus();write(repertoryOutput,repertoryBody);write(cardPath,cardModule);for(const a of comicArt)for(const f of a.derivatives)write(f.file+'.json',JSON.stringify({prompt:a.prompt,origin:a.generator,sha256:f.sha256}));for(const ref of dreamRefs.refs)write('public/'+ref.path+'.json',JSON.stringify(ref));for(const name of ['editionCatalog','comicArt','dreamReferences'])write(`public/data/${name}.json`,JSON.stringify(read(`data/canon/${name}.json`)));mkdirSync('public/data',{recursive:true});for(const n of names)write(`public/data/${n}.json`,JSON.stringify(d[n]));}
const allGLB=walk('public/models').filter(f=>f.endsWith('.glb'));const report={timestamp:new Date().toISOString(),passed:checks.length,checks,modelBytes:allGLB.reduce((sum,f)=>sum+statSync(f).size,0),overviewBytes:statSync('public/models/overview.glb').size,counts:Object.fromEntries(names.map(n=>[n,d[n].length]))};write('reports/acceptance/integrity.json',JSON.stringify(report,null,2));console.log('PASS',checks.length,'integrity checks.',report.counts);
