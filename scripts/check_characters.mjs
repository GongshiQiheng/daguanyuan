import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import {Matrix4,Vector3,Euler,Quaternion} from 'three';

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const manifest=JSON.parse(fs.readFileSync('public/textures/characters/manifest.json'));
const faceMeasurements=JSON.parse(fs.readFileSync('assets/characters/mpfb/generated/measurements.json'));
const proportions=faceMeasurements.map(m=>m.faceMetrics.eyeToChin/m.faceMetrics.cheekWidth);
assert(Math.max(...proportions)-Math.min(...proportions)>.08,'cast retains visibly distinct short and long facial proportions');
assert(new Set(faceMeasurements.map(m=>m.faceIdentity.description)).size===faceMeasurements.length,'each character has an authored face identity');
const results=[];
const principals=JSON.parse(fs.readFileSync('config/simulation.characters.json','utf8')).characters;
const extras=JSON.parse(fs.readFileSync('config/character-extras.json','utf8')).characters;
const extraManifest=JSON.parse(fs.readFileSync('public/textures/characters/extras.json','utf8'));
const repertory=JSON.parse(fs.readFileSync('data/canon/repertory.json','utf8'));
const visible=new Set(repertory.scenes.flatMap(scene=>scene.beats.flatMap(beat=>beat.actors.map(a=>a.id))));
const cast={...principals,...extras};
const people=new Map(repertory.characters.map(c=>[c.id,c]));
assert.deepEqual(new Set(Object.keys(cast)),visible,'each on-stage person has an individual model');
for(const person of people.values()){
 assert.equal(person.modelId,visible.has(person.id)?person.id:null,'on-stage identity for '+person.name);
 if(person.modelId)assert.equal(cast[person.modelId].name,person.name);
}
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.equal(extraManifest.revision,manifest.revision);
assert.equal(extraManifest.configurationSha256,hash('config/character-extras.json'));
assert.equal(extraManifest.generatorSha256,hash('blender/build_simulation_characters.py'));
for(const item of [...extraManifest.generatorDependencies,...extraManifest.files])assert.equal(hash(item.path),item.sha256,item.path);
for(const source of extraManifest.externalAssets)assert.equal(hash(source.provenance),source.sha256,source.provenance);
for(const agent of Object.keys(extras)){
 const files=extraManifest.files.filter(f=>f.agent===agent);
 assert.equal(files.length,2);
 assert(files.some(f=>f.path==='public/models/characters/'+agent+'-low.glb'&&f.detail==='low'));
 assert(files.some(f=>f.path==='public/textures/characters/'+agent+'.png'));
 if(extras[agent].referenceChapter){
  const model=files.find(f=>f.detail==='low');
  const chapter=extras[agent].referenceChapter;
  assert.equal(chapter,people.get(agent).chapter,'cast chapter '+agent);
  const evidence=extras[agent].appearanceEvidence??[];
  assert.deepEqual(model.appearanceEvidence??[],evidence);
  const chapters=[...new Set([chapter,...evidence.map(q=>q.chapter)])];
  assert.deepEqual(model.sourceTexts,chapters.map(chapter=>{
   const path='data/canon/corpus/chapters/'+String(chapter).padStart(3,'0')+'.txt';
   return {chapter,path,sha256:hash(path)};
  }));
  for(const q of evidence){
   const source=model.sourceTexts.find(s=>s.chapter===q.chapter);
   const text=fs.readFileSync(source.path,'utf8').split(/\r?\n\r?\n/)[q.paragraph];
   assert(q.paragraph>0&&q.quote.length>=4&&text?.includes(q.quote),agent+' appearance evidence '+q.chapter+'/'+q.paragraph);
  }
  assert(model.basis.includes('改编'));
 }
}
const periods=JSON.parse(fs.readFileSync('config/character-extras.json','utf8')).periodVariants;
const periodManifest=JSON.parse(fs.readFileSync('public/textures/characters/periods.json','utf8'));
assert.equal(periodManifest.revision,manifest.revision);
assert.equal(periodManifest.configuration,'config/character-extras.json');
assert.equal(periodManifest.configurationSha256,hash(periodManifest.configuration));
assert.equal(periodManifest.generator,manifest.generator);
assert.equal(periodManifest.generatorSha256,hash(manifest.generator));
assert.deepEqual(periodManifest.externalAssets,manifest.externalAssets);
for(const dep of periodManifest.generatorDependencies)assert.equal(hash(dep.path),dep.sha256);
assert.deepEqual(Object.keys(periods).sort(),['baochai-winter','baoqin-winter','baoyu-formal','baoyu-home','baoyu-snow','daiyu-early','daiyu-winter','jialian-ceremony','xiangling-early','xiangyun-winter','youerjie-ceremony','zhenshiyin-dao']);
const costumeOnly=variant=>variant.endsWith('-winter')||variant.endsWith('-ceremony');
assert.equal(periodManifest.files.length,Object.keys(periods).length);
for(const [variant,role] of Object.entries(periods)){
 const item=periodManifest.files.find(f=>f.variant===variant);
 assert(item&&item.agent===variant.split('-')[0]&&item.agent===role.agent);
 assert.equal(item.path,'public/models/characters/'+variant+'-low.glb');
 assert.equal(item.detail,'low');
 assert.equal(item.sha256,hash(item.path));
 assert.equal(item.bytes,fs.statSync(item.path).size);
 assert.equal(item.heightM,role.heightM);
 assert.equal(item.basis,role.basis);
 assert.deepEqual(item.sourceTexts.map(e=>e.chapter),role.chapters);
 if(costumeOnly(variant)){
  assert.deepEqual(item.clothingEvidence,role.clothingEvidence);
  assert(item.clothingEvidence.length>0&&item.basis.includes('改编'));
  assert.equal(item.heightM,principals[item.agent]?.anatomy.height??extras[item.agent].height);
  if(variant.endsWith('-ceremony')){
   assert.deepEqual(item.chapters,[65]);
   const key=item.agent==='jialian'?'賈璉素服':'二姐身上頭上煥然一新';
   assert(item.clothingEvidence.some(q=>q.chapter===65&&q.paragraph===1&&q.quote.includes(key)));
  }
  for(const {chapter,paragraph,quote} of item.clothingEvidence){
   const source=item.sourceTexts.find(text=>text.chapter===chapter);
   // The title block is paragraph zero in the local chapter source.
   assert(source&&quote.length>=4&&fs.readFileSync(source.path,'utf8').split(/\r?\n\r?\n/)[paragraph]?.includes(quote),variant+' clothing evidence '+chapter+'/'+paragraph);
  }
 }
 for(const evidence of item.sourceTexts){
  assert.equal(evidence.path,'data/canon/corpus/chapters/'+String(evidence.chapter).padStart(3,'0')+'.txt');
  assert.equal(evidence.sha256,hash(evidence.path));
 }
 assert.deepEqual(item.assetIds,(['daiyu','baochai'].includes(role.agent)?manifest:extraManifest).externalAssets.map(a=>a.assetId));
}
const allFiles=[...manifest.files,...extraManifest.files,...periodManifest.files];
const delivery=process.argv.includes('--delivery')?JSON.parse(fs.readFileSync('reports/characters/silk/character-delivery.json')):null;
if(delivery){
 const sourceFiles=allFiles.filter(f=>f.path.endsWith('.glb')).map(f=>f.path).sort();
 assert.deepEqual(delivery.models.map(m=>m.source).sort(),sourceFiles);
 const folder='public/textures/characters-shared/';
 const maps=delivery.sharedMaps.map(m=>m.file);
 assert.deepEqual([...new Set(delivery.models.flatMap(m=>m.maps))].sort(),maps.slice().sort());
 const contents=maps.flatMap(f=>[f,f+'.json']).sort();
 assert.deepEqual(fs.readdirSync(folder).map(f=>folder+f).sort(),contents,'no orphaned map or attribution');
 for(const m of delivery.sharedMaps){
  assert.equal(hash(m.file),m.sha256);
  const record=JSON.parse(fs.readFileSync(m.file+'.json'));
  for(const evidence of record.sourceLicenseEvidence.split('; '))assert(fs.existsSync(evidence),evidence);
 }
}

