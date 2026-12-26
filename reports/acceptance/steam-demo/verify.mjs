// Run from the project root. Sources on disk are needed for the quotation check.
// The shipped measurements can be replayed without rebuilding or running Electron.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {demoBook} from '../../../scripts/demo/book.mjs';
import {digest,fileDigest,product,readJSON,root} from '../../../scripts/desktop/paths.mjs';
import {byPlace,compareWindow,groups} from './series.mjs';
import {summarize} from '../../../scripts/desktop/measurements.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const file = name => join(here,name);
const proof = readJSON(file('technical.json'));
const browser = readJSON(file('browser.json'));
const bytes = readFileSync(file('runs.json.gz'));
assert.equal(proof.samples, digest(bytes));
assert.deepEqual(proof.product,product);
const {install,hour,control,solo,mac} = JSON.parse(gunzipSync(bytes,{maxOutputLength:8388608}));
const asar = proof.asarSha256;
assert.equal(mac.files.find(f=>f.path.endsWith('/app.asar')).sha256,asar);
assert.deepEqual(mac.archive,proof.artifacts['DaguanyuanDemo-darwin-arm64.zip']);
assert.equal(proof.web.sha256,mac.web.sha256);
for(const [name,test] of Object.entries({install,hour,control,solo})){
  const {reportSha256,...expected}=proof[name];
  assert.equal(digest(test),reportSha256,name);
  assert.deepEqual(summarize(JSON.parse(test),mac),expected,name);
  assert(expected.folio.replay && expected.folio.unchanged && expected.keepsake.unchanged);
  assert.equal(expected.recalled,9);
  assert.equal(expected.story.beats,64);
}
assert(proof.control.relocated&&proof.control.archiveSha256===mac.archive.sha256&&proof.control.repeat.elapsedMs>=480000);
assert(proof.install.relocated&&proof.install.archiveSha256===mac.archive.sha256);
assert(proof.hour.repeat.elapsedMs>=3600000);
const cycles=JSON.parse(hour).first.stress.cycles;
assert.deepEqual(proof.intervalsByCycleRange,groups(cycles));
assert.deepEqual(proof.byScene.hour,byPlace(cycles));
assert.deepEqual(proof.byScene.control,byPlace(JSON.parse(control).first.stress.cycles));
const other=JSON.parse(solo).first.stress;
assert.equal(other.minutes,60);
assert.equal(JSON.parse(hour).first.stress.minutes,60);
assert.equal(JSON.parse(control).first.stress.minutes,8);
assert.notEqual(proof.solo.reportSha256,proof.hour.reportSha256);
assert(proof.solo.relocated&&proof.solo.archiveSha256===mac.archive.sha256&&proof.solo.repeat.elapsedMs>=3600000);
assert.deepEqual(proof.byScene.solo,byPlace(other.cycles));
assert.deepEqual(proof.match,compareWindow(cycles,other.cycles));
assert.equal(proof.match.hour.frames,proof.match.solo.frames);
assert.deepEqual(proof.independentByCycleRange,groups(other.cycles));
const system=proof.systemDuringRepeat;
assert(system.samples.length>=2 && system.samples.at(-1)[0]>=proof.solo.elapsedMs && system.pageBytes>0);
for(const [i,row] of system.samples.entries()){
  assert(row.length===system.columns.length && row.every((v,j)=>Number.isSafeInteger(v)&&v>=(system.samples[i-1]?.[j]??0)));
}
assert.equal(proof.solo.repeat.cycles*3,proof.solo.repeat.measurements.samples);
assert.equal(proof.hour.repeat.cycles*3,proof.hour.repeat.measurements.samples);
const {recovery,startup}=proof;
assert.equal(startup.asarSha256,asar);
assert.equal(startup.samples.length,5);
for(const [key,range] of Object.entries(startup.range)){
  const t=startup.samples.map(r=>r[key]).sort((a,b)=>a-b);
  assert.deepEqual(range,{min:t[0],median:t[2],max:t[4]});
}
assert(recovery.to.asarSha256===asar && recovery.to.archiveSha256===mac.archive.sha256);
assert.notEqual(recovery.from.asarSha256,asar);
assert.equal(recovery.normalQuitMarker,false);
assert.equal(recovery.interrupted,'after-first-complete-loop');
assert.equal(recovery.recalled,proof.install.recalled);
assert.equal(recovery.manualBeat,proof.install.manualBeat);
assert.equal(recovery.ending,proof.install.story.ending);
assert.deepEqual(recovery.issues,[]);
assert.equal(recovery.contextLosses,0);


// These two small Info-ZIP archives have a single central directory, no
// comments or Zip64 entries. Only the in-memory copy is touched. Keep
// original ZIP hashes and all non-time bytes in the release comparison.
function withoutDosTimestamps(path) {
  const buf=readFileSync(path);
  const end=buf.length-22;
  assert.equal(buf.readUInt32LE(end),0x06054b50);
  const count=buf.readUInt16LE(end+10);
  let cursor=buf.readUInt32LE(end+16);
  for(let i=0;i<count;i++) {
    assert.equal(buf.readUInt32LE(cursor),0x02014b50);
    const local=buf.readUInt32LE(cursor+42);
    assert.equal(buf.readUInt32LE(local),0x04034b50);
    buf.fill(0,cursor+12,cursor+16);
    buf.fill(0,local+10,local+14);
    cursor+=46+buf.readUInt16LE(cursor+28)+buf.readUInt16LE(cursor+30)+buf.readUInt16LE(cursor+32);
  }
  assert.equal(cursor,end);
  return digest(buf);
}

