import {defineConfig,loadEnv,type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {firstVisitPlugin} from './scripts/packFirstVisit';
import {arrivalMaps} from './scripts/arrivalMaps';
import {gardenArrival} from './scripts/gardenArrival';
import {canonBundlePlugin} from './scripts/canonBundle';
import {courtTexturesPlugin} from './scripts/courtTextures';
import {createSimulationApi} from './server/simulation-api.mjs';
import {createDreamApi} from './server/dream-api.mjs';
// Walk static imports only: reading a point on the map should never
// download the director, and opening the catalogue shouldn't require WebGL.
const entryBudget=(production:boolean):Plugin=>({
 name:'garden-entry-budget',
 apply:'build',
 generateBundle(_,files){
  const checked=new Set<string>();
  const visit=(path:string)=>{
   if(checked.has(path))return;
   checked.add(path);
   const chunk=files[path];
   if(chunk?.type!=='chunk')return;
   for(const id of Object.keys(chunk.modules)){
    if((production&&/\/config\/runtime-delivery\.json$/.test(id))||/\/(?:src\/repertory\/director\.ts|src\/panels\/SimulationPanel\.tsx|node_modules\/three\/build\/three\.[^/]+\.js)$/.test(id)){
     this.error('A static import pulled '+id+' into the home page via '+path);
    }
   }
   chunk.imports.forEach(visit);
  };
  for(const file of Object.values(files))if(file.type==='chunk'&&file.isEntry)visit(file.fileName);
 },
});

export default defineConfig(({mode,command}) => {
 const canon=command==='build'&&mode==='production'&&canonBundlePlugin(process.cwd());
 const env=loadEnv(mode,process.cwd(),'');
 const attach=(server:import('vite').ViteDevServer|import('vite').PreviewServer)=>{
  const handler=createSimulationApi(env,fetch,{corpusRoot:'public/data/corpus'}),dreams=createDreamApi(env);
  server.middlewares.use((req,res,next)=>{void dreams(req,res).then(handled=>handled||handler(req,res)).then(handled=>{if(!handled)next()}).catch(next)});
  server.httpServer?.once('close',()=>dreams.close());
 };
 return {base:'./',plugins:[react(),entryBudget(!!canon),canon,canon&&gardenArrival(),canon&&arrivalMaps(process.cwd()),canon&&firstVisitPlugin(process.cwd()),canon&&courtTexturesPlugin(process.cwd()),{name:'garden-simulation-api',configureServer:attach,configurePreviewServer:attach}],build:{manifest:true,chunkSizeWarningLimit:1200},server:{host:'127.0.0.1'}};
});
