import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import type {Plugin} from 'vite';
import {canonFiles} from '../src/providers/canonBundle';

const digest=(content:Uint8Array)=>createHash('sha256').update(content).digest('hex');
type Index = Record<string,{bytes:number;sha256:string}>;

export function packCanon(root:string,index:Index){
  const directory=join(realpathSync(root),'public');
  const documents=Object.entries(canonFiles).map(([name,path])=>{
    const file=join(directory,path);
    if(realpathSync(file)!==file)throw Error('Unexpected link in public canon: '+path);
    const bytes=readFileSync(file);
    if(index[path]?.bytes!==bytes.length||index[path].sha256!==digest(bytes)){
      throw Error('Run npm run delivery:prepare before bundling '+path);
    }
    return [name,JSON.parse(bytes.toString('utf8'))];
  });
  const source=Buffer.from(JSON.stringify(Object.fromEntries(documents)));
  const sha256=digest(source);
  return {source,descriptor:{path:'assets/garden-data-'+sha256.slice(0,20)+'.json',bytes:source.length,sha256}};
}

/** Named assets enter the Vite manifest used by packaging and production checks. */
export function canonBundlePlugin(root:string):Plugin{
  const index=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8'));
  const {source,descriptor}=packCanon(root,index.entries);
  return {
    name:'garden-public-canon',
    config(){return {define:{__GARDEN_CANON_BUNDLE__:JSON.stringify(descriptor)}};},
    // Start the verified data with the boot script, before any WebGL module.
    // Use the same credentials and version suffix as the managed GET.
    transformIndexHtml(){
      return [{tag:'link',attrs:{rel:'preload',as:'fetch',crossorigin:'anonymous',
        href:'./'+descriptor.path+'?v='+descriptor.sha256.slice(0,20)},injectTo:'head'}];
    },
    buildStart(){
      this.emitFile({type:'asset',name:'garden-data.json',fileName:descriptor.path,source});
    },
  };
}
