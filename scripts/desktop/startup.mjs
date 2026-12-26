import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {layout,options,product,readJSON,root,work} from './paths.mjs';

const fields=['launchToTitleMs','titleMs','stageMs','stagePaintMs'];

// Five separate game launches, each in a newly created test profile. This
// deliberately leaves the operating system's filesystem cache alone.
export function startupSummary(runs,manifest) {
  assert.equal(runs.length,5);
  assert(!manifest.fixture);
  assert.deepEqual(manifest.product,product);
  const asarSha256=manifest.files.find(f=>f.path.endsWith('/app.asar'))?.sha256;
  assert.match(asarSha256,/^[a-f0-9]{64}$/);
  const samples=runs.map(({first,second,fixture,target,asarSha256:hash})=>{
    assert(!fixture && target===manifest.target && hash===asarSha256,'启动采样与构建不一致');
    for(const part of [first,second]){
      assert.equal(part.platform,target.split('-')[0]);
      assert.equal(part.version,product.version);
      assert.deepEqual(part.issues,[]);
    }
    assert(first.resume===false && second.resume===true && second.saveSlots>0);
    assert(first.canvases>0 && first.openingFrame.luma95-first.openingFrame.luma05>=6,'缺少有效首场画面');
    assert(fields.every(key=>Number.isSafeInteger(first[key]) && first[key]>0));
    assert(first.launchToTitleMs>=first.titleMs && first.stagePaintMs>=first.stageMs);
    return Object.fromEntries(fields.map(key=>[key,first[key]]));
  });
  const distribution=key=>{
    const t=samples.map(s=>s[key]).sort((a,b)=>a-b);
    return {min:t[0],median:t[2],max:t[4]};
  };
  return {
    version:product.version,target:manifest.target,asarSha256,profiles:samples.length,
    mode:'new-profile-hidden-window',osCache:'unchanged',samples,
    range:Object.fromEntries(fields.map(key=>[key,distribution(key)])),
  };
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {output,platforms,fixture}=options(process.platform);
  if(fixture || platforms.length!==1 || platforms[0]!==process.platform) throw Error('请在对应架构的本机运行正式试玩包');
  const paths=layout(output,process.platform);
  const manifest=readJSON(paths.manifest);
  const runs=[];
  for(let i=0;i<5;i++){
    execFileSync(process.execPath,[join(root,'scripts/desktop/smoke.mjs')],{
      cwd:root,stdio:['ignore','ignore','inherit'],
      env:{...process.env,DAGUAN_ENDURANCE:'0',DAGUAN_DEEP_TEST:'0',DAGUAN_SOAK_MINUTES:'0',DAGUAN_FROM_ZIP:'0'},
    });
    const run=readJSON(join(work,'smoke-'+paths.tag+'.json'));
    runs.push(run);
    console.log('独立进程 %d/5　启动至题页 %d ms　点击至首景两帧 %d ms',i+1,run.first.launchToTitleMs,run.first.stagePaintMs);
  }
  const report=startupSummary(runs,manifest);
  writeFileSync(join(work,'startup-'+paths.tag+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.range,null,2));
}
