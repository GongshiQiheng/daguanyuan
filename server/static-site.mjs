import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFile,readdir,stat} from 'node:fs/promises';
import {join,extname,relative,sep} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {promisify} from 'node:util';
import {brotliDecompress,gzip} from 'node:zlib';

const unpack=promisify(brotliDecompress),pack=promisify(gzip);
const text='; charset=utf-8';
const types={
  '.txt':'text/plain'+text,'.zip':'application/zip','.html':'text/html'+text,
  '.js':'text/javascript'+text,'.css':'text/css'+text,'.json':'application/json'+text,
  '.bin':'application/octet-stream','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png',
  '.jpg':'image/jpeg','.webp':'image/webp','.hdr':'application/octet-stream','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.avif':'image/avif',
};
const compressible=new Set(['.html','.js','.css','.json','.txt','.wasm','.glb','.bin']);
const shared=/^textures\/(?:shared|characters-shared)\/[a-f0-9]{64}\.(?:jpg|png|webp)$/;
const policy="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob:; worker-src 'self' blob:; font-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
const MiB=1024*1024;

// The production image is read-only. Index paths before serving, not during
// every click. Each worker loads its own bounded set of hot transfer bytes.
export function transferPool(limit=12*MiB,concurrency=3) {
  const saved=new Map(),pending=new Map(),waiting=[];
  let bytes=0,active=0;
  async function perform(load) {
    if(active>=concurrency)await new Promise(resolve=>waiting.push(resolve));
    else active++;
    try { return await load(); }
    finally {
      if(waiting.length)waiting.shift()();
      else active--;
    }
  }
  return {
    get size(){return bytes;},
    read(key,load){
      const hit=saved.get(key);
      if(hit){
        saved.delete(key);
        saved.set(key,hit);
        return Promise.resolve(hit);
      }
      const current=pending.get(key);
      if(current)return current;
      const result=perform(load).then(body=>{
        if(body.byteLength>0&&body.byteLength<=limit/2){
          while(bytes+body.byteLength>limit){
            const oldest=saved.keys().next().value;
            bytes-=saved.get(oldest).byteLength;
            saved.delete(oldest);
          }
          saved.set(key,body);
          bytes+=body.byteLength;
        }
        return body;
      }).finally(()=>pending.delete(key));
      pending.set(key,result);
      return result;
    }
  };
}

export function representation(accept,variants) {
  const weights=new Map();
  for(const piece of (accept??'').toLowerCase().split(',')){
    const [token,...params]=piece.split(';').map(s=>s.trim());
    const q=params.find(s=>s.startsWith('q='));
    const value=q?Number(q.slice(2)):1;
    if(token)weights.set(token,value>=0&&value<=1?value:0);
  }
  const weight=kind=>weights.get(kind)??(kind==='identity'?(weights.get('*')===0?0:0.0001):weights.get('*')??0);
  return variants.filter(k=>weight(k)>0).sort((a,b)=>weight(b)-weight(a))[0];
}

async function snapshot(root) {
  const files=new Set(),prior=new Set(),versions=new Map();
  for(const item of await readdir(root,{withFileTypes:true,recursive:true})){
    if(!item.isFile())continue;
    const path=relative(root,join(item.parentPath,item.name)).split(sep);
    if(path.every(segment=>!segment.startsWith('.')))files.add(path.join('/'));
    // One release of lazy imports can be requested by an already-open
    // tab. Never expose the staging directory itself, or an older HTML.
    if(path[0]!=='.previous')continue;
    const stored=path.slice(1).join('/');
    if(/^assets\/[\w.-]+-[\w-]{8,}\.(?:js|css|json|svg|woff2|webp|png|jpg|wasm|bin)(?:\.br|\.gz)?$/.test(stored)){
      prior.add(stored);
    }
    const version=stored.match(/^([a-f0-9]{64})\/(asset-index|data\/repertory)\.json(\.br|\.gz)?$/);
    if(!version)continue;
    prior.add(stored);
    if(!version[3])versions.set(version[2]+'.json?'+version[1].slice(0,20),version[1]);
  }
  return {files,prior,versions};
}