async function checkDelivery(entry,source){
 const model=delivery.models.find(m=>m.source===entry.path);
 assert.equal(model.target,entry.path.replace('/characters/','/characters-stream/'));
 assert.equal(model.sourceSha256,entry.sha256);
 assert.equal(hash(entry.path),entry.sha256);
 assert.equal(hash(model.target),model.sha256);
 const file=fs.readFileSync(model.target);
 const json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
 const maps=json.images.map(image=>path.posix.join(path.posix.dirname(model.target),image.uri));
 assert.deepEqual([...new Set(maps)],model.maps);
 const runtime=(await io.read(model.target)).getRoot();
 assert.equal(runtime.listTextures().length,source.listTextures().length);
 assert.equal(runtime.listSkins().length,1);
 assert.equal(runtime.listSkins()[0].listJoints().length,5);
 const nodes=runtime.listNodes(),accessors=runtime.listAccessors();
 assert.equal(nodes.length,source.listNodes().length);
 assert.equal(accessors.length,source.listAccessors().length);
 for(const [i,node] of source.listNodes().entries()){
  assert.equal(nodes[i].getName(),node.getName());
  assert.deepEqual(nodes[i].getExtras(),node.getExtras());
  assert.deepEqual(nodes[i].getWorldMatrix(),node.getWorldMatrix());
 }
 for(const [i,a] of source.listAccessors().entries())assert.deepEqual(accessors[i].getArray(),a.getArray(),model.target+' accessor '+i);
}
const periodMeasurements={};
const costumeBases=new Map();
const outfits=new Map();
const costumedActors=new Set(Object.keys(periods).filter(costumeOnly).map(k=>periods[k].agent));
function checkCostumeRig(entry,actor,part){
 const keys=['body','neckMount','head','cranium','leftEye','rightEye','leftArm','leftForearm','leftHand','rightArm','rightForearm','rightHand','leftLeg','rightLeg','book','brush'];
 const rest={root:actor.getWorldMatrix(),parts:keys.map(k=>part(k).getWorldMatrix()),grips:['left','right'].map(s=>part(s+'Forearm').getExtras().handAnchorY)};
 if(!entry.variant)costumeBases.set(entry.agent,rest);
 else assert.deepEqual(rest,costumeBases.get(entry.agent),entry.variant+' must retain the actor’s rest pose and grips');
 if(!periods[entry.agent+'-ceremony']||(entry.variant&&!entry.variant.endsWith('-ceremony')))return;
 const vertices=name=>part(name).getMesh().listPrimitives()[0].getAttribute('POSITION');
 const face=createHash('sha256').update(vertices('face').getArray()).digest('hex');
 const hair=vertices('cranium_Combed_dark_hair').getCount();
 const robe=vertices('body_Woven_silk').getCount();
 if(!entry.variant)outfits.set(entry.agent,{face,hair,robe});
 else{
  const original=outfits.get(entry.agent);
  assert.equal(face,original.face,'ceremony retains face '+entry.agent);
  assert(hair!==original.hair&&robe!==original.robe,'ceremony changes both hair and garment '+entry.agent);
  if(entry.agent==='jialian')assert(!part('cranium_Brushed_gold_thread')&&!part('cranium_Polished_jade_and_enamel')&&!part('body_Polished_jade_and_enamel'),'plain clothes have no gold or jade ornaments');
 }
}
const faceHashes=new Set();
const castMeasurements={};
const baoyuFaces=new Map();
function worldPoints(node){
 const matrix=new Matrix4().fromArray(node.getWorldMatrix());
 return node.getMesh().listPrimitives().flatMap(p=>{
  const positions=p.getAttribute('POSITION');
  return Array.from({length:positions.getCount()},(_,i)=>new Vector3().fromArray(positions.getElement(i,[])).applyMatrix4(matrix));
 });
}
function measureActor(agent,part){
 const design=cast[agent],height=design.height??design.anatomy.height;
 const eyeY=part('leftEye').getWorldMatrix()[13];
 const head=worldPoints(part('face'));
 const scalpY=Math.max(...head.map(v=>v.y));
 const headRatio=(scalpY-Math.min(...head.map(v=>v.y)))/height;
 assert(Math.abs(eyeY-part('rightEye').getWorldMatrix()[13])<.002&&eyeY>height*.86&&eyeY<height*.96,'eye height '+agent);
 assert(scalpY>eyeY+.07&&Math.abs(scalpY-height)<.07,'scalp placement '+agent);
 if(design.child)assert(headRatio>.18&&part('cranium').getScale()[1]>1.1,'child proportions '+agent);
 if(agent==='baoyu'||agent==='zhenbaoyu')baoyuFaces.set(agent,head);
 if(agent==='zhenbaoyu')assert(!part('pendant')&&!part('pendantJade')&&!part('pendantCord'),'only Jia carries the jade pendant');
 const measurements={height,eyeY,scalpY,headRatio};
 for(const side of ['left','right']){
  const hand=worldPoints(part(side+'Hand'));
  const leg=part(side+'Leg').listChildren().filter(n=>n.getMesh()).flatMap(worldPoints);
  const soleY=Math.min(...leg.map(v=>v.y));
  const shoe=leg.filter(v=>v.y<.045*height);
  const footLength=Math.max(...shoe.map(v=>v.z))-Math.min(...shoe.map(v=>v.z));
  const fingersY=Math.min(...hand.map(v=>v.y));
  const handLength=Math.max(...hand.map(v=>v.y))-fingersY;
  assert(soleY>=-.003&&soleY<.005&&footLength>height*.1&&footLength<height*.18,'shoe and ground '+agent+' '+side);
  assert(handLength>height*.085&&handLength<height*.15&&fingersY>height*.33&&fingersY<height*.46,'hand and fingertips '+agent+' '+side);
  measurements[side]={soleY,footLength,handLength,fingersY};
 }
 castMeasurements[agent]=measurements;
}
function checkLookalikes(){
 const a=baoyuFaces.get('baoyu'),b=baoyuFaces.get('zhenbaoyu');
 assert.equal(castMeasurements.baoyu.height,castMeasurements.zhenbaoyu.height);
 assert.equal(a.length,b.length);
 // Draco may reorder points. Measure the two-way nearest-neighbour distance
 // of the neutral faces in metres instead of comparing raw vertex indices.
 function distance(from,to){
  let max=0;
  for(const p of from){
   let best=Infinity;
   for(const q of to)best=Math.min(best,p.distanceToSquared(q));
   max=Math.max(max,best);
  }
  return Math.sqrt(max);
 }
 const difference=Math.max(distance(a,b),distance(b,a));
 assert(difference>0&&difference<.002,'Baoyu faces must remain close and independently shaped');
 return difference;
}
// Rasterize only the 56 × 36 mm mouth region in the head's local XY
// plane, taking the frontmost triangle at 1 mm intervals. A swatch check
// alone misses incisors showing through closed lips and a lining that
// intersects a slim jaw. Work from decoded geometry, not studio lights.
function checkMouth(part,path){
 const lining=part('lashes').getMesh(),face=part('face').getMesh();
 const primitive=lining.listPrimitives()[0];
 const pos=primitive.getAttribute('POSITION'),colors=primitive.getAttribute('COLOR_0');
 const oral=Array.from({length:pos.getCount()},(_,i)=>pos.getElement(i,[])).filter(p=>p[1]<.01);
 assert(oral.length>=120,'oral lining and incisor arc '+path);
 // character_anatomy.py places the bottom row 23 mm below lip level.
 // The lining stays still as the face opens and smiles.
 const level=Math.min(...oral.map(point=>point[1]))+.023;
 const half=28,above=12,below=24,width=half*2+1;
 for(const [pose,speech,grin] of [['rest',0,0],['speech',.18,0],['laugh',.43,.83]]){
  const depth=new Float32Array(width*(above+below+1)).fill(-Infinity);
  const red=new Float32Array(depth.length).fill(-1);
  for(const mesh of [face,lining]){
   const p=mesh.listPrimitives()[0],positions=p.getAttribute('POSITION');
   const morph=name=>mesh===face?p.listTargets()[mesh.getExtras().targetNames.indexOf(name)].getAttribute('POSITION'):null;
   const speak=morph('speak'),smile=morph('smile');
   const indices=p.getIndices().getArray(),points=new Array(positions.getCount());
   const vertex=i=>{
    if(points[i])return points[i];
    const v=positions.getElement(i,[]);
    if(speak&&speech){
     const delta=speak.getElement(i,[]),laugh=smile.getElement(i,[]);
     for(let axis=0;axis<3;axis++)v[axis]+=speech*delta[axis]+grin*laugh[axis];
    }
    return points[i]={x:v[0]*1000,y:(v[1]-level)*1000,z:v[2],r:mesh===face?-1:colors.getElement(i,[])[0]};
   };
   for(let i=0;i<indices.length;i+=3){
    const a=vertex(indices[i]),b=vertex(indices[i+1]),c=vertex(indices[i+2]);
    const x0=Math.max(-half,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(half,Math.max(a.x,b.x,c.x));
    const y0=Math.max(-below,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(above,Math.max(a.y,b.y,c.y));
    if(x1<x0||y1<y0)continue;
    const det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
    if(Math.abs(det)<1e-7)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det;
     const v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det;
     const w=1-u-v;
     if(u<0||v<0||w<0)continue;
     const k=(y+below)*width+x+half,z=u*a.z+v*b.z+w*c.z;
     if(z<=depth[k])continue;
     depth[k]=z;red[k]=u*a.r+v*b.r+w*c.r;
    }
   }
  }
  // Only the incisor highlight exceeds .18 in the lining's linear red
  // channel. Skin is tagged -1 regardless of complexion.
  const exposed=red.reduce((n,r)=>n+(r>.18?1:0),0);
  let visible=0,lowest=0,widest=0,highest=0,deep=0;
  for(const [i,r] of red.entries()){
   const y=Math.floor(i/width)-below,x=Math.abs(i%width-half);
   if(x<=10&&y>=-9&&y<=2&&depth[i]<.03)deep++;
   if(r<0)continue;
   visible++;widest=Math.max(widest,x);lowest=Math.min(lowest,y);highest=Math.max(highest,y);
  }
  assert.equal(deep,0,'unbacked central mouth '+path);
  // Smile shaping raises the corners. Keep the lining inside the mouth
  // envelope even on actors with a strong resting smile.
  assert(lowest>=-13&&highest<=10&&widest<=25,'lining extends outside mouth '+path);
  if(speech===0)assert.equal(exposed,0,'incisor edge visible at rest '+path);
  else assert(visible>40&&exposed>0,'occluded mouth in speech '+path);
  mouthSamples[pose]+=exposed;
 }
}

let maxCuffOffset=0;
const mouthSamples={rest:0,speech:0,laugh:0};
let linedCuffs=0;
let maxShoulderRise=0;
const standingCast=new Set(['daiyu','baochai','wangxifeng']);
const catalogue=JSON.parse(fs.readFileSync('assets/manifest.json','utf8'));
for(const source of manifest.externalAssets){
 const record=catalogue.find(r=>r.assetId===source.assetId);
 assert.equal(record.sourceSha256,hash(source.provenance));
 const clothing=source.assetId==='style3d-ming-clothing';
 const files=clothing?allFiles.filter(f=>standingCast.has(f.agent)):allFiles;
 assert.deepEqual(record.derivativeFiles,files.map(f=>f.path));
 assert.deepEqual(record.derivativeSha256,files.map(f=>hash(f.path)));
 assert.equal(extraManifest.externalAssets.some(a=>a.assetId===source.assetId),!clothing);
}

for(const entry of allFiles.filter(f=>f.path.endsWith('.glb'))){
 const document=await io.read(entry.path),root=document.getRoot();
 if(delivery)await checkDelivery(entry,root);
 const maps=root.listTextures().map(t=>t.getName());
 assert(maps.includes('brown_eye')&&maps.includes('Authored woven silk'),'shared eye and silk textures for '+entry.agent);
 assert.equal(maps.length>2,standingCast.has(entry.agent),'licensed outfit map scope '+entry.agent);
 const byPart=part=>root.listNodes().find(n=>n.getName()===entry.agent+'_'+part);
 checkMouth(byPart,entry.path);
 const actor=root.listNodes().find(n=>n.getName()===entry.agent);
 assert.equal(actor.getExtras().agentId,entry.agent);
 if(entry.detail==='low'&&costumedActors.has(entry.agent)&&(!entry.variant||costumeOnly(entry.variant)))checkCostumeRig(entry,actor,byPart);
 assert.equal(actor.getExtras().actorName,(principals[entry.agent]??extras[entry.agent]).name);
 if(entry.agent==='baoyu'){
  if(entry.variant==='baoyu-snow'){
   assert(!byPart('pendant')&&!byPart('pendantJade')&&!byPart('pendantCord'));
   for(const side of ['left','right']){
    const foot=byPart(side+'Foot');
    assert(foot?.getMesh()&&foot.getExtras().bareFoot);
    assert(byPart(side+'Leg').listChildren().includes(foot));
   }
  }else{
   const pendant=byPart('pendant');
   assert(byPart('body').listChildren().includes(pendant));
   assert.equal(pendant.listChildren().length,2);
   for(const part of ['pendantJade','pendantCord']){
    const piece=byPart(part);
    assert(pendant.listChildren().includes(piece));
    assert.deepEqual(piece.getTranslation(),[0,0,0]);
    assert(piece.listChildren().some(child=>child.getMesh()));
   }
   const [,y,z]=pendant.getTranslation();
   assert(y>1.15&&y<1.35&&z>.09&&z<.15,'jade pivot sits at the neckline');
  }
 }
 for(const [part,names] of Object.entries({
  face:['blink','speak','sorrow','smile','surprise'],
  lashes:['blink','sorrow','smile','surprise'],
  brows:['sorrow','smile','surprise'],
  leftHand:['grasp'],rightHand:['grasp']
 })){
  const mesh=byPart(part)?.getMesh();
  assert.deepEqual(mesh?.getExtras().targetNames,names,'expression interface '+entry.agent+' '+part);
  assert.equal(mesh.listPrimitives()[0].listTargets().length,names.length);
 }
 for(const [part,sign] of [['leftEye',-1],['rightEye',1]]){
  const eye=byPart(part);
  assert(eye.getMesh()&&eye.getExtras().orbitalPivot&&byPart('eyes').listChildren().includes(eye));
  const [x,y,z]=eye.getTranslation();
  assert(x*sign>.018&&x*sign<.043&&y>.021&&y<.065&&z>.046&&z<.11,'eye pivot placement '+entry.agent);
 }
 const face=root.listNodes().find(n=>n.getName()===entry.agent+'_face').getMesh().listPrimitives()[0];
 assert(face.getAttribute('COLOR_0'),'painted skin exported for '+entry.agent);
 if(entry.variant){
  assert.equal(actor.getExtras().periodVariant,entry.variant);
  assert(Math.abs(actor.getExtras().periodHeightM-entry.heightM)<1e-5);
  const rigScale=actor.getScale()[1];
  const eyeY=byPart('leftEye').getWorldMatrix()[13];
  assert(Math.abs(eyeY-byPart('rightEye').getWorldMatrix()[13])<.002);
  let scalpY=-Infinity,topY=-Infinity,soleY=Infinity;
  for(const node of root.listNodes().filter(n=>n.getMesh())){
   const matrix=new Matrix4().fromArray(node.getWorldMatrix());
   const crown=node.getName().startsWith(entry.agent+'_cranium');
   const legs=node.getName().includes('Leg')||node.getExtras().bareFoot;
   if(!crown&&!legs&&node!==byPart('face'))continue;
   for(const primitive of node.getMesh().listPrimitives()){
    const positions=primitive.getAttribute('POSITION');
    for(let i=0;i<positions.getCount();i++){
     const y=new Vector3().fromArray(positions.getElement(i,[])).applyMatrix4(matrix).y;
     if(legs)soleY=Math.min(soleY,y);
     else if(crown)topY=Math.max(topY,y);
     else scalpY=Math.max(scalpY,y);
    }
   }
  }
  assert(soleY>=-.003&&soleY<.005&&eyeY>entry.heightM*.86&&eyeY<entry.heightM*.96);
  if(entry.variant==='baoyu-snow'){
   assert.equal(topY,-Infinity,'shaved head has no cap or ornaments');
   topY=scalpY;
  }else assert(topY>scalpY);
  assert(scalpY>eyeY+.084&&Math.abs(scalpY-entry.heightM)<.055);
  periodMeasurements[entry.variant]={rigScale,eyeY,soleY,scalpY,topY};
 }
 if(entry.detail==='low'&&!entry.variant){
  measureActor(entry.agent,byPart);
  const fingerprint=createHash('sha256').update(face.getAttribute('POSITION').getArray()).digest('hex');
  assert(!faceHashes.has(fingerprint),'independent head geometry for '+entry.agent);
  faceHashes.add(fingerprint);
 }
 let triangles=0;const expressions=[];
 for(const mesh of root.listMeshes())for(const primitive of mesh.listPrimitives()){
  const position=primitive.getAttribute('POSITION'),count=position.getCount();
  for(const semantic of primitive.listSemantics()){
   const attribute=primitive.getAttribute(semantic);
   assert.equal(attribute.getCount(),count,`${entry.path} ${semantic} count`);
   assert(Array.from(attribute.getArray()).every(Number.isFinite),`${entry.path} ${semantic} finite`);
  }
  const weights=primitive.getAttribute('WEIGHTS_0');
  if(weights)for(let i=0;i<count;i++){
   const value=weights.getElement(i,[]);
   assert(value.every(w=>w>=0&&w<=1),'cloth skin weights bounded');
   assert(Math.abs(value.reduce((a,b)=>a+b,0)-1)<.002,'cloth skin weights normalized');
  }
  const indices=primitive.getIndices();assert(indices);assert(Array.from(indices.getArray()).every(i=>i<count));triangles+=indices.getCount()/3;
  for(const [index,target] of primitive.listTargets().entries()){
   const deltas=target.getAttribute('POSITION');assert(deltas&&deltas.getCount()===count);
   const array=Array.from(deltas.getArray());assert(array.every(Number.isFinite));
   const max=Math.max(...array.map(Math.abs));assert(max>0&&max<.2,`${entry.path} expression displacement ${max}`);
   expressions.push({mesh:mesh.getName(),target:mesh.getExtras().targetNames[index],maxDisplacement:max});
  }
 }
 assert(root.listNodes().find(n=>n.getName()===`${entry.agent}_face`)?.getExtras().collarProtectedFaceVertices>100,'face and jaw protected from collar compression');
 const neckMount=root.listNodes().find(n=>n.getName()===`${entry.agent}_neckMount`);
 assert(neckMount?.listChildren().some(n=>n.getName()===`${entry.agent}_head`),'head animation retains the fixed cervical mount');
 assert(neckMount.getTranslation().every((v,i)=>Math.abs(v-neckMount.getExtras().fixedCollarAnchor[i])<1e-6),'cervical correction keeps the collar attachment fixed');
 assert.equal(expressions.length,14,'two blinks, speech, nine expression channels and two grasps');
 assert(root.listTextures().every(t=>t.getImage()?.length>0),'embedded textures decoded');
 const rightForearm=root.listNodes().find(n=>n.getName()===`${entry.agent}_rightForearm`);
 assert(rightForearm.getExtras().handAnchorY<-.2&&rightForearm.getExtras().handAnchorY>-.4,'cup anchor follows anatomical forearm');
 assert(rightForearm.listChildren().some(n=>n.getName()===`${entry.agent}_brush`),'writing brush stays attached to hand');
 {
  assert.equal(root.listSkins().length,1,'per-actor cloth skeleton');
  const skin=root.listSkins()[0];
  assert.deepEqual(skin.listJoints().map(n=>n.getName()).sort(),
   ['clothBody','cloth_leftArm','cloth_rightArm','cloth_leftForearm','cloth_rightForearm'].map(s=>entry.agent+'_'+s).sort());
  for(const [index,joint] of skin.listJoints().entries()){
   const inverse=new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(index,[]));
   const bind=new Matrix4().fromArray(joint.getWorldMatrix()).multiply(inverse);
   assert(bind.elements.every((v,i)=>Math.abs(v-(i%5===0?1:0))<1e-5),'inverse bind correct at root scale '+entry.agent);
  }
  for(const part of ['leftArm','rightArm','leftForearm','rightForearm']){
   const bone=root.listNodes().find(n=>n.getName()===`${entry.agent}_cloth_${part}`),driver=root.listNodes().find(n=>n.getName()===`${entry.agent}_${part}`);
   assert(bone,'cloth animation joint '+part);
   assert(bone.getTranslation().every((v,i)=>Math.abs(v-driver.getTranslation()[i])<1e-5),'cloth and anatomical joint rest positions agree');
  }
 }
 for(const side of ['left','right']){
  const sleeve=root.listNodes().find(n=>n.getName()===`${entry.agent}_${side}_continuousSleeve`);
  assert(sleeve?.getSkin(),'tailored sleeve is a single skinned shoulder-to-cuff mesh');
  assert.equal(sleeve.getMesh().listPrimitives().length,1,'no separate elbow segment');
  const p=sleeve.getMesh().listPrimitives()[0],position=p.getAttribute('POSITION'),weights=p.getAttribute('WEIGHTS_0');
  const ys=Array.from({length:position.getCount()},(_,i)=>position.getElement(i,[])[1]);
  const fore=root.listNodes().find(n=>n.getName()===entry.agent+'_'+side+'Forearm');
  // Blender bakes the character scale into the skinned vertex coordinates.
  // The hand contact anchor sits 65 mm beyond the wrist in rig coordinates.
  const shoulderToWrist=-fore.getTranslation()[1]-fore.getExtras().handAnchorY-.065;
  const length=(Math.max(...ys)-Math.min(...ys))/actor.getScale()[1];
  assert(Math.abs(length-shoulderToWrist)<.025,'sleeve reaches the anatomical wrist '+entry.agent);
  if(entry.agent==='baoyu')assert(length>.45,'Baoyu sleeve covers upper arm and forearm');
  assert(Array.from({length:weights.getCount()},(_,i)=>weights.getElement(i,[])).some(w=>w.filter(v=>v>.1).length>1),'smooth joint weights');
  // Compare the skinned cuff in world space with the driven wrist. This
  // catches a duplicated root scale and selection of another actor's rig.
  const skin=sleeve.getSkin(),joints=skin.listJoints();
  const driver=root.listNodes().find(n=>n.getName()===entry.agent+'_'+side+'Arm');
  const joint=joints.find(n=>n.getName()===entry.agent+'_cloth_'+side+'Forearm');
  const upper=joints.find(n=>n.getName()===entry.agent+'_cloth_'+side+'Arm');
  const foreIndex=joints.indexOf(joint);
  const inverse=new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(foreIndex,[]));
  const edge=Math.min(...ys),cuff=[];
  for(const [i,y] of ys.entries())if(y-edge<.0002){
   const indexes=p.getAttribute('JOINTS_0').getElement(i,[]);
   assert(weights.getElement(i,[])[indexes.indexOf(foreIndex)]>.999,'cuff follows forearm '+entry.agent);
   cuff.push(new Vector3().fromArray(position.getElement(i,[])));
  }
  assert(cuff.length>=12);
  // A disk at the wrist also passes a rest-length check. Sample the four
  // return rings inside the narrow sleeve. Each must stay on the forearm,
  // taper inwards and deepen in shade (in the unscaled rig's millimetres).
  let previousSpan=Infinity,previousLight=Infinity;
  for(const inset of [1,4,7,9]){
   const xs=[],light=[];
   for(const [i,y] of ys.entries()){
    if(Math.abs((y-edge)*1000/actor.getScale()[1]-inset)>.2)continue;
    const indexes=p.getAttribute('JOINTS_0').getElement(i,[]);
    assert(weights.getElement(i,[])[indexes.indexOf(foreIndex)]>.999,'lining follows forearm '+entry.path);
    xs.push(position.getElement(i,[])[0]);
    const [r,g,b]=p.getAttribute('COLOR_0').getElement(i,[]);
    light.push(r+g+b);
   }
   const span=Math.max(...xs)-Math.min(...xs),value=Math.max(...light);
   assert(xs.length>=12&&span>0&&span<previousSpan&&value<previousLight,'turned cuff lining '+entry.path+' '+side+' '+inset);
   previousSpan=span;previousLight=value;
  }
  linedCuffs++;
  const center=new Vector3();
  for(const axis of ['x','y','z']){
   const values=cuff.map(v=>v[axis]);
   center[axis]=(Math.min(...values)+Math.max(...values))/2;
  }
  const sign=side==='left'?-1:1;
  // The top 40 mm of the sleeve should sit still as a reader lifts
  // the book or a writer reaches forward. The elbow remains free.
  const upperIndex=joints.indexOf(upper);
  const shoulder=upper.getWorldMatrix()[13];
  const rest=new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(upperIndex,[]));
  const angle=entry.agent==='baoyu'?.342:.296;
  upper.setRotation(new Quaternion().setFromEuler(new Euler(entry.agent==='baoyu'?-.001:-.187,0,sign*angle)).toArray());
  const offset=new Matrix4().fromArray(upper.getWorldMatrix()).multiply(rest);
  let samples=0,rise=0;
  for(const [i,y] of ys.entries())if(y>=shoulder-.04*actor.getScale()[1]){
   const bone=p.getAttribute('JOINTS_0').getElement(i,[]).indexOf(upperIndex);
   const w=bone<0?0:weights.getElement(i,[])[bone];
   const target=new Vector3().fromArray(position.getElement(i,[])).applyMatrix4(offset);
   rise=Math.max(rise,(target.y-y)*w);
   samples++;
  }
  assert(samples>30&&rise<.002,'shoulder cap lift '+entry.path+' '+side+' '+rise);
  maxShoulderRise=Math.max(maxShoulderRise,rise);
  for(const [pitch,flex] of [[0,-.025],[-.46,-.85],[-.24,-1.85]]){
   const set=(nodes,x,z)=>nodes.forEach(n=>n.setRotation(new Quaternion().setFromEuler(new Euler(x,0,z)).toArray()));
   set([driver,upper],pitch,.14*sign);
   set([fore,joint],flex,-.15*sign);
   const skinned=center.clone().applyMatrix4(inverse).applyMatrix4(new Matrix4().fromArray(joint.getWorldMatrix()));
   const wrist=new Vector3(0,fore.getExtras().handAnchorY+.065,0).applyMatrix4(new Matrix4().fromArray(fore.getWorldMatrix()));
   const error=skinned.distanceTo(wrist);
   assert(error<.017,'cuff drift '+entry.agent+' '+error);
   maxCuffOffset=Math.max(maxCuffOffset,error);
  }
 }
 const primitives=root.listMeshes().reduce((count,m)=>count+m.listPrimitives().length,0);
 if(entry.detail==='low')assert(triangles<=55000&&primitives<=24,'mobile character budget '+entry.agent);
 results.push({path:entry.path,variant:entry.variant,triangles,primitives,meshes:root.listMeshes().length,textures:root.listTextures().length,expressions});
}
for(const agent of ['baoyu','daiyu','baochai','wangxifeng'])assert(results.find(r=>r.path.endsWith(`/${agent}.glb`)).triangles>results.find(r=>r.path.endsWith(`/${agent}-low.glb`)).triangles*2);
const baselinePath=process.env.GARDEN_CHARACTER_BASELINE;
const baseline=baselinePath?JSON.parse(fs.readFileSync(baselinePath,'utf8')):[];
const preserved=baseline.filter(f=>!f.path.startsWith('public/models/characters/')&&!f.path.startsWith('public/textures/characters/'));
for(const file of preserved)assert.equal(createHash('sha256').update(fs.readFileSync(file.path)).digest('hex'),file.sha256,`Preserve ${file.path}`);
fs.mkdirSync('reports/characters/silk',{recursive:true});
assert.equal(faceHashes.size,visible.size);
const baoyuFaceDistanceM=checkLookalikes();
fs.writeFileSync('reports/characters/silk/models.json',JSON.stringify({revision:manifest.revision,periodMeasurements,baseMeasurements:faceMeasurements,uniqueMobileFaces:faceHashes.size,castMeasurements,baoyuFaceDistanceM,maxCuffOffset,maxShoulderRise,linedCuffs,oralIncisorSamples:mouthSamples,models:results,unchangedOtherPublicFiles:preserved.length},null,2)+'\n');
console.log(`Decoded ${results.length} character GLBs. Checked morphs, attributes, indices, textures, ${linedCuffs} lined cuffs and three mouth poses per model.`);
if(preserved.length)console.log(`${preserved.length} other public files unchanged.`);
if(delivery)console.log(`Compared ${results.length} delivered rigs, transforms and decoded accessors. Verified ${delivery.sharedMaps.length} shared maps.`);
