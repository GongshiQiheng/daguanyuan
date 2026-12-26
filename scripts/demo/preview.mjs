import {preview} from 'vite';
import {resolve} from 'node:path';
const server=await preview({configFile:false,envDir:false,publicDir:false,root:resolve('src/demo'),build:{outDir:resolve('.demo-dist')},
  preview:{host:'127.0.0.1',port:Number(process.env.DEMO_PORT||4198),strictPort:true}});
server.printUrls();
