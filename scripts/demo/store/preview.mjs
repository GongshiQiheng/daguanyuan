import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {panels} from './spec.mjs';
import {digest} from '../book.mjs';

const art=JSON.parse(readFileSync('assets/demo/art/source.json','utf8'));
const fonts=JSON.parse(readFileSync('assets/demo/fonts/source.json','utf8'));
const urls=new Map();
for(const {artwork,sha256} of [art,art.coda,art.library]){
  const bytes=readFileSync('assets/demo/art/'+artwork);
  if(sha256!==digest(bytes))throw Error('art drift '+artwork);
  urls.set('/'+artwork,['image/png',bytes]);
}
for(const {subset,subsetSHA256} of fonts){
  const bytes=readFileSync('assets/demo/fonts/'+subset);
  if(subsetSHA256!==digest(bytes))throw Error('font drift '+subset);
  urls.set('/'+subset,['font/woff2',bytes]);
}
urls.set('/mark.svg',['image/svg+xml',readFileSync('src/assets/garden-mark.svg')]);
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(req.method!=='GET'){res.writeHead(405);res.end();return;}
  const key=path.slice(1);
  const asset=urls.get(path);
  const reply=(type,content)=>{
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; base-uri 'none'"});
    res.end(content);
  };
  if(asset)return reply(...asset);
  if(path==='/layout.css')return reply('text/css',readFileSync(new URL('layout.css',import.meta.url)));
  if(Object.hasOwn(panels,key))return reply('text/html;charset=utf-8',readFileSync(new URL('layout.html',import.meta.url),'utf8').replace('__KIND__',key));
  res.writeHead(404);res.end();
});
server.listen(4271,'127.0.0.1',()=>console.log('Steam 试玩版图件排印预览 http://127.0.0.1:4271/main'));
