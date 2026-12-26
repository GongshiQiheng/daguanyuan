import assert from 'node:assert/strict';
import {fileDigest,layout,product,readJSON,root} from './paths.mjs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function checkEndurance(first,second,minutes=0) {
  const places = ['gate','pavilion','peach'];
  assert.deepEqual(first.route.map(s=>s.set),places);
  assert.equal(first.contextLosses,0);
  assert.equal(second.contextLosses,0);
  assert.equal(first.comparisons.length,12);
  assert.equal(new Set(first.comparisons.map(c=>c.view)).size,12);
  for(const c of first.comparisons)assert(c.frame.halves.length===2&&c.frame.halves.every(h=>h.luma95-h.luma05>=9));
  assert.deepEqual(first.garden.map(item => item.set),[...places,...places,...places,'gate']);
  assert.deepEqual(first.garden.map(item => item.from),['ending',...places,...places,...places]);
  assert.deepEqual(second.garden.map(item => item.set),places);
  if(minutes){
    const {elapsedMs,cycles}=first.stress;
    assert.equal(minutes,first.stress.minutes);
    assert(elapsedMs>=minutes*60000&&cycles.length>0);
    assert.equal(cycles.at(-1).endMs,elapsedMs);
    let prior=0;
    for(const pass of cycles){
      assert(pass.endMs>prior);
      prior=pass.endMs;
      assert.equal(pass.views.length,3);
      for(const v of pass.views){
        assert(first.comparisons.some(c=>c.view===v.view),'未登记的对照片段');
        assert(v.halves.length===2&&v.halves.every(h=>h.luma95-h.luma05>=9));
      }
      assert.deepEqual(pass.tours.map(t=>t.set),places);
      for(const {timing:t} of pass.tours)assert(t.frames===720&&t.source==='webgl-active-raf');
    }
  }
  assert.equal(first.album.length,9);
  assert.equal(new Set(first.album.map(item => item.key)).size,9);
  assert.deepEqual(first.garden.slice(0,9).map(item => item.view),first.album);
  assert.deepEqual(first.album,second.album);
  for (const [index,visit] of second.garden.entries()) {
    assert.deepEqual(visit.recalled.map(item => item.key),
      first.album.filter((_,i) => i%3 === index).map(item => item.key));
  }
  for (const visit of first.garden.concat(second.garden)) assert(visit.readyMs >= 0);
  for (const item of first.route.concat(first.garden.slice(0,9),first.stress?.cycles.flatMap(c=>c.tours)??[])) {
    const t = item.timing;
    assert(t.frames >= 240 && t.drawCalls > t.frames && t.source === 'webgl-active-raf');
    assert(t.fps > 0 && t.p50Ms <= t.p95Ms && t.p95Ms <= t.p99Ms && t.p99Ms <= t.maxMs);
    assert(t.over33Ms >= t.over50Ms && t.over50Ms >= t.over100Ms);
    assert(item.os.mainRssBytes > 0 && t.jsHeapBytes.length >= 2);
  }
}

// Reports contain percentiles, not raw samples. Avoid silently averaging
// percentiles or counting the time between loading and a scene as frames.
const total = values=>values.reduce((a,b)=>a+b,0);
const tenth = n=>Math.round(n*10)/10;
export function sampleSummary(slices){
  assert(slices.length,'缺少取样');
  const samples=slices.map(s=>s.timing);
  for(const s of samples){
    assert([s.frames,s.drawCalls,s.over33Ms,s.over50Ms,s.over100Ms].every(Number.isSafeInteger));
    assert([s.elapsedMs,s.p50Ms,s.p95Ms,s.p99Ms,s.maxMs,s.fps].every(Number.isFinite));
    assert(s.source==='webgl-active-raf'&&s.frames>=240&&s.elapsedMs>0&&s.drawCalls>s.frames);
    assert(s.p50Ms>0&&s.p50Ms<=s.p95Ms&&s.p95Ms<=s.p99Ms&&s.p99Ms<=s.maxMs);
    assert(s.frames>=s.over33Ms&&s.over33Ms>=s.over50Ms&&s.over50Ms>=s.over100Ms&&s.over100Ms>=0);
    assert(Math.abs(s.frames*1000/s.elapsedMs-s.fps)<.25,'帧率与绘制时长不符');
  }
  const sum=k=>total(samples.map(s=>s[k]));
  const max=k=>Math.max(...samples.map(s=>s[k]));
  const frames=sum('frames'), activeMs=sum('elapsedMs');
  const memory={};
  for (const type of ['main','renderer','gpuProcess']) {
    const values=slices.map(s=>s.os?.workingSetKiB?.[type]).filter(n=>Number.isFinite(n)&&n>0);
    if (!values.length) continue;
    const span=Math.min(9,Math.floor(values.length/2));
    const avg=window=>tenth(total(window)/window.length/1024);
    memory[type]={count:values.length,max:tenth(Math.max(...values)/1024),
      ...(span===9 ? {firstNineMean:avg(values.slice(0,span)),lastNineMean:avg(values.slice(-span))}:{})};
  }
  return {
    samples:samples.length,resolutions:[...new Set(samples.map(v=>v.pixels.join('x')))],
    frames,activeMs,fps:tenth(1000*frames/activeMs),worstSampleP50Ms:max('p50Ms'),worstSampleP95Ms:max('p95Ms'),
    worstSampleP99Ms:max('p99Ms'),worstIntervalMs:max('maxMs'),over33Ms:sum('over33Ms'),over50Ms:sum('over50Ms'),
    over100Ms:sum('over100Ms'),workingSetMiB:memory,
  };
}

