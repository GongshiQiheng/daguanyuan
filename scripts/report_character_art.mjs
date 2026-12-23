/**
 * After models:characters, models:character-delivery and models:characters:check.
 * GARDEN_CAST_INSPECTION=1 during generation adds the low-mesh full views.
 * GARDEN_CAST_TURNS=1 adds the --turns sources. --periods uses the
 * costume studies rendered during a regular or periods-only model run.
 * To refresh the expression plate, preview daiyu, qingwen and wangxifeng
 * separately via GARDEN_CHARACTER_PREVIEW=<id>, GARDEN_CHARACTER_LOW=1 and
 * GARDEN_CHARACTER_VIEWS=face,sorrow,smile,laugh,surprise,glance,look.
 * --details uses high-detail previews of the four principal roles with
 * GARDEN_CHARACTER_VIEWS=seam,talk,beam,wrist,sleeve,drape.
 * --archive uses the CPU renders from Blender with
 * blender/simulation_characters.blend --python blender/inspect_character_archive.py.
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import assert from 'node:assert/strict';

const output='reports/characters/silk';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const main=read('config/simulation.characters.json').characters;
const extras=read('config/character-extras.json');
const cast={...main,...extras.characters};
const ids=Object.keys(cast);
const local='.local/cast';
const image=(id,view)=>local+'/'+id+'-'+view+'.png';

// Full studio views should include the headdress, both shoes and a continuous
// silhouette from crown to ground. Check the source before any cropping.
async function fullView(id,view){
 const file=image(id,view);
 const {data,info:{width,height}}=await sharp(file).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
 let first=-1,last=-1;
 for(let row=0;row<height;row++){
  const pixels=data.subarray(row*width,(row+1)*width);
  if(!pixels.some(v=>v>10))continue;
  assert(row>0&&row<height-1&&pixels[0]<=10&&pixels[width-1]<=10,'cropped figure '+file);
  if(first===-1)first=row;
  else assert.equal(last+1,row,'gap in full figure '+file);
  last=row;
 }
 assert(last-first>height*.75,'incomplete figure '+file);
 return sharp(file);
}

function label(w,h,size,name,left,top){
 const text=name.replaceAll('&','&amp;').replaceAll('<','&lt;');
 return {input:Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#f4efdf"/><text x="50%" y="${Math.round(h*.7)}" font-size="${size}" font-family="PingFang SC,Heiti SC,sans-serif" fill="#324c4d" text-anchor="middle">${text}</text></svg>`),left,top};
}
function sheet(width,height){
 return sharp({create:{width,height,channels:3,background:'#e6e0cf'}});
}
async function roster(compare){
 const cols=Math.ceil(Math.sqrt(ids.length)),w=compare?177:258,h=compare?136:314;
 const layers=[];
 for(const [i,id] of ids.entries()){
  const left=i%cols*w,top=Math.floor(i/cols)*h;
  if(compare){
   const mobile=await (await fullView(id,'mobile')).trim({background:'#00000000',threshold:4}).png().toBuffer();
   for(const height of [35,90]){
    const {data,info}=await sharp(mobile).resize({height}).png().toBuffer({resolveWithObject:true});
    assert.equal(info.height,height);
    layers.push({input:data,left:left+(height===35?48:107)-Math.floor(info.width/2),top:top+101-height});
   }
   layers.push(label(w-2,28,16,cast[id].name,left,top+h-28));
  }else{
   const input=await sharp('public/textures/characters/'+id+'.png').resize({width:w-4}).png().toBuffer();
   layers.push({input,left:left+2,top});
   layers.push(label(w,42,22,cast[id].name,left,top+h-42));
  }
 }
 const result=sheet(w*cols,h*Math.ceil(ids.length/cols)).composite(layers);
 if(compare)await result.png().toFile(output+'/scale-35-90.png');
 else await result.jpeg({quality:94}).toFile(output+'/portraits.jpg');
}

// Compare each face to a full figure at a common design scale. Include the
// original Baoyu and Jia Lan beside their counterparts in this set of studies.
async function appearanceStudies(){
 const rows=[
  ['baoyu','zhenbaoyu','baner','jialan','jiacong'],
  ['wenguan','ouguan','fangguan','ruhua','chunxian'],
  ['liwen','liqi','xingxiuyan','xiuju','qiuwen'],
  ['caiming','xinger','fenger','shadajie','wuxindengjia'],
  ['jiajing','jiadairu','youlaoniang','daopo','wangr'],
  ['huoqi','baoyong','xiashouzhong','changshi','xiping']
 ];
 const w=371,h=321,layers=[];
 for(const [i,row] of rows.entries())for(const [j,id] of row.entries()){
  const role=cast[id],height=role.height??role.anatomy.height;
  const left=j*w,top=i*h;
  const portrait=await sharp('public/textures/characters/'+id+'.png').resize({width:233}).png().toBuffer();
  const {data,info}=await sharp(image(id,'mobile')).trim({background:'#00000000',threshold:4})
   .resize({height:Math.round(height*150)}).png().toBuffer({resolveWithObject:true});
  layers.push({input:portrait,left,top:top+10},{input:data,left:left+294-Math.floor(info.width/2),top:top+277-info.height});
  layers.push(label(w-3,39,21,role.name+'　'+height.toFixed(2)+' m',left,top+282));
 }
 await sheet(w*5,h*rows.length).composite(layers).jpeg({quality:94}).toFile(output+'/appearance.jpg');
}

async function expressions(){
 const layers=[],w=196,h=261;
 const views={face:'静',sorrow:'含愁',smile:'浅笑',laugh:'欢笑',surprise:'惊讶',glance:'左下',look:'右上'};
 const actors=['daiyu','qingwen','wangxifeng'];
 for(const [i,id] of actors.entries()) for(const [j,mode] of Object.keys(views).entries()){
  const left=j*w,top=i*h;
  const input=await sharp(image(id,mode)).extract({left:91,top:94,width:328,height:390}).resize({width:w}).png().toBuffer();
  layers.push({input,left,top},label(w,28,16,views[mode],left,top+h-28));
 }
 await sheet(w*Object.keys(views).length,h*actors.length).composite(layers).png().toFile(output+'/expressions.png');
}

// The first row comes from the project's archived studio renders. These
// are art-direction comparisons, not captures from a live browser.
async function history(){
 const actors=['daiyu','baoyu','baochai','wangxifeng'];
 const layers=[],w=296,h=366;
 for(const [j,id] of actors.entries()){
  for(const [i,dir] of ['reports/characters/ming-20260927',output].entries()){
   const left=j*w,top=i*h;
   const input=await sharp(dir+'/'+id+'-face.png').resize({width:w-2}).png().toBuffer();
   layers.push({input,left,top},label(w-2,30,17,cast[id].name+(i?' · 新版':' · 旧版存档'),left,top+h-30));
  }
 }
 await sheet(w*actors.length,h*2).composite(layers).jpeg({quality:95}).toFile(output+'/comparison.jpg');
}

async function payloads(){
 const {models:metrics}=read(output+'/models.json');
 const {models,sharedMaps}=read(output+'/character-delivery.json');
 const sum=x=>x.reduce((a,b)=>a+b,0);
 const rows=[];
 for(const category of ['core-low','core-high','extras-low','all-low','period-low']){
  const pick=models.filter(({source})=>{
   const low=source.endsWith('-low.glb');
   const actor=source.split('/').at(-1).replace(/(-low)?\.glb$/,'');
   if(extras.periodVariants[actor])return category==='period-low'&&low;
   if(category==='period-low')return false;
   assert(cast[actor],actor);
   return category==='all-low'?low:category==='core-high'?!low:low&&Boolean(main[actor])===(category==='core-low');
  });
  const maps=sharedMaps.filter(s=>pick.some(o=>o.maps.includes(s.file)));
  const px=await Promise.all(maps.map(async m=>{
   const {width,height}=await sharp(m.file).metadata();
   return width*height*4;
  }));
  const geo=pick.map(m=>metrics.find(k=>k.path===m.source));
  const textureBytes=sum(maps.map(m=>m.bytes));
  rows.push({
   category,actors:pick.length,primitives:sum(geo.map(m=>m.primitives)),triangles:sum(geo.map(m=>m.triangles)),
   maxTriangles:Math.max(...geo.map(m=>m.triangles)),sourceBytes:sum(pick.map(m=>m.sourceBytes)),
   deliveredBytes:sum(pick.map(m=>m.geometryBytes))+textureBytes,maxMeshBytes:Math.max(...pick.map(m=>m.geometryBytes)),
   sharedMaps:maps.length,textureBytes,textureRGBA8NoMips:sum(px)
  });
 }
 fs.writeFileSync(output+'/payloads.json',JSON.stringify(rows,null,2)+'\n');
 console.table(rows);
}

// Compare the same four stream models and the unique texture files named
// by those models. This excludes portraits, gzip, mip chains and scene assets.
async function comparePayloads(revision){
 assert(/^[a-f0-9]{7,40}$/.test(revision),'A local commit ID is required');
 const commit=execFileSync('git',['rev-parse','--verify',revision+'^{commit}'],{encoding:'utf8'}).trim();
 const previous=file=>execFileSync('git',['show',commit+':'+file],{maxBuffer:10*1024*1024});
 async function inspect(load){
  const files=[],maps=new Set();
  let primitives=0,triangles=0,textureRGBA8NoMips=0;
  function input(file){
   const bytes=load(file);
   files.push({file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
   return bytes;
  }
  for(const id of Object.keys(main)){
   const file='public/models/characters-stream/'+id+'-low.glb',bytes=input(file);
   const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
   for(const image of doc.images){
    const map=path.posix.join(path.posix.dirname(file),image.uri);
    assert(/^public\/textures\/characters-shared\/[a-f0-9]+\.(png|webp)$/.test(map));
    maps.add(map);
   }
   for(const primitive of doc.meshes.flatMap(m=>m.primitives)){
    primitives++;
    triangles+=doc.accessors[primitive.indices].count/3;
   }
  }
  for(const file of maps){
   const {width,height}=await sharp(input(file)).metadata();
   textureRGBA8NoMips+=width*height*4;
  }
  return {deliveredBytes:files.reduce((s,f)=>s+f.bytes,0),triangles,primitives,sharedMaps:maps.size,textureRGBA8NoMips,files};
 }
 const baseline=await inspect(previous),current=await inspect(file=>fs.readFileSync(file));
 const reduction=Object.fromEntries(Object.keys(baseline).filter(k=>k!=='files').map(k=>[k,1-current[k]/baseline[k]]));
 fs.writeFileSync(output+'/core-low-comparison.json',JSON.stringify({commit,baseline,current,reduction},null,2)+'\n');
}
await payloads();
await roster(false);
if(process.argv.includes('--mobile')){
 await roster(true);
 await appearanceStudies();
}
if(process.argv.includes('--expressions'))await expressions();
if(process.argv.includes('--details')){
 const views={seam:'静止',talk:'说话',beam:'笑',wrist:'袖里',sleeve:'屈肘',drape:'抬臂'};
 const layers=[],w=286,h=322;
 for(const [row,id] of Object.keys(main).entries())for(const [col,mode] of Object.keys(views).entries()){
  const left=col*w,top=row*h;
  const input=await sharp(image(id,mode)).resize({width:w-2}).png().toBuffer();
  layers.push({input,left,top},label(w-2,32,18,cast[id].name+' · '+views[mode],left,top+h-32));
 }
 await sheet(w*Object.keys(views).length,h*Object.keys(main).length).composite(layers)
  .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(output+'/details.jpg');
}
if(process.argv.includes('--history'))await history();
const baseline=process.argv.find(a=>a.startsWith('--baseline='));
if(baseline)await comparePayloads(baseline.slice('--baseline='.length));

// GARDEN_CAST_INSPECTION=1 GARDEN_CAST_TURNS=1 during models:characters
// creates the orthographic views at the same actor-relative height.
async function turnarounds(){
 const cols=5,w=135,h=262,layers=[];
 for(const [i,id] of ids.entries()){
  const left=i%cols*w*3,top=Math.floor(i/cols)*(h+30);
  for(const [j,pose] of ['front','side','rear'].entries()){
   const input=await (await fullView(id,pose)).resize({width:w,height:h,fit:'contain',background:'#00000000'}).png().toBuffer();
   layers.push({input,left:left+w*j,top});
  }
  layers.push(label(3*w-2,30,17,cast[id].name,left,top+h));
 }
 await sheet(cols*3*w,Math.ceil(ids.length/cols)*(h+30)).composite(layers).jpeg({quality:92}).toFile(output+'/turnarounds.jpg');
}
if(process.argv.includes('--turns'))await turnarounds();

// Full figures use the same projected world-unit scale for each variant.
// Bust views are framed individually to reveal hair and facial details.
async function periodPlate(){
 const roles=Object.entries(extras.periodVariants);
 const tallest=Math.max(...roles.map(([,role])=>role.heightM));
 const width=1160,height=372,layers=[];
 for(const [i,[id,role]] of roles.entries()){
  const y=i*height;
  for(const [k,view] of ['front','side','rear','fronthead','sidehead','rearhead'].entries()){
   const size=k<3?Math.round((height-24)*role.heightM/tallest):247;
   const source=k<3?await fullView(id,view):sharp(image(id,view));
   const {data,info}=await source.resize({height:size}).png().toBuffer({resolveWithObject:true});
   const left=Math.round((k<3?(k+.5)*147:(k-2.5)*236+447)-info.width/2);
   layers.push({input:data,left,top:y+height-10-size});
  }
  layers.push(label(670,60,25,role.name+'　·　第'+role.chapters.join('、')+'回',465,y+12));
 }
 await sheet(width,height*roles.length).composite(layers).jpeg({quality:94}).toFile(output+'/periods.jpg');
}
// Ch. 65 changes dress and hair while retaining both actors' faces and rigs.
async function ceremonyPlate(){
 const width=369,height=424,layers=[];
 for(const [i,id] of ['jialian','jialian-ceremony','youerjie','youerjie-ceremony'].entries()){
  const outfit=extras.periodVariants[id],person=cast[outfit?.agent??id],left=i*width;
  const title=outfit?.name??person.name+' · 常规造型';
  const portrait=outfit?image(id,'fronthead'):'public/textures/characters/'+id+'.png';
  const bust=await sharp(portrait).resize({width:217,height:241,fit:'cover',position:'north'}).png().toBuffer();
  const {data,info}=await (await fullView(id,'front')).resize({height:Math.round(person.height*190)}).png().toBuffer({resolveWithObject:true});
  layers.push({input:bust,left,top:126},{input:data,left:left+288-Math.floor(info.width/2),top:369-info.height});
  layers.push(label(width-2,53,23,title,left,371));
 }
 await sheet(width*4,height).composite(layers).jpeg({quality:95}).toFile(output+'/ceremony.jpg');
}
if(process.argv.includes('--periods')){
 await periodPlate();
 if(process.argv.includes('--turns'))await ceremonyPlate();
}

async function studioFittings(){
 const layers=[],width=276,height=344;
 const shots=[
  ['baoyu','jade','佩玉'],['baoyu','lift','提玉'],['baoyu','cord','留绦'],['baoyu','off','摘玉解绦'],
  ['baoyu','rest','宝玉垂手'],['baoyu','reach','宝玉抬臂'],['daiyu','rest','黛玉垂手'],['daiyu','reach','黛玉抬臂']
 ];
 for(const [index,[id,pose,title]] of shots.entries()){
  for(const [row,level] of ['high','low'].entries()){
   const left=(index%4)*width,top=(2*Math.floor(index/4)+row)*height;
   const input=await sharp(image(id,level+'-'+pose)).resize({width:width-2}).png().toBuffer();
   layers.push({input,left,top},label(width-2,35,18,title+' · '+(row?'低模':'高模'),left,top+height-35));
  }
 }
 await sheet(4*width,4*height).composite(layers).jpeg({quality:93}).toFile(output+'/archive.jpg');
}
if(process.argv.includes('--archive'))await studioFittings();
