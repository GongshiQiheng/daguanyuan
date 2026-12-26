// Run inside the prepared web package or pipe into the offline image.
// Verify the ordinary server functions without opening the real album.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {brotliDecompressSync} from 'node:zlib';

const root=resolve('dist');
const serverFile=name=>import(pathToFileURL(resolve('server',name+'.mjs')).href);
const [{createSite},{loadCorpus},{loadGuiyou}]=await Promise.all(
  ['static-site','literary-corpus','story-playback'].map(serverFile));
const digest=body=>createHash('sha256').update(body).digest('hex');
const index=JSON.parse(await readFile(resolve(root,'asset-index.json'),'utf8'));
const chapters=loadCorpus().chapters.length;
const privateChapters=loadGuiyou(resolve('server/private-corpus/guiyou108')).chapters.length;
assert.equal(chapters,120);
assert.equal(privateChapters,108);
const site=await createSite(root);
const server=createServer((req,res)=>{
  if(!site.probe(req,res))site.serve(req,res).catch(error=>res.destroy(error));
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port+'/';
const read=(path,encoding='br',headers={})=>fetch(origin+path,{headers:{'accept-encoding':encoding,...headers}});
async function match(path,hash,encoding='br'){
  const res=await read(path,encoding);
  assert.equal(res.status,200,path);
  assert.equal(digest(new Uint8Array(await res.arrayBuffer())),hash,path);
  return res.headers;
}
try {
  const health=await read('healthz');
  assert.equal((await health.json()).status,'ok');
  assert.equal(health.headers.get('cache-control'),'no-store');
  // Exercise the deployed server, including conditional navigations. The
  // refresh link must never reuse the ordinary entry's freshness window.
  const pageHash=digest(await readFile(resolve(root,'index.html')));
  const home='private, max-age=60, stale-while-revalidate=120';
  const refresh='public, max-age=0, must-revalidate';
  for(const [path,policy] of [['',home],['index.html',home],['?refresh=1',refresh],['index.html?refresh=1',refresh]]){
    for(const mode of ['br','gzip','identity']){
      const headers=await match(path,pageHash,mode);
      const tag='"'+pageHash+'-'+mode+'"';
      assert.equal(headers.get('etag'),tag,path);
      const cached=await read(path,mode,{'if-none-match':tag});
      assert.equal(cached.status,304,path);
      for(const h of [headers,cached.headers]){
        assert.equal(h.get('cache-control'),policy,path);
        assert.equal(h.get('vary'),'Accept-Encoding',path);
        assert.equal(h.get('etag'),tag,path);
      }
    }
  }
  const entries=Object.entries(index.entries);
  assert(entries.length>0);
  for(const [path,{sha256}] of entries){
    const url=path+'?v='+sha256.slice(0,20);
    const headers=await match(url,sha256);
    assert.match(headers.get('cache-control'),/immutable/,path);
    if(path==='models/overview-shell-fast.glb'||path==='data/repertory.json'){
      assert.equal(headers.get('content-encoding'),'br');
      for(const mode of ['gzip','identity']){
        const alt=await match(url,sha256,mode);
        assert.notEqual(alt.get('etag'),headers.get('etag'));
      }
      assert.equal((await read(url,'br',{'if-none-match':headers.get('etag')})).status,304);
    }
  }
  // Also cover files outside the reviewed asset index, including all Vite
  // pieces and any retained lazy imports from the preceding release.
  const names=await readdir(root,{recursive:true,withFileTypes:true});
  let bundles=0,retained=0;
  for(const entry of names){
    if(!entry.isFile())continue;
    const file=resolve(entry.parentPath,entry.name);
    const relative=file.slice(root.length+1).replaceAll('\\','/');
    const old=relative.startsWith('.previous/');
    const logical=relative.replace(/^\.previous\//,'');
    if(!old&&!logical.startsWith('assets/')&&!['index.html','reading.html'].includes(logical))continue;
    if(logical.endsWith('.gz')||logical.endsWith('.br')&&!/\.(js|wasm|bin)\.br$/.test(logical))continue;
    const path=logical.replace(/\.br$/,'');
    const raw=await readFile(file);
    const bytes=logical.endsWith('.br')?brotliDecompressSync(raw):raw;
    const versioned=old&&path.match(/^([\da-f]{64})\/(.+)$/);
    const url=versioned?versioned[2]+'?v='+versioned[1].slice(0,20):path;
    if(versioned)assert.equal(digest(bytes),versioned[1]);
    await match(url,digest(bytes));
    if(old)retained++;
    else bundles++;
  }
  for(const name of ['.env','migrate.html','migration.js','server/private-corpus/guiyou108/manifest.json',
    'private-corpus/guiyou108/manifest.json','.previous/index.html']){
    const res=await read(name);
    assert.equal(res.status,404,name);
    await res.arrayBuffer();
  }
  console.log(JSON.stringify({revision:index.revision,assets:entries.length,bundles,retained,chapters,privateChapters}));
}finally{
  server.close();
  server.closeAllConnections();
}
