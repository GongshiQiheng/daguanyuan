'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS shared by the synchronous Electron entry and the packager. */

const {readFile} = require('node:fs/promises');
const {extname, join} = require('node:path');

const home = 'daguan://demo/';
const mime = {
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.txt':'text/plain; charset=utf-8',
  '.md':'text/plain; charset=utf-8',
  '.svg':'image/svg+xml',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.webp':'image/webp',
  '.avif':'image/avif',
  '.ico':'image/vnd.microsoft.icon',
  '.woff':'font/woff',
  '.woff2':'font/woff2',
  '.ttf':'font/ttf',
  '.otf':'font/otf',
  '.wasm':'application/wasm',
  '.glb':'model/gltf-binary',
  '.gltf':'model/gltf+json',
  '.bin':'application/octet-stream',
  '.hdr':'image/vnd.radiance',
  '.ktx2':'image/ktx2',
  '.mp3':'audio/mpeg',
  '.wav':'audio/wav',
  '.ogg':'audio/ogg',
  '.m4a':'audio/mp4',
  '.webm':'video/webm',
  '.mp4':'video/mp4',
};
const policy = [
  "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'", "worker-src 'self' blob:",
  "connect-src 'self' blob: data:", "img-src 'self' blob: data:",
  "media-src 'self' blob: data:", "font-src 'self' data:",
  "object-src 'none'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

function contentType(name) {
  if (/(^|\/)(?:LICENSE|AUTHORS|NOTICE|COPYING)$/.test(name)) return mime['.txt'];
  return mime[extname(name).toLowerCase()];
}

// The allowlist is embedded in app.asar. Do not accept path names supplied by the renderer.
function assetKey(rawURL) {
  try {
    if (!rawURL.startsWith(home)) return;
    const path = rawURL.slice(home.length).split(/[?#]/,1)[0];
    if (path.split('/').some(segment => decodeURIComponent(segment).startsWith('.'))) return;
    const url = new URL(rawURL);
    if (url.host !== 'demo' || url.username || url.password) return;
    if (url.pathname === '/') return 'index.html';
    const parts = url.pathname.slice(1).split('/').map(decodeURIComponent);
    if (parts.some(s => !s || s.startsWith('.') || /[/\\:\0]/.test(s))) return;
    return parts.join('/');
  } catch {
    return;
  }
}

function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || size === 0 || !(match[1] || match[2])) return;
  const start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end) return {start, end};
}

function makeHandler(directory, files, onError, onRead) {
  const indexed = new Map(files.map(file => [file.path, file]));
  return async request => {
    const file = indexed.get(assetKey(request.url));
    if (!file || !['GET','HEAD'].includes(request.method)) {
      const status = file ? 405 : 404;
      onError?.(status, request.url);
      return new Response(null, {status});
    }
    const {path, size} = file;
    const headers = {
      'Content-Security-Policy':policy,
      'Content-Type':contentType(path),
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
      'Cross-Origin-Resource-Policy':'same-origin',
      'Accept-Ranges':'bytes',
      'Content-Length':String(size),
      'Cache-Control':'no-store',
    };
    const range = request.headers.get('Range');
    const bounds = range && byteRange(range, size);
    if (range && !bounds) {
      return new Response(null, {status:416, headers:{'Content-Range':'bytes */' + size}});
    }
    if (bounds) {
      headers['Content-Range'] = 'bytes ' + bounds.start + '-' + bounds.end + '/' + size;
      headers['Content-Length'] = String(bounds.end - bounds.start + 1);
    }
    try {
      let body = null;
      if (request.method !== 'HEAD') {
        body = await readFile(join(directory, path));
        if (body.length !== size) throw Error('Size mismatch');
        if (bounds) body = body.subarray(bounds.start, bounds.end + 1);
      }
      onRead?.(path,body?.length || 0);
      return new Response(body, {status:bounds ? 206 : 200, headers});
    } catch {
      onError?.(500, request.url);
      return new Response(null, {status:500});
    }
  };
}

module.exports = {home, assetKey, contentType, byteRange, makeHandler};
