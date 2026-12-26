import {describe, expect, test} from 'vitest';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {join,posix,win32} from 'node:path';
import {checkArchiveMembers} from '../scripts/desktop/archive.mjs';
import {checkManifest,checkStory,inventory,isNotice,reviewContent} from '../scripts/desktop/content.mjs';
import {demoBook} from '../scripts/demo/book.mjs';
import {licensePlugin,thirdPartyNotices} from '../scripts/desktop/licenses.mjs';
import {asarNames,digest,product,root,work} from '../scripts/desktop/paths.mjs';
import {steamTemplates} from '../scripts/desktop/steampipe.mjs';

describe('desktop packaging', () => {
  test('rejects flattened, partial, duplicated or unlisted ZIP members', () => {
    const files = [{path:'demo.exe'},{path:'resources/app.asar'}];
    const entries = ['demo/','demo/demo.exe','demo/resources/','demo/resources/app.asar'];
    const check = names => checkArchiveMembers('demo',files,names);
    expect(() => check(entries)).not.toThrow();
    expect(() => check(entries.slice(0,3))).toThrow(/缺少/);
    expect(() => check(['demo.exe','app.asar'])).toThrow(/目录/);
    for (const extra of ['demo/demo.exe','demo/private.txt','demo/../other/']) {
      expect(() => check([...entries,extra])).toThrow();
    }
  });

  test('looks up nested ASAR entries with native separators while comparing portable names', () => {
    for (const host of [win32,posix]) {
      const {member,name} = asarNames(host.join('/','web','art','threshold.png'));
      expect(host.dirname(member).split(host.sep)).toEqual(['web','art']);
      expect(name).toBe('web/art/threshold.png');
    }
  });

  test('rejects previous story and source revisions even when all external assets match', () => {
    const script = {sha256:digest(readFileSync(join(root,'data/canon/demo-journey.json')))};
    const chapters = demoBook().chapters.map(({paragraphs:_,...source}) => source);
    expect(() => checkStory({script,chapters})).not.toThrow();
    expect(() => checkStory({script:{sha256:digest('old')},chapters})).toThrow(/试玩本/);
    expect(() => checkStory({script,chapters:chapters.slice(1)})).toThrow(/原文/);
    chapters[0].revision = 'different';
    expect(() => checkStory({script,chapters})).toThrow(/原文/);
  });

  test('includes only reviewed paths with complete provenance and license copies', () => {
    expect(isNotice('content.json')).toBe(true);
    expect(isNotice('web-manifest.json')).toBe(false);
    const files = ['PLAY.txt','CREDITS.txt','notoserifsc-OFL.txt','mashanzheng-OFL.txt','hanaminb-OFL.txt','art/scene.png']
      .map(path => ({path,size:3,sha256:digest(path)}));
    const manifest = {version:1,content:files.map(file => ({...file,source:'assets/demo/' + file.path,bytes:file.size}))};
    const bundle = [...files,{path:'assets/game-BXa1wcm4.js'},{path:'index.html'},{path:'THIRD-PARTY.txt'}];
    expect(() => checkManifest(bundle,manifest)).not.toThrow();
    expect(() => checkManifest([...bundle,{path:'art/test.png'}],manifest)).toThrow(/登记/);
    expect(() => checkManifest(bundle.slice(1),manifest)).toThrow(/清单/);
    manifest.content[0].source = 'server/data.json';
    expect(() => checkManifest(bundle,manifest)).toThrow(/路径/);
    manifest.content.shift();
    expect(() => checkManifest(bundle,manifest)).toThrow(/附上/);
  });

  test('excludes secrets, network dependencies, stale builds and system paths', () => {
    for (const path of ['.env','x.js.map','server/key.json','api/data.json','../index.html',
      'steam_appid.txt','other.html','CON.jpg','folder/~.br','release.zip','sw.js']) {
      expect(() => reviewContent(path,Buffer.from('test'))).toThrow();
    }
    for (const code of ["fetch('/api/dialogue')","fetch('https://example.invalid')",
      'OPENAI_API_KEY=fixture','-----BEGIN PRIVATE KEY-----']) {
      expect(() => reviewContent('input.js',Buffer.from(code))).toThrow();
    }
  });

  test.skipIf(process.platform === 'win32')('rejects links instead of packing the target', () => {
    mkdirSync(work,{recursive:true});
    const dir = mkdtempSync(join(work,'test-inventory-'));
    try {
      writeFileSync(join(dir,'index.html'),'index');
      writeFileSync(join(dir,'THIRD-PARTY.txt'),'credit');
      expect(inventory(dir,true)).toHaveLength(2);
      symlinkSync(join(dir,'index.html'),join(dir,'alias.js'));
      expect(() => inventory(dir,true)).toThrow(/链接/);
    } finally {
      rmSync(dir,{recursive:true,force:true});
    }
  });

  test('collects rendered dependency licenses with deduplication and hashes', () => {
    const modules = {
      [join(root,'node_modules/react/index.js')]:{renderedLength:1},
      [join(root,'node_modules/react/cjs/react.production.js')]:{renderedLength:12},
      [join(root,'node_modules/@react-three/fiber/dist/index.mjs')]:{renderedLength:1},
      [join(root,'node_modules/non-existent/index.mjs')]:{renderedLength:0},
    };
    const bundle = {one:{type:'chunk',modules}};
    const source = thirdPartyNotices(bundle);
    expect(source.match(/^react@/gm)).toHaveLength(1);
    expect(source).toContain('@react-three/fiber@');
    expect(source).toContain('Google Draco');
    expect(source).toMatch(/Notice SHA-256 [a-f0-9]{64}/);
    const generated = [];
    licensePlugin().generateBundle.call({emitFile:file => generated.push(file)},{},bundle);
    expect(generated).toEqual([{type:'asset',fileName:'THIRD-PARTY.txt',source}]);
  });

  test('generates preview-only VDFs restricted to the Windows directory', () => {
    const hash = digest('release');
    const placeholders = steamTemplates(hash);
    expect(placeholders.get('app_build.vdf.in')).toContain('{{DEMO_APP_ID}}');
    const files = steamTemplates(hash,'1234','1235');
    const app = files.get('app_build.vdf');
    expect(app).toContain('"Preview" "1"');
    expect(app).toContain('"AppID" "1234"');
    expect(app).toContain('"ContentRoot" "..\\win32-x64"');
    expect(app).toContain(product.version);
    expect(app).not.toMatch(/SetLive|password|{{/i);
    expect(files.get('depot_win64.vdf')).toContain('"DepotID" "1235"');
    for (const id of ['0','1.2','4294967296','42" "SetLive" "default']) {
      expect(() => steamTemplates(hash,id,'1235')).toThrow();
    }
    expect(() => steamTemplates(hash,'1234')).toThrow();
  });
});
