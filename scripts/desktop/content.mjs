import {lstatSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import protocol from '../../desktop/protocol.cjs';
import {demoBook} from '../demo/book.mjs';
import {digest, readJSON, root} from './paths.mjs';

// A deliberately small release surface. The demo build is also responsible for asset review.
function reviewPath(path) {
  for (const part of path.split('/')) {
    if (!part || part.startsWith('.') || /[\\?:*"<>\0|#%]|[ .]$/.test(part) ||
        /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:[.]|$)/i.test(part) ||
        /^(?:private|private-corpus|node_modules|server|scripts|guiyou|api|credentials|secrets|sunwen-scans|comics)$/i.test(part)) {
      throw Error('拒绝打包此路径 ' + path);
    }
  }
}

export function reviewContent(path, bytes) {
  reviewPath(path);
  const mime = protocol.contentType(path);
  if (!mime || !bytes.length || (/\.html$/i.test(path) && path !== 'index.html') ||
      /(?:^|\/)(?:package(?:-lock)?\.json|steam_appid\.txt|server\.m?js|service-worker\.js|sw\.js)$/i.test(path)) {
    throw Error('拒绝打包此文件 ' + path);
  }
  if (!/^(?:text\/|application\/json|image\/svg)/.test(mime)) return;
  const source = bytes.toString('utf8');
  if (source.includes('\0') || source.includes('\uFFFD') ||
      /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:LLM_ACCESS_TOKEN|OPENAI_API_KEY|DOUBAO_API_KEY|AWS_SECRET_ACCESS_KEY|VOLCENGINE_ACCESS_KEY|DATABASE_URL)\b|(?:^|[^\w])sk-(?:proj-)?[A-Za-z0-9_-]{35,}/.test(source) ||
      /(?:\/Users\/[^/]+\/|\/home\/[^/]+\/|[a-z]:[\\]+Users[\\]+)[^\n]{1,80}(?:\.env|\.ssh|\.local|code\/daguanyuan)/i.test(source)) {
    throw Error('检测到敏感信息或错误编码 ' + path);
  }
  if (/\.(?:js|mjs|css|html)$/i.test(path) &&
      /(?:\bfetch\s*\(\s*|(?:href|src)\s*=\s*|\burl\(\s*)["']?(?:https?:\/\/|\/\/[a-z0-9]|\/api\/)|\b(?:https?|wss?):\/\/(?:localhost|127\.0\.0\.1|daguanyuan\.inspiralai\.com)(?:[/:]|$)/i.test(source)) {
    throw Error('发现外部资源或服务器依赖 ' + path);
  }
}

// The Vite output and the reviewed copy list are the only two sources for distribution.
export function checkManifest(files, manifest) {
  const found = new Map(files.map(file => [file.path,file]));
  const declared = new Set();
  if (manifest.version !== 1 || !Array.isArray(manifest.content)) throw Error('缺少受支持的 content.json 清单');
  for (const item of manifest.content) {
    const file = found.get(item.path);
    if (!file || file.size !== item.bytes || file.sha256 !== item.sha256 || declared.has(item.path)) {
      throw Error('内容清单不一致 ' + item.path);
    }
    reviewPath(item.source);
    if (!/^(?:assets\/demo(?:-cast)?|public\/(?:draco|textures|models))\//.test(item.source)) {
      throw Error('未知的素材来源 ' + item.source);
    }
    declared.add(item.path);
  }
  for (const name of ['CREDITS.txt','PLAY.txt','mashanzheng-OFL.txt','notoserifsc-OFL.txt','hanaminb-OFL.txt']) {
    if (!declared.has(name)) throw Error('未随包附上 ' + name);
  }
  for (const {path} of files) {
    if (!declared.has(path) && !['index.html','content.json','THIRD-PARTY.txt'].includes(path) &&
        !/^assets\/[\w.-]+-[\w-]{8,}\.(?:js|css|svg|png|webp|jpg|woff2|ogg)$/.test(path)) {
      throw Error('素材未在 content.json 登记 ' + path);
    }
  }
}

// The story and quotations are compiled into JS, so copying and checking
// individual media files cannot catch a stale story in an existing build.
export function checkStory(manifest) {
  if (manifest.script?.sha256 !== digest(readFileSync(join(root,'data/canon/demo-journey.json')))) {
    throw Error('试玩本已变化，请重新执行 npm run demo:build');
  }
  const chapters = demoBook().chapters.map(({paragraphs:_,...source}) => source);
  if (!isDeepStrictEqual(chapters,manifest.chapters)) {
    throw Error('原文回目或版本与发行清单不一致，请重新执行 npm run demo:build');
  }
}

export function inventory(base, fixture = false) {
  if (!lstatSync(base).isDirectory()) throw Error('请先构建单机版 .demo-dist');
  const files = [];
  const folded = new Set();
  function walk(prefix) {
    for (const entry of readdirSync(join(base,prefix), {withFileTypes:true})) {
      const path = prefix + entry.name;
      reviewPath(path);
      const key = path.normalize('NFC').toLowerCase();
      if (folded.has(key)) throw Error('跨平台文件名冲突 ' + path);
      folded.add(key);
      if (entry.isDirectory()) walk(path + '/');
      else {
        if (!entry.isFile()) throw Error('拒绝符号链接及特殊文件 ' + path);
        const bytes = readFileSync(join(base,path));
        reviewContent(path,bytes);
        files.push({path, size:bytes.length, sha256:digest(bytes)});
      }
    }
  }
  walk('');
  for (const required of ['index.html','THIRD-PARTY.txt']) {
    if (!files.some(file => file.path === required)) throw Error('缺少必要文件 ' + required);
  }
  if (!fixture) {
    const manifest = readJSON(join(base,'content.json'));
    checkManifest(files,manifest);
    checkStory(manifest);
    for (const {source,sha256} of manifest.content) {
      if (digest(readFileSync(join(root,source))) !== sha256) throw Error('素材来源已变化 ' + source);
    }
  }
  return files.sort((a,b) => a.path < b.path ? -1 : 1);
}

export const isNotice = path => path==='content.json' || /^[^/]+\.(?:txt|md)$/i.test(path);