function checkRebuild(manifest,base) {
  const result=proof.rebuild.results[manifest.target];
  assert.equal(result.total,manifest.files.length);
  assert.equal(result.symlinks,manifest.files.filter(f=>f.link).length);
  assert.equal(result.fileTable,digest(JSON.stringify(manifest.files)));
  assert.deepEqual(result.web,manifest.web);
  assert.equal(result.asar,asar);
  assert(result.exeMatches && !result.changes.length && !result.extra.length);
  if(base) {
    const path=join(base,'DaguanyuanDemo-'+manifest.target+'.zip');
    assert.equal(withoutDosTimestamps(path),result.withoutDosTimestamps);
  }
}
for(const name of ['package-lock.json','scripts/desktop/package-lock.json']){
  assert.equal(await fileDigest(join(root,name)),proof.rebuild.lockfiles[name],name);
}
assert.equal(proof.rebuild.revision,proof.windowsKit.commit);
checkRebuild(mac);

const story = join(root,'data/canon/demo-journey.json');
const book=demoBook();
const {beats,comparisons}=readJSON(story);
const decisions=beats.filter(b=>b.choice);
assert.equal(browser.webSha256,proof.web.sha256);
assert.equal(browser.journey,await fileDigest(story));
const paragraphs=book.chapters.flatMap(c=>c.paragraphs);
assert.equal(paragraphs.length,77);
const quotes=beats.filter(b=>b.source[2]);
assert.equal(quotes.length,59);
for(const {source:[chapter,paragraph,excerpt]} of quotes){
  const line=book.chapters.find(c=>c.number===chapter).paragraphs[paragraph-1];
  assert.equal(line.split(excerpt).length,2);
}
const unique=new Set(),views=new Set();
let frames=0,visits=0;
for(const pass of browser.coverage){
  const picks=Object.fromEntries(decisions.map((b,i)=>[b.id,pass.answers[i]]));
  for(const b of decisions)assert(b.choice.some(c=>c.key===picks[b.id]));
  const route=beats.filter(b=>Object.entries(b.when??{}).every(([id,values])=>values.includes(picks[id])));
  assert.deepEqual(route.map(b=>b.id),pass.nodes);
  for(const node of pass.nodes)unique.add(node);
  visits+=pass.nodes.length;
  const want=comparisons.flatMap(({key,decision})=>{
    const from=picks[decision];
    return decisions.find(b=>b.id===decision).choice.filter(c=>c.key!==from)
      .flatMap(c=>[0,1].map(day=>[key,from,c.key,day].join('/')));
  });
  assert.deepEqual([...pass.views].sort(),want.sort());
  for (const view of pass.views)views.add(view);
  assert.equal(pass.screenshots,pass.views.length*3);
  assert(pass.lowestHalfContrast>=9);
  frames+=pass.screenshots;
}
assert.equal(visits,181);
assert.equal(unique.size,beats.length);
assert.equal(views.size,36);
assert.equal(frames,108);
const canon=Object.fromEntries(decisions.map(b=>[b.id,b.choice.find(c=>c.canon).key]));
const path=beats.filter(b=>Object.entries(b.when??{}).every(([id,values])=>values.includes(canon[id])));
const {audio,mouse}=browser;
assert.equal(audio.files.length,14);
assert.equal(new Set(audio.files.map(t=>t.track)).size,14);
assert(audio.files.every(t=>t.duration===t.declared-t.crossfade&&t.peakDb<0&&t.edge<t.maxStep));
assert(audio.mix.muted.every(t=>t.peak===0));
assert(audio.mix.play.every((t,i)=>t.rms>0&&audio.mix.paused[i].level<t.level&&audio.mix.resume[i].rms>0));
assert.deepEqual(mouse.timeline.map(t=>t.id),path.map(b=>b.id));
assert.equal(mouse.title,proof.install.story.ending);
// Each inspection also takes a click to dismiss it. The self-test can
// deliberately try an incorrect deduction. Its save log isn't a click count.
assert.equal(mouse.clicks,path.length+2*mouse.inspections+path.filter(b=>b.deduce).length);
assert.equal(mouse.inspections,proof.install.story.inspections);
assert.equal(mouse.drags,path.filter(b=>b.act).length);
assert(mouse.timeline.every(t=>t.visible&&t.canvas&&t.ended&&t.frames>1));
for(const [key,total] of Object.entries({visits:'samples',frames:'frames',over33Ms:'over33Ms',over50Ms:'over50Ms',over100Ms:'over100Ms'})){
  assert.equal(proof.intervalsByCycleRange.reduce((n,row)=>n+row[key],0),proof.hour.repeat.measurements[total]);
}
assert.equal(proof.intervalsByCycleRange.at(-1).endMs,proof.hour.repeat.elapsedMs);
for(const [name,hash] of Object.entries(proof.attachments)){
  assert.equal(await fileDigest(file(name)),hash,name);
}
console.log('报告复核通过。'+unique.size+' 个节点，'+views.size+' 组两路推演，'+proof.hour.repeat.cycles+' 轮长测，'+proof.control.repeat.cycles+' 轮短测，'+proof.solo.repeat.cycles+' 轮复测。');
if(process.argv.includes('--packages')){
  const base=join(root,'.deploy/steam');
  const win=readJSON(join(base,'win32-x64.manifest.json'));
  assert.deepEqual(win.web,proof.web);
  assert.equal(win.files.find(f=>f.path==='resources/app.asar').sha256,asar);
  for(const [name,entry] of Object.entries(proof.artifacts)){
    const path=join(base,name);
    assert.equal(statSync(path).size,entry.size,name);
    assert.equal(await fileDigest(path),entry.sha256,name);
  }
  checkRebuild(mac,base);
  checkRebuild(win,base);
  console.log('交付目录中的四个压缩包与记录相符。两份游戏包与重建记录相符。');
}else console.log('未查本地压缩包。可加 --packages 核对原始交付文件。');
