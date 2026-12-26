import {describe, expect, test} from 'vitest';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import protocol from '../desktop/protocol.cjs';
import {work} from '../scripts/desktop/paths.mjs';

const {assetKey, byteRange, contentType, makeHandler, home} = protocol;

describe('desktop origin', () => {
  test('serves the local allowlist only, with UTF-8 paths and versioned assets', () => {
    expect(assetKey(home)).toBe('index.html');
    expect(assetKey(home + encodeURIComponent('怡红院') + '/model.glb?v=2#abc')).toBe('怡红院/model.glb');
    expect(contentType('draco/wasm.WASM')).toBe('application/wasm');
    expect(contentType('sound.ogg')).toBe('audio/ogg');
    expect(contentType('actor.glb')).toBe('model/gltf-binary');
    for (const value of ['https://demo/', 'file:///index.html', 'daguan://evil/', 'daguan://demo:80/',
      'daguan://demo@elsewhere/', home + '%2e%2e/private', home + '..%2Fprivate',
      home + 'dir%5Cprivate', home + 'C%3A/saves', home + '.env', home + 'malformed%0']) {
      expect(assetKey(value)).toBeUndefined();
    }
  });

  test('understands a single media range including suffixes', () => {
    expect(byteRange('bytes=4-',10)).toEqual({start:4,end:9});
    expect(byteRange('bytes=-4',10)).toEqual({start:6,end:9});
    expect(byteRange('bytes=0-80',10)).toEqual({start:0,end:9});
    for (const header of ['bytes=10-20','bytes=4-1','bytes=3-4,6-8','bytes=','bytes=-0','bytes=-','b=0-4']) {
      expect(byteRange(header,10)).toBeUndefined();
    }
  });

  test('applies CSP, handles HEAD, and hides unlisted neighboring files', async () => {
    mkdirSync(work,{recursive:true});
    const dir = mkdtempSync(join(work,'test-protocol-'));
    try {
      writeFileSync(join(dir,'index.html'),'abcdef');
      writeFileSync(join(dir,'secret.txt'),'private');
      const handle = makeHandler(dir,[{path:'index.html',size:6}]);
      const get = (path,options) => handle(new Request(home + path,options));
      const page = await get('');
      expect(page.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
      expect(page.headers.get('Content-Security-Policy')).not.toContain("'unsafe-eval'");
      expect(page.headers.get('Content-Type')).toMatch(/^text\/html/);
      expect(await page.text()).toBe('abcdef');
      const head = await get('',{method:'HEAD'});
      expect(head.headers.get('Content-Length')).toBe('6');
      expect(await head.text()).toBe('');
      const part = await get('index.html?rev=1',{headers:{Range:'bytes=2-3'}});
      expect(part.status).toBe(206);
      expect(part.headers.get('Content-Range')).toBe('bytes 2-3/6');
      expect(await part.text()).toBe('cd');
      expect((await get('',{headers:{Range:'bytes=6-'}})).status).toBe(416);
      expect((await get('',{method:'POST'})).status).toBe(405);
      expect((await get('secret.txt')).status).toBe(404);
      expect((await handle(new Request('https://example.invalid'))).status).toBe(404);
    } finally {
      rmSync(dir,{recursive:true,force:true});
    }
  });
});
