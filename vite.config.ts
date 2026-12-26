import {defineConfig,loadEnv,type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {firstVisitPlugin} from './scripts/packFirstVisit';
import {actorHeads} from './scripts/actorHeads';
import {fastArrival} from './scripts/fastArrival';
import {alternativeIndex} from './scripts/alternativeIndex';
import {gardenArrival} from './scripts/gardenArrival';
import {canonBundlePlugin} from './scripts/canonBundle';
import {courtTexturesPlugin} from './scripts/courtTextures';
import {createSimulationApi} from './server/simulation-api.mjs';
import {createDreamApi} from './server/dream-api.mjs';
// Keep the shared runtime independent of story and interface edits. If a
// renderer imports its hooks from index, every copy change also expires the
// cache for the GLTF parser, map previews and React Three Fiber.
function stableRuntime(id:string){
 if(/\/node_modules\/(?:react|react-dom|scheduler|zod)\//.test(id)||
    id.includes('commonjsHelpers.js')||id.endsWith('/node_modules/zustand/esm/vanilla.mjs'))return 'framework';
 // Keep React Three Fiber and the shared model loader together. Opening
 // a book or stage control must never import either chunk accidentally.
 if(/\/node_modules\/(?:react-reconciler|react-use-measure|suspend-react|its-fine|use-sync-external-store|@react-three\/fiber|@react-three\/drei\/core\/Gltf|zustand\/esm\/traditional)\b/.test(id)||
    /\/node_modules\/three-stdlib\/(?:_polyfill|loaders\/(?:GLTF|DRACO)Loader|libs\/MeshoptDecoder|utils\/BufferGeometryUtils)\b/.test(id))return 'renderer';
 if(/\/src\/(?:journey\/viewfinder|scene\/walkLine|navigation\/GuidedTourController)\.ts$/.test(id))return 'paths';
}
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
    if((production&&/\/config\/runtime-delivery\.json$/.test(id))||/\/(?:src\/repertory\/director\.ts|src\/panels\/SimulationPanel\.tsx|src\/simulation\/store\.ts|src\/panels\/StoryRuntime\.ts|src\/dreams\/store\.ts|node_modules\/three\/build\/three\.[^/]+\.js)$/.test(id)){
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
 return {base:'./',plugins:[react(),entryBudget(!!canon),actorHeads(process.cwd()),canon,gardenArrival(!!canon),canon&&fastArrival(process.cwd()),canon&&alternativeIndex(process.cwd()),canon&&firstVisitPlugin(process.cwd()),canon&&courtTexturesPlugin(process.cwd()),{name:'garden-simulation-api',configureServer:attach,configurePreviewServer:attach}],
  build:{manifest:true,chunkSizeWarningLimit:1200,
   rollupOptions:{output:{onlyExplicitManualChunks:true,minifyInternalExports:false,manualChunks:stableRuntime}}},
  server:{host:'127.0.0.1'}};
});