function waitTimes(visits) {
  const t=visits.map(v=>v.readyMs).sort((a,b)=>a-b);
  assert(t.length&&t.every(ms=>Number.isFinite(ms)&&ms>=0));
  const at=p=>t[Math.ceil(p*t.length)-1];
  return {n:t.length,p50Ms:at(.5),p95Ms:at(.95),maxMs:at(1)};
}

export function summarize(run,manifest) {
  const {target,first,second}=run;
  assert(!manifest.fixture&&!run.fixture&&manifest.target===target);
  assert.deepEqual(manifest.product,product);
  assert.equal(manifest.files.find(f=>f.path.endsWith('/app.asar'))?.sha256,run.asarSha256);
  assert.match(run.asarSha256,/^[a-f0-9]{64}$/);
  if(run.archiveSha256!==undefined)assert.equal(run.archiveSha256,manifest.archive.sha256);
  if(run.success!==undefined)assert(run.success===true&&run.stage==='complete');
  for(const part of [first,second]){
    assert.equal(part.version,product.version);
    assert.equal(part.platform,target.split('-')[0]);
    assert.deepEqual(part.issues,[]);
  }
  assert(first.resume===false&&second.resume===true);
  for(const key of ['ending','actions','manualBeat'])assert(first[key]&&first[key]===second[key],key);
  assert(first.beats>0&&first.actions>=first.beats);
  const {stress}=first;
  if (first.keepsake) {
    const {title,choices,concealed,unchanged,picture}=first.keepsake;
    assert(title===first.ending&&choices===3&&concealed===true&&unchanged===true);
    assert(picture.bytes>=16384&&picture.width>=256&&picture.height>=144);
  }
  checkEndurance(first,second,stress?.minutes??0);
  const tours=stress?.cycles.flatMap(c=>c.tours);
  return {
    target,version:first.version,asarSha256:run.asarSha256,
    ...(run.archiveSha256?{archiveSha256:run.archiveSha256}:{}),
    relocated:!!run.relocated,elapsedMs:run.elapsedMs,titleMs:first.titleMs,firstSceneMs:first.stageMs,
    launchToTitleMs:first.launchToTitleMs,firstScenePaintMs:first.stagePaintMs,
    ...(first.folio?{folio:first.folio}:{}),
    ...(first.keepsake?{keepsake:first.keepsake}:{}),
    story:{beats:first.beats,actions:first.actions,inspections:total(first.route.map(s=>s.inspections)),
      ending:first.ending,measurements:sampleSummary(first.route),
      transitions:first.route.filter(s=>s.nextSet).map(s=>({from:s.set,to:s.nextSet,ms:s.nextSetMs}))},
    comparisons:first.comparisons.length,album:first.album.length,recalled:total(second.garden.map(s=>s.recalled.length)),
    resumeMs:second.resumeMs,manualBeat:second.manualBeat,manualMs:second.manualMs,
    contextLosses:first.contextLosses+second.contextLosses,issues:first.issues.length+second.issues.length,
    walks:{measurements:sampleSummary(first.garden.slice(0,9)),ready:waitTimes(first.garden)},
    ...(tours?{repeat:{cycles:stress.cycles.length,elapsedMs:stress.elapsedMs,
      comparisonScreens:total(stress.cycles.map(s=>s.views.length)),measurements:sampleSummary(tours),ready:waitTimes(tours)}}:{}),
  };
}

export async function readRun(path){
  const run=readJSON(path);
  assert(['win32-x64','darwin-arm64'].includes(run.target));
  const build=layout(join(root,'.deploy/steam'),run.target.split('-')[0]);
  const manifest=readJSON(build.manifest);
  return {reportSha256:await fileDigest(path),...summarize(run,manifest)};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  if(!process.argv[2])throw Error('请指定原生长测或连续复游报告');
  console.log(JSON.stringify(await readRun(process.argv[2]),null,2));
}
