// Use two authenticated local test builds only. Never targets a player
// profile, an existing process, or a ZIP supplied by a player.
import assert from 'node:assert/strict';
import {execFile,execFileSync,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {existsSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {promisify} from 'node:util';
import {verifyArchive} from './archive.mjs';
import {fileDigest,layout,product,readJSON,root,work} from './paths.mjs';

assert.equal(process.platform+'-'+process.arch,'darwin-arm64','此项需使用 Apple Silicon 开发机');
const older=layout(join(work,'previous'),'darwin');
const newer=layout(join(root,'.deploy/steam'),'darwin');
const authorized=process.argv[2];
assert.match(authorized,/^[0-9a-f]{64}$/,'请按上次发布记录传入本机旧包 SHA-256');
const token=randomBytes(16).toString('hex');
const profile=join(tmpdir(),'DaguanyuanSmoke-'+token);
const env={...process.env,DAGUAN_TEST_TOKEN:token,DAGUAN_ENDURANCE:'1',DAGUAN_CHECK_INTERRUPTION:'0'};

async function install(original,parent){
  const manifest=readJSON(original.manifest);
  const {files,archive}=manifest;
  assert.equal(manifest.target,original.tag);
  assert.equal(manifest.fixture,false);
  assert.equal(manifest.product.id,product.id);
  assert.equal(manifest.product.name,product.name);
  if(original===older)assert.equal(archive.sha256,authorized);
  else assert.deepEqual(manifest.product,product);
  assert.equal(await fileDigest(original.zip),archive.sha256);
  await verifyArchive(original,files);
  const dest=layout(parent,'darwin');
  mkdirSync(parent);
  execFileSync('ditto',['-x','-k',original.zip,parent]);
  renameSync(join(parent,dest.releaseName),dest.content);
  execFileSync('codesign',['--verify','--deep','--strict',dest.bundle]);
  const asarSha256=await fileDigest(dest.asar);
  assert.equal(asarSha256,files.find(f=>f.path.endsWith('/app.asar'))?.sha256);
  const exeSha256=await fileDigest(dest.exe);
  assert.equal(exeSha256,files.find(f=>f.path.endsWith('/MacOS/'+product.name))?.sha256);
  return {exe:dest.exe,proof:{version:manifest.product.version,archiveSha256:archive.sha256,asarSha256}};
}

// Simulate abrupt termination of the specific child we launched after a
// complete tour. The normal shutdown marker must be absent in the next app.
async function interruptOwnTest(exe){
  const progress=join(profile,'progress.json');
  const child=spawn(exe,['--daguan-self-test'],{
    env:{...env,DAGUAN_SOAK_MINUTES:'2'},stdio:['ignore','ignore','inherit'],
  });
  const exit=once(child,'exit');
  const deadline=performance.now()+720000;
  try {
    let last='';
    while(child.exitCode===null && child.signalCode===null && performance.now()<deadline){
      await delay(300);
      if(!existsSync(progress))continue;
      let state;
      try{state=readJSON(progress);}catch{continue;} // The app may still be writing.
      if(last!==state.next){
        last=state.next;
        if(last==='garden 0'||last==='loop 1')console.log('旧包进度',last);
      }
      if(state.next!=='loop 1')continue;
      assert.deepEqual(state.issues,[]);
      const {result}=state;
      assert.equal(result.album.length,9);
      assert(result.manualBeat&&result.ending&&result.actions);
      assert(child.kill('SIGKILL'));
      const [code,signal]=await exit;
      assert.equal(code,null);
      assert.equal(signal,'SIGKILL');
      return result;
    }
    throw Error('旧包未完成通关与第一圈复游，请查看测试环境');
  } finally {
    if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');
    await exit;
  }
}

const temp=mkdtempSync(join(tmpdir(),'大观园 跨包复核-'));
mkdirSync(profile,{mode:0o700});
try{
  const from=await install(older,join(temp,'先前版本'));
  const to=await install(newer,join(temp,'新版本'));
  assert.notEqual(from.proof.asarSha256,to.proof.asarSha256,'请提供两个不同的试玩包');
  const first=await interruptOwnTest(from.exe);
  const file=join(profile,'result.json');
  assert(!existsSync(file));
  await promisify(execFile)(to.exe,['--daguan-self-test','--resume'],{
    env:{...env,DAGUAN_SOAK_MINUTES:'0',DAGUAN_CHECK_INTERRUPTION:'1'},
    timeout:360000,killSignal:'SIGKILL',maxBuffer:4*1024*1024,
  });
  const recovered=readJSON(file);
  assert.equal(recovered.version,to.proof.version);
  assert.equal(first.version,from.proof.version);
  assert(recovered.interrupted&&recovered.resume);
  for(const key of ['ending','actions','manualBeat','album'])assert.deepEqual(recovered[key],first[key],key);
  assert.equal(recovered.contextLosses,0);
  assert.deepEqual(recovered.issues,[]);
  assert.deepEqual(recovered.garden.map(v=>v.set),['gate','pavilion','peach']);
  for(const [i,visit] of recovered.garden.entries()){
    assert.deepEqual(visit.recalled.map(v=>v.key),first.album.filter((_,j)=>j%3===i).map(v=>v.key));
  }
  const evidence={target:newer.tag,from:from.proof,to:to.proof,interrupted:'after-first-complete-loop',
    normalQuitMarker:false,saveSlots:recovered.saveSlots,actions:recovered.actions,
    ending:recovered.ending,manualBeat:recovered.manualBeat,recalled:recovered.album.length,
    scenes:recovered.garden.map(v=>v.set),contextLosses:recovered.contextLosses,issues:recovered.issues};
  const json=JSON.stringify(evidence,null,2)+'\n';
  writeFileSync(join(work,'recovery-'+newer.tag+'.json'),json);
  console.log(json);
}finally{
  for(const dir of [profile,temp])rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
