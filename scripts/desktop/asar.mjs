import assert from 'node:assert/strict';
import {createReadStream, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {createPackageFromStreams, extractFile, getRawHeader, listPackage, statFile, uncache} from '@electron/asar';
import {asarNames, desktop, digest, product} from './paths.mjs';
import {reviewContent} from './content.mjs';

function shell(files) {
  const sources = new Map([
    ['package.json', Buffer.from(JSON.stringify({
      name:'daguanyuan-demo', productName:product.name, version:product.version, main:'main.cjs',
    }))],
    ['web-manifest.json', Buffer.from(JSON.stringify(files))],
  ]);
  for (const path of ['main.cjs','preload.cjs','protocol.cjs','self-test.cjs','product.json']) {
    sources.set(path,readFileSync(join(desktop,path)));
  }
  return sources;
}

export const headerDigest = asar => digest(getRawHeader(asar).headerString);

export async function pack(asar, input, files) {
  const entry = (path, size, streamGenerator) => ({
    type:'file', path, stat:{size,mode:0o644}, unpacked:false, streamGenerator,
  });
  const streams = [];
  for (const [path,bytes] of shell(files)) {
    streams.push(entry(path,bytes.length,() => Readable.from([bytes])));
  }
  for (const file of files) {
    streams.push(entry('web/' + file.path, file.size, () => createReadStream(join(input,file.path))));
  }
  await createPackageFromStreams(asar,streams);
  return headerDigest(asar);
}

export function verifyAsar(asar, files) {
  uncache(asar);
  const content = new Map(files.map(file => ['web/' + file.path, file.sha256]));
  for (const [path,bytes] of shell(files)) content.set(path,digest(bytes));
  for (const path of listPackage(asar)) {
    const {member,name} = asarNames(path);
    const stat = statFile(asar,member,false);
    if ('files' in stat) continue;
    assert(!('link' in stat) && !stat.unpacked && !stat.executable, 'ASAR 成员异常 ' + name);
    const expected = content.get(name);
    assert(expected, 'ASAR 包含额外文件 ' + name);
    assert.equal(stat.integrity?.algorithm,'SHA256');
    assert.equal(stat.integrity.hash,expected,'ASAR 清单不一致 ' + name);
    const bytes = extractFile(asar,member,false);
    assert.equal(digest(bytes),expected,'ASAR 字节不一致 ' + name);
    if (name.startsWith('web/')) reviewContent(name.slice(4),bytes);
    content.delete(name);
  }
  assert.equal(content.size,0,'ASAR 缺少 ' + [...content.keys()].slice(0,4).join(', '));
  uncache(asar);
}
