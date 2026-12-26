import {createServer} from 'node:http';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createSite} from './server/static-site.mjs';
import {createSimulationApi} from './server/simulation-api.mjs';
import {createDreamApi} from './server/dream-api.mjs';
if(existsSync('.env')&&process.loadEnvFile)process.loadEnvFile('.env');
const simulationApi=createSimulationApi(process.env,fetch,{corpusRoot:resolve(process.env.STATIC_ROOT||'dist','data/corpus')});
const root=resolve(process.env.STATIC_ROOT||'dist');
const dreamApi=createDreamApi(process.env,fetch,{publicRoot:root});
const site=await createSite(root);
const httpServer=createServer(async(req,res)=>{
 try {
  if(site.probe(req,res))return;
  if(await dreamApi(req,res))return;
  if(await simulationApi(req,res))return;
  await site.serve(req,res);
 } catch {
  if(res.destroyed||res.writableEnded)return;
  if(res.headersSent){res.destroy();return;}
  res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
  res.end('暂时无法打开，请稍后重试。');
 }
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Daguanyuan static server ready'));

process.once("SIGTERM", async () => {
  const deadline = setTimeout(() => process.exit(0), 10000); deadline.unref();
  await dreamApi.close(); httpServer.close(() => process.exit(0));
});
