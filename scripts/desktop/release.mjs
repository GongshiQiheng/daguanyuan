import assert from 'node:assert/strict';
import {readdirSync, readlinkSync, realpathSync, statSync} from 'node:fs';
import {isAbsolute, join, relative} from 'node:path';
import {headerDigest, verifyAsar} from './asar.mjs';
import {isNotice} from './content.mjs';
import {digest, fileDigest, mark, product, readJSON, runtimes, runtimeURL} from './paths.mjs';
import {verifyMac, verifyWindows} from './platforms.mjs';
import {verifyRuntime} from './runtime.mjs';

async function indexContent({platform,content}) {
  const entries = [];
  async function walk(prefix) {
    for (const entry of readdirSync(join(content,prefix),{withFileTypes:true})) {
      const path = prefix + entry.name;
      const file = join(content,path);
      if (entry.isDirectory()) await walk(path + '/');
      else if (entry.isFile()) {
        entries.push({path, size:statSync(file).size, sha256:await fileDigest(file)});
      } else {
        assert(platform === 'darwin' && entry.isSymbolicLink(),'意外链接 ' + path);
        const link = readlinkSync(file);
        const resolved = relative(realpathSync(content),realpathSync(file));
        assert(!isAbsolute(link) && !isAbsolute(resolved) && !resolved.startsWith('..'),'链接超出目录 ' + path);
        entries.push({path,link});
      }
    }
  }
  await walk('');
  return entries.sort((a,b) => a.path < b.path ? -1 : 1);
}

export async function manifest(paths, files, fixture) {
  const {tag,platform,asar,zip} = paths;
  return {
    product, target:tag, fixture,
    electron:{version:runtimes.version, url:runtimeURL(platform), sha256:runtimes.targets[platform].sha256},
    icon:{source:'src/assets/garden-mark.svg',sha256:await fileDigest(mark)},
    web:{files:files.length, size:files.reduce((total,file) => total + file.size,0), sha256:digest(JSON.stringify(files))},
    asarHeader:headerDigest(asar),
    archive:{size:statSync(zip).size, sha256:await fileDigest(zip)},
    files:await indexContent(paths),
  };
}

export async function inspect(paths, files) {
  const {asar,platform,content,resources} = paths;
  await verifyRuntime(paths);
  for (const {path,sha256} of files.filter(({path}) => isNotice(path))) {
    assert.equal(await fileDigest(join(content,path)),sha256,path);
    if (platform === 'darwin') assert.equal(await fileDigest(join(resources,path)),sha256,path);
  }
  verifyAsar(asar,files);
  const hash = headerDigest(asar);
  if (platform === 'darwin') verifyMac(paths,hash);
  else verifyWindows(paths,hash);
}

export async function verify(paths, files, fixture) {
  const expected = readJSON(paths.manifest);
  const actual = await manifest(paths,files,fixture);
  assert.deepEqual(actual,expected,'包、来源、文件清单或版本不一致 ' + paths.tag);
  await inspect(paths,files);
  return actual;
}

export function report(summary) {
  const size = bytes => (bytes / 1024 / 1024).toFixed(1) + ' MiB';
  console.log([summary.target, summary.fixture ? '自检小样' : summary.product.title,
    '资源 ' + summary.web.files + ' 个 ' + size(summary.web.size),
    '目录 ' + size(summary.files.reduce((sum,file) => sum + (file.size || 0),0)),
    '压缩包 ' + size(summary.archive.size), 'SHA-256 ' + summary.archive.sha256].join(' · '));
}
