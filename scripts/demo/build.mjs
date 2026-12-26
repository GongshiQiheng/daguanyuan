import {build} from 'vite';
import react from '@vitejs/plugin-react';
import {resolve,dirname,posix,sep} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,statSync} from 'node:fs';
import {licensePlugin} from '../desktop/licenses.mjs';
import {demoBook,digest} from './book.mjs';
const root=resolve('src/demo'),outDir=resolve('.demo-dist');
const scriptHash=digest(readFileSync('data/canon/demo-journey.json'));
const book=demoBook();
const roster=['baoyu','daiyu','baochai','qingwen','xiaohong','zhuier'];
const content=[];
const bridge={
  name:'local-demo',
  enforce:'pre',
  resolveId(id,from){
    if(id==='virtual:demo-book')return '\0garden-demo-book';
    if(id==='./resources'&&from?.endsWith('/repertory/ArticulatedActor.tsx'))return resolve(root,'resources.ts');
  },
  load(id){
    if(id==='\0garden-demo-book')return 'export default '+JSON.stringify(book);
  },
  generateBundle(_,bundle){
    // A demo has no accounts, sign-in, live continuation, private text,
    // production API or service worker. Catch accidental site imports.
    for(const item of Object.values(bundle)){
      if(item.type!=='chunk')continue;
      for(const name of Object.keys(item.modules)){
        if(/\/(src\/(state|panels|simulation|loading)\/|server\/)/.test(name))throw Error('Site dependency in desktop demo: '+name);
      }
    }
  },
};
await build({configFile:false,envFile:false,envDir:false,define:{'import.meta.env.VITE_STEAM_DEMO':'true'},root,base:'./',publicDir:resolve('assets/demo'),plugins:[bridge,react(),licensePlugin()],
  build:{outDir,copyPublicDir:false,emptyOutDir:true,target:'chrome128',sourcemap:false,chunkSizeWarningLimit:1350,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes('/node_modules/three/'))return 'three';
    }}}}
});
function copy(from,to,expected){
  const src=resolve(from),dest=resolve(outDir,to);
  if(!dest.startsWith(outDir+sep)||!/^[a-zA-Z0-9_./-]+$/.test(to))throw Error('Invalid asset path '+to);
  if(content.some(c=>c.path===to))return;
  const sha256=digest(readFileSync(src));
  if(expected&&expected!==sha256)throw Error('Changed content '+to);
  mkdirSync(dirname(dest),{recursive:true});copyFileSync(src,dest);
  content.push({source:from,path:to,bytes:statSync(src).size,sha256});
}
function model(from,to){
  copy(from,to);
  const buf=readFileSync(from);
  if(buf.readUInt32LE(0)!==0x46546c67)throw Error('Not a GLB '+from);
  const g=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  for(const resource of [...g.images??[],...g.buffers??[]]){
    if(!resource.uri)continue;
    const path=posix.join(posix.dirname(to),resource.uri);
    if(!/^textures\/characters-shared\/[a-f0-9]{64}\.(png|webp|jpg)$/.test(path))throw Error('External asset '+path);
    copy('public/'+path,path,posix.basename(path).split('.')[0]);
  }
}
for(const set of ['gate','pavilion'])model('public/models/playhouses/'+set+'.glb','models/playhouses/'+set+'.glb');
for(const [i,id] of roster.entries())model((i<3?'public/models/characters-stream/':'assets/demo-cast/')+id+'.glb','models/characters-stream/'+id+'.glb');
for(const f of ['draco_decoder.js','draco_wasm_wrapper.js','draco_decoder.wasm']){
  copy('public/draco/'+f,'draco/'+f,digest(readFileSync('node_modules/three/examples/jsm/libs/draco/gltf/'+f)));
}
const sound=JSON.parse(readFileSync('assets/demo/audio/credits.json','utf8'));
for(const {track,sha256} of sound.assets)copy('assets/demo/audio/'+track+'.ogg','audio/'+track+'.ogg',sha256);
const art=JSON.parse(readFileSync('assets/demo/art/source.json','utf8'));
copy('assets/demo/art/threshold.png','art/threshold.png',art.sha256);
if(art.coda.referenceSha256!==art.sha256)throw Error('Unmatched illustration reference');
copy('assets/demo/art/homeward.png','art/homeward.png',art.coda.sha256);
const fontInfo=JSON.parse(readFileSync('assets/demo/fonts/source.json','utf8'));
const subsets=new Map([['mashanzheng','brush.woff2'],['notoserifsc','song.woff2'],['hanaminb','extra.woff2']]);
for(const {font,licenseSHA256,subset,subsetSHA256} of fontInfo){
  if(!subsets.has(font)||subsets.get(font)!==subset)throw Error('Unlisted font');
  subsets.delete(font);
  copy('assets/demo/fonts/'+font+'-OFL.txt',font+'-OFL.txt',licenseSHA256);
  copy('assets/demo/fonts/'+subset,'fonts/'+subset,subsetSHA256);
}
if(subsets.size)throw Error('Missing font subset');
for(const name of ['CREDITS','PLAY'])copy('assets/demo/'+name+'.txt',name+'.txt');
if(digest(readFileSync('data/canon/demo-journey.json'))!==scriptHash)throw Error('Demo story changed during build');
writeFileSync(resolve(outDir,'content.json'),JSON.stringify({version:1,script:{name:'门里没听清',sha256:scriptHash,license:'CC BY-SA 4.0'},
  art:{creator:art.creator,sha256:art.sha256,homewardSHA256:art.coda.sha256},audio:sound.assets,fonts:fontInfo,chapters:book.chapters.map(({paragraphs:_,...info})=>info),content},null,2)+'\n');
console.log('Bundled '+content.length+' local assets ('+(content.reduce((a,c)=>a+c.bytes,0)/1048576).toFixed(1)+' MiB).');
