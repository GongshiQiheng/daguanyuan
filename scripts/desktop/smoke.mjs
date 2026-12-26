import assert from 'node:assert/strict';
import {checkEndurance} from './measurements.mjs';
import {execFile,execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,relative} from 'node:path';
import {promisify} from 'node:util';
import {fileDigest, layout, options, product, readJSON, work} from './paths.mjs';

const {fixture,input,output,platforms} = options(process.platform);
const fromZip = process.env.DAGUAN_FROM_ZIP === '1';
if (fromZip && process.platform !== 'darwin') throw Error('解压自检使用 macOS 的 ditto。Windows 另有 DaguanyuanCheck.cmd');
const endurance = process.env.DAGUAN_ENDURANCE === '1';
const minutes=Number(process.env.DAGUAN_SOAK_MINUTES||0);
if(!Number.isInteger(minutes)||minutes<0||minutes>60||minutes&&!endurance)throw Error('连续复测需同时启用长测，时间取 1 至 60 整分钟');
const deep = endurance || process.env.DAGUAN_DEEP_TEST === '1';
if (deep && fixture) throw Error('完整路线自检需要实际游戏包');
const build = layout(output,platforms[0]);
let paths = build;
if (platforms.length !== 1 || paths.tag !== process.platform + '-' + process.arch) {
  throw Error('请在对应架构的本机运行自检');
}
const token = randomBytes(16).toString('hex');
const profile = join(tmpdir(),'DaguanyuanSmoke-' + token);
const prefix = minutes?'soak-':fixture ? 'fixture-' : endurance ? 'endurance-' : deep ? 'deep-' : '';
const evidence = join(work,(fromZip?'install-':'')+prefix + 'smoke-' + paths.tag);

// Test the distributable independently of the build tree. Run both times
// from the extracted copy, moving it once between launches.
async function unpack(dir, installed) {
  const {verifyArchive} = await import('./archive.mjs');
  assert.equal(await fileDigest(build.zip),installed.archive.sha256,'压缩包校验值不符');
  await verifyArchive(build,installed.files);
  execFileSync('ditto',['-x','-k',build.zip,dir],{stdio:'inherit'});
  const copy = layout(dir,build.platform);
  renameSync(join(dir,build.releaseName),copy.content);
  return checkCopy(copy);
}

async function checkCopy(copy) {
  const {inventory} = await import('./content.mjs');
  const {verify} = await import('./release.mjs');
  const extracted = {...copy,manifest:build.manifest,zip:build.zip};
  await verify(extracted,inventory(input,fixture),fixture);
  return extracted;
}

async function launch(resume) {
  const result = join(profile,'result.json');
  rmSync(result,{force:true});
  const args = ['--daguan-self-test',...(resume ? ['--resume'] : [])];
  try {
    await promisify(execFile)(paths.exe,args,{
      env:{...process.env,DAGUAN_TEST_TOKEN:token, DAGUAN_CHECK_INTERRUPTION:'0', DAGUAN_LAUNCH_EPOCH:String(Date.now())},
      timeout:endurance ? 720000+minutes*60000 : deep ? 360000 : 120000, killSignal:'SIGKILL', maxBuffer:1024 * 1024 * 4,
    });
  } catch (error) {
    const detail = (() => { try { return readJSON(result); } catch { return undefined; } })();
    throw Error('原生自检失败 ' + (detail ? JSON.stringify(detail) : error.message.slice(-1800)));
  }
  const report = readJSON(result);
  assert.equal(report.resume,resume);
  assert.equal(report.platform,process.platform);
  assert.equal(report.version,product.version);
  assert.deepEqual(report.issues,[]);
  if (!resume) assert.match(report.language,/^zh-(?:CN|Hans)$/i);
  return report;
}

mkdirSync(work,{recursive:true});
mkdirSync(profile,{mode:0o700});
let install;
try {
  const installed = readJSON(paths.manifest);
  assert.equal(installed.target,paths.tag);
  assert.equal(installed.fixture,fixture);
  assert.deepEqual(installed.product,product);
  if (fromZip) {
    install=mkdtempSync(join(tmpdir(),'大观园 安装-'));
    paths=await unpack(install,installed);
  }
  const asarSha256 = await fileDigest(paths.asar);
  for (const [file,hash] of [[paths.asar,asarSha256],[paths.exe,await fileDigest(paths.exe)]]) {
    const name = relative(paths.content,file).replaceAll('\\','/');
    assert.equal(installed.files.find(item => item.path === name)?.sha256,hash,'程序文件与清单不一致 ' + name);
  }
  const started = performance.now();
  const first = await launch(false);
  if (fromZip) {
    const changed=layout(join(install,'新位置 本机复查'),build.platform);
    mkdirSync(join(install,'新位置 本机复查'));
    renameSync(paths.content,changed.content);
    paths=await checkCopy(changed);
  }
  const second = await launch(true);
  const result = {fixture, deep, endurance, target:paths.tag, asarSha256, first, second,
    ...(fromZip?{archiveSha256:installed.archive.sha256,relocated:true}:{}),
    elapsedMs:Math.round(performance.now()-started)};
  if (deep) {
    assert(first.ending && first.beats > 0 && first.actions >= first.beats && first.manualBeat);
    assert(first.folio.replay&&first.folio.unchanged);
    assert(first.keepsake.title===first.ending&&first.keepsake.picture.bytes>=16384);
    assert(first.keepsake.choices===3&&first.keepsake.concealed&&first.keepsake.unchanged);
    copyFileSync(join(profile,'keepsake.png'),evidence+'-keepsake.png');
    assert(first.route.every(part => part.timing?.fps > 0 && part.frame?.luma95 > part.frame?.luma05));
    for (const key of ['ending','actions','manualBeat']) assert.equal(first[key],second[key],key);
    for (let i=1; i<first.route.length; i++) {
      copyFileSync(join(profile,'stage-' + i + '.png'),evidence + '-stage-' + i + '.png');
    }
    copyFileSync(join(profile,'read.png'),evidence + '-read.png');
  }
  if (endurance) {
    checkEndurance(first,second,minutes);
    for (let i=0; i<3; i++) {
      copyFileSync(join(profile,'compare-'+(i*4+2)+'.png'),evidence+'-compare-'+i+'.png');
      copyFileSync(join(profile,'garden-' + i + '.png'),evidence + '-garden-' + i + '.png');
    }
  }
  copyFileSync(join(profile,'story.png'),evidence + '.png');
  writeFileSync(evidence + '.json',JSON.stringify(result,null,2) + '\n');
  if (endurance) rmSync(evidence + '-failed.json',{force:true});
  console.log(JSON.stringify(result,null,2));
} catch (error) {
  if (endurance) {
    const partial = file => { try { return readJSON(join(profile,file)); } catch { return null; } };
    writeFileSync(evidence + '-failed.json',JSON.stringify({
      target:paths.tag, error:error.message, progress:partial('progress.json'), last:partial('result.json'),
    },null,2) + '\n');
  }
  throw error;
} finally {
  if (install) rmSync(install,{force:true,recursive:true,maxRetries:5,retryDelay:200});
  rmSync(profile,{force:true,recursive:true,maxRetries:5,retryDelay:200});
}
