// Local test handoff only. Never stage testing scripts in a Steam depot.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,lstatSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {basename,join} from 'node:path';
import {archiveEnv,verifyArchive} from './archive.mjs';
import {fileDigest,layout,product,readJSON,root,work} from './paths.mjs';
import {windowsCheck} from './windows-check.mjs';
import {windowsReportPage} from './windows-report.mjs';

const output=join(root,'.deploy/steam');
const game=layout(output,'win32');
const manifest=readJSON(game.manifest);
assert.equal(await fileDigest(game.zip),manifest.archive.sha256);
await verifyArchive(game,manifest.files);
mkdirSync(work,{recursive:true});
const tmp=mkdtempSync(join(work,'windows-qa-'));
const releaseName=product.name+'-qa-'+game.tag;
const base=join(tmp,releaseName);
const zip=base+'.zip';
try{
  mkdirSync(base);
  const assets=[];
  async function add(name){
    const file=join(base,name);
    assets.push({path:name,size:lstatSync(file).size,sha256:await fileDigest(file)});
  }
  for(const [file,hour] of [['DaguanyuanCheck.cmd',false],['DaguanyuanCheckHour.cmd',true]]){
    writeFileSync(join(base,file),windowsCheck(manifest,hour));
    await add(file);
    assert.equal(assets.at(-1).sha256,await fileDigest(join(output,file)));
  }
  const gameName=basename(game.zip);
  copyFileSync(game.zip,join(base,gameName));
  await add(gameName);
  assert.equal(assets.at(-1).sha256,manifest.archive.sha256);
  copyFileSync(join(root,'desktop/WINDOWS-QA.txt'),join(base,'WINDOWS-QA.txt'));
  await add('WINDOWS-QA.txt');
  const content=readFileSync(join(game.content,'content.json'));
  writeFileSync(join(base,'DaguanyuanReport.html'),windowsReportPage(manifest,content));
  await add('DaguanyuanReport.html');
  writeFileSync(join(base,'SHA256SUMS.txt'),assets.map(f=>f.sha256+'  '+f.path+'\r\n').join(''));
  await add('SHA256SUMS.txt');
  execFileSync('zip',['-X','-q','-0',zip,...assets.map(f=>releaseName+'/'+f.path)],{cwd:tmp,env:archiveEnv});
  await verifyArchive({releaseName,zip},assets);
  const archive={size:lstatSync(zip).size,sha256:await fileDigest(zip)};
  copyFileSync(join(base,'DaguanyuanReport.html'),join(output,'DaguanyuanReport.html'));
  renameSync(zip,join(output,basename(zip)));
  writeFileSync(join(output,releaseName+'.manifest.json'),JSON.stringify({product,archive,assets},null,2)+'\n');
  console.log(basename(zip),archive);
}finally{
  rmSync(tmp,{recursive:true,force:true});
}
