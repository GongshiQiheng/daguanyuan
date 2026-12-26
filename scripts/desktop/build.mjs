import {execFileSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import {archiveEnv,verifyArchive} from './archive.mjs';
import {pack} from './asar.mjs';
import {inventory, isNotice} from './content.mjs';
import {createFixture} from './fixture.mjs';
import {layout, options, readJSON} from './paths.mjs';
import {prepareMac, prepareWindows, signMac} from './platforms.mjs';
import {inspect, manifest, report} from './release.mjs';
import {unpackRuntime} from './runtime.mjs';

const {fixture,input,output,platforms} = options();
if (platforms.includes('darwin') && process.platform !== 'darwin') throw Error('Apple Silicon 包须在 macOS 上构建');
if (fixture) createFixture(input);
const files = inventory(input,fixture);
mkdirSync(output,{recursive:true});
const stage = mkdtempSync(join(output,'.stage-'));

function archive(paths) {
  const dir = join(stage,paths.releaseName);
  renameSync(paths.content,dir);
  execFileSync('zip',['-X','-y','-q','-r',paths.zip,paths.releaseName],{cwd:stage,env:archiveEnv});
  renameSync(dir,paths.content);
}

async function build(platform, asar, hash) {
  const paths = layout(stage,platform);
  const {content,resources} = paths;
  await unpackRuntime(paths);
  if (platform === 'darwin') await prepareMac(paths,stage,hash);
  else await prepareWindows(paths,hash);
  rmSync(join(resources,'default_app.asar'));
  copyFileSync(asar,paths.asar);
  const notices = files.filter(file => isNotice(file.path));
  for (const {path} of notices) copyFileSync(join(input,path),join(content,path));
  if (platform === 'darwin') {
    for (const name of ['LICENSE','LICENSES.chromium.html',...notices.map(file => file.path)]) {
      copyFileSync(join(content,name),join(resources,name));
    }
    signMac(paths);
  }
  await inspect(paths,files);
  archive(paths);
  const summary = await manifest(paths,files,fixture);
  await verifyArchive(paths,summary.files);
  writeFileSync(paths.manifest,JSON.stringify(summary,null,2) + '\n');
  report(summary);
}

// Only swap known release products after every requested target has passed its checks.
function publishLocal() {
  const moves = [];
  for (const platform of platforms) {
    const previous = layout(output,platform);
    if (existsSync(previous.content) && (!existsSync(previous.manifest) ||
        readJSON(previous.manifest).target !== previous.tag)) {
      throw Error('已有同名目录且缺少生成清单 ' + previous.content);
    }
    for (const path of [previous.content,previous.manifest,previous.zip]) {
      if (existsSync(path)) moves.push([path,join(stage,'old-' + basename(path))]);
      moves.push([join(stage,basename(path)),path]);
    }
  }
  const applied = [];
  try {
    for (const [from,to] of moves) {
      renameSync(from,to);
      applied.unshift([to,from]);
    }
  } catch (error) {
    for (const [from,to] of applied) renameSync(from,to);
    throw error;
  }
}

try {
  const asar = join(stage,'app.asar');
  const hash = await pack(asar,input,files);
  for (const platform of platforms) await build(platform,asar,hash);
  publishLocal();
} finally {
  rmSync(stage,{recursive:true,force:true});
}