export async function createSite(root) {
  const {files,prior,versions}=await snapshot(root);
  const metadata=new Map();
  const pool=transferPool();
  const info=path=>{
    if(!metadata.has(path))metadata.set(path,stat(join(root,path)).catch(err=>{metadata.delete(path);throw err;}));
    return metadata.get(path);
  };
  const json=async(path,fallback)=>files.has(path)?JSON.parse(await readFile(join(root,path),'utf8')):fallback;
  const [aliases,index,scene,homePage]=await Promise.all([
    json('asset-aliases.json',{}),json('asset-index.json',{entries:{}}),json('scene-manifest.json',{}),
    // An equal-length change to a script URL must invalidate the page even
    // when two releases were copied with the same modification time.
    files.has('index.html')&&readFile(join(root,'index.html')),
  ]);
  const homeHash=homePage&&createHash('sha256').update(homePage).digest('hex');
  // Hash only the trusted, read-only build artifact, once at startup. Never
  // grant unsafe-inline or derive a script policy from a request parameter.
  const start=homePage&&homePage.toString('utf8').match(/<script id="garden-request">([^<]+)<\/script>/)?.[1];
  const homePolicy=start?policy.replace("script-src 'self'","script-src 'self' 'sha256-"+
    createHash('sha256').update(start).digest('base64')+"'"):policy;
  const health=JSON.stringify({status:'ok',application:'daguanyuan-rumeng',revision:scene.assetRevision??'2',
    featureRevision:'honglou-silk-20260917-v6',simulationRevision:'personal-reasoning-20260924-v2'});
  const allowed=req=>req.method==='GET'||req.method==='HEAD';
  function probe(req,res) {
    if(!allowed(req)||req.url?.split('?',1)[0]!=='/healthz')return false;
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(health);
    return true;
  }
  async function serve(req,res) {
    const started=performance.now();
    if(!allowed(req)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
    let url,name;
    try{
      url=new URL(req.url,'http://localhost');
      name=decodeURIComponent(url.pathname).slice(1);
    }catch{res.writeHead(400);return res.end();}
    if(!name||name.endsWith('/'))name+='index.html';
    const resource=Object.hasOwn(aliases,name)?aliases[name]:name;
    if(typeof resource!=='string'||resource.includes('\\')||resource.split('/').includes('..')){
      res.writeHead(403);return res.end();
    }
    const requested=url.searchParams.get('v');
    const sha256=requested&&versions.get(name+'?'+requested);
    const retained=!!sha256||(!files.has(resource)&&!files.has(resource+'.br')&&name.startsWith('assets/'));
    const variant=sha256?sha256+'/'+name:resource;
    const bundle=retained?prior:files;
    const ext=extname(resource),br=bundle.has(variant+'.br'),gz=bundle.has(variant+'.gz');
    const raw=bundle.has(variant);
    if(!raw&&(!br||!['.glb','.js','.wasm','.bin'].includes(ext))){
      res.writeHead(404,{'Content-Type':'text/plain'+text});return res.end('未找到此资源');
    }
    const encoding=representation(req.headers['accept-encoding'],[
      ...br?['br']:[], ...gz||compressible.has(ext)?['gzip']:[], 'identity',
    ]);
    if(!encoding){res.writeHead(406,{Vary:'Accept-Encoding'});return res.end();}
    const encode=encoding==='gzip'&&!gz,decode=!raw&&encoding!=='br'&&(encoding!=='gzip'||!gz);
    const path=(retained?'.previous/':'')+variant+(encoding==='br'||decode?'.br':encoding==='gzip'&&gz?'.gz':'');
    const source=join(root,path);
    const {mtimeMs,size}=await info(path);
    const entry=sha256?{sha256}:Object.hasOwn(index.entries,name)?index.entries[name]:null;
    const versioned=entry&&requested===entry.sha256.slice(0,20);
    const immutable=versioned||name.startsWith('assets/')||shared.test(name);
    // A normal return can reuse the public shell in this browser. Keep
    // explicit reload links with a query and all other documents strict.
    const home=resource==='index.html'&&(req.url==='/'||req.url==='/index.html');
    const digest=resource==='index.html'?homeHash:entry?.sha256;
    const etag='"'+(digest??size.toString(16)+'-'+Math.round(mtimeMs).toString(16))+'-'+encoding+'"';
    const cacheControl=home?'private, max-age=60, stale-while-revalidate=120':
      immutable?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate';
    const headers={
      'Content-Type':types[ext]??'application/octet-stream',ETag:etag,Vary:'Accept-Encoding',
      'Cache-Control':cacheControl,
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':resource==='index.html'?homePolicy:policy,
    };
    if(encoding!=='identity')headers['Content-Encoding']=encoding;
    if(req.headers['if-none-match']?.split(',').some(v=>v.trim().replace(/^W\//,'')===etag||v.trim()==='*')){
      res.writeHead(304,headers);return res.end();
    }
    // Serve the deploy-time Brotli file directly. Gzip/identity fallback
    // transcodes are coalesced and run off the event loop. Large direct
    // transfers stream with backpressure, including disconnected clients.
    const body=(encode||decode||size<=2*MiB&&req.method!=='HEAD')?await pool.read(path+'\0'+encoding,async()=>{
      let content=await readFile(source);
      if(decode)content=await unpack(content);
      return encode?pack(content,{level:5}):content;
    }):null;
    if(res.destroyed)return;
    res.writeHead(200,{...headers,'Content-Length':body?.length??size,
      'Server-Timing':'app;dur='+(performance.now()-started).toFixed(1)});
    if(req.method==='HEAD')return res.end();
    if(body)return res.end(body);
    return pipeline(createReadStream(source),res);
  }
  return {probe,serve};
}
