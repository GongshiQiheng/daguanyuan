// Collect the modules that made it into the rendered chunks, not every build tool in npm.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const text = path => readFileSync(join(root, path), 'utf8');
const hash = content => createHash('sha256').update(content).digest('hex');
// This npm distribution omits its license file. Pin the license to npm's recorded gitHead.
const missing = {
  '@react-three/fiber@9.3.0': {
    file:'desktop/notices/react-three-fiber-9.3.0.LICENSE',
    source:'https://raw.githubusercontent.com/pmndrs/react-three-fiber/e53d667aa0326024be2772558a7a593e2bb825d3/LICENSE',
    sha256:'9c35b5de7b7493a707fffe4eb23bd2f7f449153c1911f7c6eefb4e591fd5349a',
  },
};

function packagePath(id) {
  const path = id.replaceAll('\\', '/').replaceAll('\0', '');
  const start = path.indexOf('node_modules/');
  if (start < 0) return;
  const parts = path.slice(start).split('/');
  const end = parts.lastIndexOf('node_modules') + 1;
  const candidate = parts.slice(0, end + (parts[end]?.startsWith('@') ? 2 : 1)).join('/');
  if (!/^(?:node_modules\/(?:@[a-z\d_.-]+\/)?[a-z\d_-][a-z\d_.-]*\/?)+$/i.test(candidate)) {
    throw Error('无法识别运行库路径 ' + candidate);
  }
  return candidate;
}

function license(dir, lock) {
  const pkg = JSON.parse(text(join(dir, 'package.json')));
  const key = pkg.name + '@' + pkg.version;
  const sealed = lock[dir];
  if (!sealed?.integrity || sealed.version !== pkg.version) throw Error('请核对 package-lock.json 与 ' + key);
  const files = readdirSync(join(root,dir), {withFileTypes:true})
    .filter(entry => entry.isFile() && /^(?:licen[cs]e|notice|copyright|copying)(?:[._-]|$)/i.test(entry.name))
    .map(entry => entry.name).sort();
  const notes = files.map(file => text(join(dir, file)));
  let source = 'https://www.npmjs.com/package/' + pkg.name + '/v/' + pkg.version;
  if (!notes.length && missing[key]) {
    const extra = missing[key];
    const copy = text(extra.file);
    if (hash(copy) !== extra.sha256) throw Error('外部许可校验不符 ' + key);
    source += '\n' + extra.source;
    notes.push(copy);
  }
  if (!notes.length || notes.some(note => !note.trim() || note.includes('\uFFFD'))) {
    throw Error('未找到可读取的许可正文 ' + key);
  }
  // The Vite runtime helpers do not contain its CLI toolchain.
  if (pkg.name === 'vite') notes[0] = notes[0].split('# Licenses of bundled dependencies')[0];
  const notice = notes.join('\n').trim();
  return [key, source, sealed.integrity, 'Notice SHA-256 ' + hash(notice), '', notice].join('\n');
}

export function thirdPartyNotices(bundle) {
  const pkgs = new Set(['node_modules/vite']);
  for (const chunk of Object.values(bundle)) {
    if (chunk.type !== 'chunk') continue;
    for (const [id, module] of Object.entries(chunk.modules)) {
      if (!module.renderedLength) continue;
      const dir = packagePath(id);
      if (dir) pkgs.add(dir);
    }
  }
  const lock = JSON.parse(text('package-lock.json')).packages;
  const body = [...new Set([...pkgs].sort().map(dir => license(dir,lock)))];
  const draco = text('public/draco/AUTHORS').trim() + '\n\n' + text('public/draco/LICENSE').trim();
  body.push('Google Draco · glTF decoder\nhttps://github.com/google/draco\nNotice SHA-256 ' + hash(draco) + '\n\n' + draco);
  return '大观园 · 入梦 试玩版\n第三方程序许可 · Third-party software notices\n\n' +
    body.join('\n\n' + '-'.repeat(72) + '\n\n') + '\n';
}

export function licensePlugin() {
  return {
    name:'daguanyuan-desktop-licenses', apply:'build', enforce:'post',
    generateBundle(_options, bundle) {
      this.emitFile({type:'asset',fileName:'THIRD-PARTY.txt',source:thirdPartyNotices(bundle)});
    },
  };
}
