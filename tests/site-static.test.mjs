import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {createServer,request} from 'node:http';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,writeFile,rm,mkdir,symlink,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {brotliCompressSync,brotliDecompressSync,gunzipSync,gzipSync} from 'node:zlib';
import {createSite,representation,transferPool} from '../server/static-site.mjs';

describe('garden website · read-only release',()=>{
  let root,server,port;
  const glb=Buffer.from('木石前盟'.repeat(250)),version='45'.repeat(32);
  const read=(path,encoding='',more={},method='GET')=>new Promise((ok,fail)=>{
    const req=request({host:'127.0.0.1',port,path,method,headers:{'accept-encoding':encoding,...more}},res=>{
      const chunks=[];
      res.on('data',b=>chunks.push(b)).on('error',fail).on('end',()=>ok({body:Buffer.concat(chunks),code:res.statusCode,headers:res.headers}));
    });
    req.on('error',fail);req.end();
  });
  beforeAll(async()=>{
    root=await mkdtemp(join(tmpdir(),'garden-bundle-'));
    await mkdir(join(root,'assets'));
    await mkdir(join(root,'data'));
    await mkdir(join(root,'.previous/assets'),{recursive:true});
    await mkdir(join(root,'.previous',version,'data'),{recursive:true});
    await Promise.all(Object.entries({
      'scene-manifest.json':'{"assetRevision":"web-test"}',
      'index.html':'<html lang="zh"><script id="garden-request">start()</script>入园</html>',
      'reading.html':'<html lang="zh">阅读</html>',
      'asset-index.json':JSON.stringify({entries:{'actor.glb':{sha256:version}}}),
      'asset-aliases.json':JSON.stringify({'other.glb':'actor.glb'}),
      'actor.glb.br':brotliCompressSync(glb),
      'assets/garden-shape-928387affacfcbba1122.bin.br':brotliCompressSync('current'),
      '.previous/assets/garden-shape-928387affacfcbba1133.bin.br':brotliCompressSync('older'),
      'assets/page.js':'const name="桃花"',
      'assets/common-X9Y8A7B1.js':'new',
      '.previous/assets/common-X9Y8A7B1.js':'old',
      '.previous/assets/Reader.esm-X9Y8A7B1.js.br':brotliCompressSync('page'),
      '.previous/assets/unhashed.js':'removed',
      '.previous/index.html':'previous',
      'data/repertory.json':'current',
      ['.previous/'+version+'/data/repertory.json']:'previous',
      ['.previous/'+version+'/data/repertory.json.br']:brotliCompressSync('previous'),
      'assets/page.js.gz':gzipSync('const name="桃花"'),
      'blank.txt':'','large.png':Buffer.alloc(2*1024*1024+123,4),
      '.private':'private',
    }).map(([name,data])=>writeFile(join(root,name),data)));
    if(process.platform!=='win32')await symlink(join(root,'.private'),join(root,'linked.txt'));
    const site=await createSite(root);
    server=createServer(async(req,res)=>{
      if(!site.probe(req,res))await site.serve(req,res);
    });
    server.listen(0,'127.0.0.1');await once(server,'listening');
    port=server.address().port;
  });
  afterAll(async()=>{
    if(server)await new Promise(r=>server.close(r));
    if(root)await rm(root,{recursive:true,force:true});
  });
  it('keeps an open reader alive through an upgrade without republishing the old root',async()=>{
    const former='/assets/Reader.esm-X9Y8A7B1.js';
    expect((await read(former)).body.toString()).toBe('page');
    expect(gunzipSync((await read(former,'gzip')).body).toString()).toBe('page');
    expect((await read('/assets/common-X9Y8A7B1.js')).body.toString()).toBe('new');
    const catalogue='/data/repertory.json',path=catalogue+'?v='+version.slice(0,20);
    const old=await read(path,'br');
    expect(brotliDecompressSync(old.body).toString()).toBe('previous');
    expect(old.headers['cache-control']).toContain('immutable');
    expect((await read(path,'br',{'if-none-match':old.headers.etag})).code).toBe(304);
    for(const suffix of ['','?v=outdated','?v='+version.slice(0,18)]){
      const current=await read(catalogue+suffix,'br',{'if-none-match':old.headers.etag});
      expect(current.body.toString()).toBe('current');
      expect(current.headers.etag).not.toBe(old.headers.etag);
    }
    for(const path of ['/.previous/','/.previous'+former,'/assets/unhashed.js','/.previous/'+version+catalogue]){
      expect((await read(path)).code).toBe(404);
    }
  });
  it('preserves exact actor bytes over concurrent Brotli, gzip and identity requests',async()=>{
    const results=await Promise.all(Array.from({length:18},(_,i)=>read(i%2?'/actor.glb':'/other.glb',['br','gzip','identity'][i%3])));
    for(const {headers,body,code} of results){
      expect(code).toBe(200);
      expect(headers['content-type']).toBe('model/gltf-binary');
      expect(Number(headers['content-length'])).toBe(body.length);
      const encoding=headers['content-encoding'];
      expect(encoding==='br'?brotliDecompressSync(body):encoding==='gzip'?gunzipSync(body):body).toEqual(glb);
    }
    expect(new Set(results.slice(0,3).map(x=>x.headers.etag)).size).toBe(3);
  });
  it('serves both generations of packed geometry and only permits the known opening script',async()=>{
    const digest=createHash('sha256').update('start()').digest('base64');
    const home=await read('/'),book=await read('/reading.html');
    expect(home.headers['content-security-policy']).toContain("script-src 'self' 'sha256-"+digest+"' 'wasm-unsafe-eval';");
    expect(book.headers['content-security-policy']).not.toContain(digest);
    for(const [suffix,value] of [['22','current'],['33','older']])for(const encoding of ['br','gzip','identity']){
      const path='/assets/garden-shape-928387affacfcbba11'+suffix+'.bin';
      const {body,headers,code}=await read(path,encoding);
      expect(code).toBe(200);
      expect(headers['cache-control']).toContain('immutable');
      expect(headers['content-type']).toBe('application/octet-stream');
      expect((encoding==='br'?brotliDecompressSync(body):encoding==='gzip'?gunzipSync(body):body).toString()).toBe(value);
    }
  });
  it('negotiates available variants including explicit exclusions and quality',async()=>{
    expect(representation('gzip;q=0, *;q=0',['br','gzip','identity'])).toBeUndefined();
    expect((await read('/actor.glb','br;q=0, gzip, identity;q=0')).headers['content-encoding']).toBe('gzip');
    expect((await read('/actor.glb','br;q=0.3, gzip;q=0.6')).headers['content-encoding']).toBe('gzip');
    expect((await read('/actor.glb','br, gzip')).headers['content-encoding']).toBe('br');
    expect((await read('/actor.glb','*;q=0')).code).toBe(406);
    expect((await read('/actor.glb','gzip;q=0,br;q=0')).body).toEqual(glb);
  });
  it('only pins fingerprinted URLs, with representation-specific validators and HEAD sizes',async()=>{
    const name='/actor.glb?v='+version.slice(0,20),r=await read(name,'gzip');
    expect(r.headers['cache-control']).toContain('immutable');
    const head=await read(name,'gzip',{},'HEAD');
    expect(head.body.length).toBe(0);
    expect(head.headers['content-length']).toBe(String(r.body.length));
    const conditional={'if-none-match':'"older", W/'+r.headers.etag};
    expect((await read(name,'gzip',conditional)).code).toBe(304);
    expect((await read(name,'br',conditional)).code).toBe(200);
    expect((await read('/actor.glb?v=old')).headers['cache-control']).toContain('must-revalidate');
    const asset=await read('/assets/page.js','gzip');
    expect(gunzipSync(asset.body).toString()).toBe('const name="桃花"');
    expect(asset.headers['cache-control']).toContain('immutable');
    expect((await read('/large.png')).body.length).toBe(2*1024*1024+123);
    expect((await read('/blank.txt')).body.length).toBe(0);
    expect((await read('/','gzip')).headers['server-timing']).toMatch(/^app;dur=\d+/);
  });
  it('allows short private reuse only for the two plain home URLs',async()=>{
    const policy='private, max-age=60, stale-while-revalidate=120';
    const home=await read('/');
    expect(home.headers['cache-control']).toBe(policy);
    const digest=createHash('sha256').update(home.body).digest('hex');
    expect(home.headers.etag).toBe('"'+digest+'-identity"');
    for(const path of ['/','/index.html']){
      const page=await read(path,'gzip');
      expect(gunzipSync(page.body)).toEqual(home.body);
      expect(page.headers.etag).toBe('"'+digest+'-gzip"');
      const head=await read(path,'gzip',{},'HEAD');
      const cached=await read(path,'gzip',{'if-none-match':'W/'+page.headers.etag});
      expect(cached.code).toBe(304);
      for(const {headers} of [page,head,cached]){
        expect(headers['cache-control']).toBe(policy);
        expect(headers.vary).toBe('Accept-Encoding');
        expect(headers.etag).toBe(page.headers.etag);
      }
      expect((await read(path,'gzip',{'if-none-match':home.headers.etag})).code).toBe(200);
    }
  });
  it('revalidates explicit reloads, noncanonical routes and mutable documents',async()=>{
    const policy='public, max-age=0, must-revalidate';
    const home=await read('/');
    for(const path of ['/?refresh=1','/index.html?refresh=1','/?x','/index%2ehtml']){
      const fresh=await read(path);
      expect(fresh.body).toEqual(home.body);
      expect(fresh.headers['cache-control']).toBe(policy);
      const cached=await read(path,'identity',{'if-none-match':fresh.headers.etag});
      expect(cached.code).toBe(304);
      expect(cached.headers['cache-control']).toBe(policy);
    }
    for(const path of ['/reading.html','/asset-index.json','/data/repertory.json','/actor.glb']){
      expect((await read(path)).headers['cache-control']).toBe(policy);
    }
  });
  it('serves health from the running build without waiting on the disk',async()=>{
    await unlink(join(root,'scene-manifest.json'));
    const health=await read('/healthz?now');
    expect(JSON.parse(health.body).revision).toBe('web-test');
    expect(health.headers['cache-control']).toBe('no-store');
  });
  it('serves published files only, including the raw HTML fallback',async()=>{
    expect((await read('/')).body.toString()).toContain('入园');
    for(const path of ['/.private','/linked.txt','/unknown','/server/private-corpus/file.txt']){
      expect((await read(path)).code).toBe(404);
    }
    expect((await read('/%ZZ')).code).toBe(400);
    expect((await read('/index.html','',{},'POST')).code).toBe(405);
  });
});

it('coalesces transfers, limits parallel work, evicts by bytes and recovers from errors',async()=>{
  const p=transferPool(12,2);
  let concurrent=0,peak=0;
  const load=vi.fn(async()=>{
    peak=Math.max(peak,++concurrent);
    await Promise.resolve();concurrent--;
    return Buffer.alloc(4);
  });
  await Promise.all(['a','a','b','c','b','c'].map(k=>p.read(k,load)));
  expect(load).toHaveBeenCalledTimes(3);expect(p.size).toBe(12);expect(peak).toBe(2);
  await p.read('a',load);await p.read('d',load);await p.read('b',load);
  expect(load).toHaveBeenCalledTimes(5);expect(p.size).toBe(12);
  await expect(p.read('broken',async()=>{throw Error('offline');})).rejects.toThrow('offline');
  await expect(p.read('broken',load)).resolves.toHaveLength(4);
  await p.read('huge',async()=>Buffer.alloc(100));expect(p.size).toBe(12);
});
