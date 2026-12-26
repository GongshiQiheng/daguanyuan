import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {digest,streamDigest} from './paths.mjs';

// User-wide Info-ZIP defaults can flatten directories or silently exclude
// files. A CRC test alone accepts a well-formed archive missing its runtime.
export const archiveEnv = {...process.env,ZIP:'',ZIPOPT:'',UNZIP:'',UNZIPOPT:'',ZIPINFO:'',ZIPINFOOPT:''};

export function checkArchiveMembers(releaseName,files,listing) {
  const prefix = releaseName + '/';
  const expected = new Set(files.map(file => prefix + file.path));
  for (const member of listing) {
    assert(member.startsWith(prefix) && !member.includes('\\') &&
      !member.split('/').some(part => part === '.' || part === '..'),'ZIP 目录异常 ' + member);
    if (member.endsWith('/')) continue;
    assert(expected.delete(member),'ZIP 文件重复或未登记 ' + member);
  }
  assert.equal(expected.size,0,'ZIP 缺少 ' + [...expected].slice(0,4).join(', '));
}

export async function verifyArchive({releaseName,zip},files) {
  const listing = execFileSync('unzip',['-Z','-1',zip],{encoding:'utf8',env:archiveEnv});
  checkArchiveMembers(releaseName,files,listing.trimEnd().split(/\r?\n/));
  for (const file of files) {
    const member = releaseName + '/' + file.path;
    assert(!['?','*','['].some(char => member.includes(char)),'ZIP 文件名含通配符 ' + member);
    const entry = spawn('unzip',['-p',zip,member],{env:archiveEnv,stdio:['ignore','pipe','inherit']});
    const [hash,[status]] = await Promise.all([streamDigest(entry.stdout),once(entry,'close')]);
    assert.equal(status,0,'ZIP 读取失败 ' + member);
    assert.equal(hash,file.sha256 ?? digest(file.link),'ZIP 内容不符 ' + member);
  }
}
