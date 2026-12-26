import assert from 'node:assert/strict';
import {copyFileSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {archiveEnv,verifyArchive} from '../../desktop/archive.mjs';
import {digest} from '../book.mjs';
import {destination,gallery,movie,panels,pictures} from './spec.mjs';

const media=path=>join(destination,path);
const archive=resolve(dirname(destination),'DaguanyuanDemo-store-zh-Hans.zip');
const inProgress=resolve('.local/demo-review','DaguanyuanDemo-store.tmp.zip');
const read=path=>readFileSync(media(path));
const text=name=>read(name).toString('utf8');
const source=process.env.DEMO_FOOTAGE||'.local/demo-review/take';
const ff=process.env.FFMPEG||'ffmpeg',probe=process.env.FFPROBE||'ffprobe';
mkdirSync(dirname(inProgress),{recursive:true});
mkdirSync(media('gameplay'),{recursive:true});
for(const file of ['CREDITS.txt','PLAY.txt'])copyFileSync('assets/demo/'+file,media(file));
copyFileSync('docs/world/demo/STORE.zh-CN.md',media('STORE.zh-CN.md'));
const copy=text('STORE.zh-CN.md');
const segment=heading=>copy.split('## '+heading+'\n')[1].split('\n## ')[0].trim();
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
assert.equal(segment('商店名称'),'大观园 · 入梦 试玩版');
assert(segment('简短描述').length<300);
const tiles=gallery.map(([id,capture,caption,detail])=>{
  const file='gameplay/'+id+'.png';
  if(existsSync(join(source,capture+'.png')))copyFileSync(join(source,capture+'.png'),media(file));
  return '<button type="button" data-name="'+escape(caption)+'" data-word="'+escape(detail)+'"><img loading="lazy" alt="" src="'+file+'" width="1920" height="1080"><span><b>'+id.slice(0,2)+'</b>'+escape(caption)+'</span></button>';
});
const html=readFileSync(new URL('showcase.html',import.meta.url),'utf8')
  .replace('__GALLERY__',tiles.join('\n')).replaceAll('__MOVIE__',movie)
  .replace('__DESCRIPTION__',escape(segment('简短描述'))).replace('__DISCLOSURE__',escape(segment('生成式 AI 使用说明草稿')));
assert(!/__[A-Z]+__|(?:https?:)?\/\/[^\s]+\.[a-z]{2,}\//i.test(html),'Unresolved template or third party request');
for(const link of html.matchAll(/(?:src|href)="([^"#]+)"/g))assert(existsSync(media(link[1])),link[1]);
writeFileSync(media('index.html'),html);
const documents=['index.html','STORE.zh-CN.md','PLAY.txt','CREDITS.txt'];
for(const file of documents)assert(!text(file).includes('\uFFFD')&&!text(file).includes('/Users/'),file);
const frame='video/frame.png';
const assets=[...Object.values(panels),...pictures.map(id=>['gameplay/'+id+'.png',1920,1080]),[frame,1920,1080]];
const checks=[];
const fileInfo=path=>({path,bytes:lstatSync(media(path)).size,sha256:digest(read(path))});
for(const [path,width,height] of assets){
  const image=sharp(media(path),{failOn:'warning'});
  const original=await image.metadata();
  assert.equal(original.format,path.endsWith('.jpg')?'jpeg':'png',path);
  assert.deepEqual([original.width,original.height],[width,height],path);
  const stats=await image.stats();
  assert(stats.channels[0].stdev>10&&stats.channels[1].stdev>10,path+' blank');
  if(path==='library/logo.png'||path==='icons/shortcut.png'){
    assert(original.hasAlpha&&stats.channels[3].min===0&&stats.channels[3].max===255,path+' alpha');
  }
  checks.push({...fileInfo(path),width,height});
}
assert.equal(new Set(checks.map(c=>c.sha256)).size,assets.length,'Duplicate artwork');
assert(pictures.length>=5);
const meta=JSON.parse(execFileSync(probe,['-v','error','-of','json','-show_streams','-show_format',media(movie)],{encoding:'utf8'}));
const video=meta.streams.find(s=>s.codec_type==='video');
const audio=meta.streams.find(s=>s.codec_type==='audio');
assert.equal(meta.streams.length,2);
assert.deepEqual([video.width,video.height,video.r_frame_rate,video.codec_name,video.pix_fmt],[1920,1080,'30/1','h264','yuv420p']);
assert.deepEqual([audio.codec_name,audio.sample_rate,audio.channels],['aac','48000',2]);
assert(Number(video.bit_rate)>5000000&&Math.abs(Number(video.duration)-Number(audio.duration))<.04);
execFileSync(ff,['-v','error','-xerror','-i',media(movie),'-f','null','-'],{stdio:'inherit'});
checks.push({...fileInfo(movie),frames:Number(video.nb_frames),seconds:Number(video.duration),videoBps:Number(video.bit_rate),audioBps:Number(audio.bit_rate)});
checks.push(...documents.map(fileInfo));
const manifest='SHA256SUMS.txt';
writeFileSync(media(manifest),checks.map(v=>v.sha256+'  '+v.path+'\n').join(''));
const files=[...checks,fileInfo(manifest)];
const listing=readdirSync(destination,{recursive:true}).filter(f=>!lstatSync(media(f)).isDirectory()).map(file=>file.replaceAll('\\','/')).sort();
assert.deepEqual(listing,files.map(f=>f.path).sort(),'Review extras or missing files before release');
for(const path of listing)assert(lstatSync(media(path)).isFile(),'Only regular files may be distributed');
const releaseName=basename(destination);
const zip=existsSync(inProgress)?inProgress.replace('.tmp.',String(process.pid)+'.tmp.'):inProgress;
execFileSync('zip',['-X','-q','-0',zip,...listing.map(name=>releaseName+'/'+name)],{cwd:dirname(destination),env:archiveEnv});
await verifyArchive({releaseName,zip},files);
renameSync(zip,archive);
const report={version:1,assets:checks,archive:{size:lstatSync(archive).size,sha256:digest(readFileSync(archive))}};
writeFileSync(archive.replace('.zip','.manifest.json'),JSON.stringify(report,null,2)+'\n');
console.log({artwork:Object.keys(panels).length,gameplay:pictures.length,video:checks.find(item=>item.path===movie),zip:report.archive});
