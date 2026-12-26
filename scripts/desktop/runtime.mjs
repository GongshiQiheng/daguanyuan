import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {flipFuses, FuseVersion, FuseState, FuseV1Options, getCurrentFuseWire} from '@electron/fuses';
import {archiveEnv} from './archive.mjs';
import {fileDigest, runtimes, runtimeName, runtimeURL, work} from './paths.mjs';

const required = {
  [FuseV1Options.RunAsNode]:false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]:false,
  [FuseV1Options.EnableNodeCliInspectArguments]:false,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]:true,
  [FuseV1Options.OnlyLoadAppFromAsar]:true,
  [FuseV1Options.GrantFileProtocolExtraPrivileges]:false,
};

export async function harden(exe) {
  await flipFuses(exe,{version:FuseVersion.V1, ...required});
}

export async function verifyRuntime(paths) {
  const {content,platform,exe} = paths;
  const wire = await getCurrentFuseWire(exe);
  assert.equal(wire.version,FuseVersion.V1);
  for (const [key,state] of Object.entries(required)) {
    assert.equal(wire[key], state ? FuseState.ENABLE : FuseState.DISABLE, FuseV1Options[key]);
  }
  assert.equal(readFileSync(join(content,'version'),'utf8').trim(),runtimes.version);
  assert.equal(await fileDigest(join(content,'LICENSE')),runtimes.licenseSha256);
  assert.equal(await fileDigest(join(content,'LICENSES.chromium.html')),runtimes.targets[platform].chromiumLicenseSha256);
  assert(!existsSync(join(paths.resources,'default_app.asar')));
  if (platform === 'win32') assert.deepEqual(readdirSync(join(content,'locales')).sort(),['en-US.pak','zh-CN.pak']);
}

async function checked(path, platform) {
  const stat = lstatSync(path);
  const expected = runtimes.targets[platform];
  assert(stat.isFile() && stat.size === expected.size, 'Electron 安装包长度异常 ' + path);
  assert.equal(await fileDigest(path),expected.sha256,'Electron 安装包 SHA-256 不一致 ' + path);
}

export async function unpackRuntime({platform,content}) {
  const cache = join(work,'runtime');
  mkdirSync(cache,{recursive:true});
  const archive = join(cache,runtimeName(platform));
  if (!existsSync(archive)) {
    const temporary = archive + '.' + process.pid + '.partial';
    try {
      execFileSync('curl',[
        '-q','--proto','=https','--proto-redir','=https','--fail','--show-error','--location','--retry','3',
        '--output',temporary,runtimeURL(platform),
      ],{stdio:'inherit'});
      await checked(temporary,platform);
      renameSync(temporary,archive);
    } finally {
      rmSync(temporary,{force:true});
    }
  } else {
    await checked(archive,platform);
  }
  mkdirSync(content);
  execFileSync('unzip',['-q',archive,'-d',content],{stdio:'inherit',env:archiveEnv});
  // Game text is Simplified Chinese. Retain Electron's system fallback and relevant language variants.
  if (platform === 'win32') {
    const path = join(content,'locales');
    for (const name of readdirSync(path)) {
      if (!['en-US.pak','zh-CN.pak'].includes(name)) rmSync(join(path,name));
    }
  } else {
    const app = join(content,'Electron.app/Contents');
    for (const sub of ['Resources','Frameworks/Electron Framework.framework/Versions/A/Resources']) {
      const path = join(app,sub);
      for (const name of readdirSync(path)) {
        if (name.endsWith('.lproj') && !/^(?:en|zh_CN)(?:_(?:FEMININE|MASCULINE|NEUTER))?\.lproj$/.test(name)) {
          rmSync(join(path,name),{recursive:true});
        }
      }
    }
  }
}
