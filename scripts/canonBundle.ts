import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import type {Plugin} from 'vite';
import {canonFiles} from '../src/providers/canonBundle';
import type {CanonData} from '../src/data/types';
import {atlasPines} from '../src/data/atlas';
import {restoreBeds,unpackBeds,type NearBeds,type OpeningManifest,type PackedBeds} from '../src/data/planting';
import {seasonalPlants} from '../src/scene/seasonPlanting';

const digest=(content:Uint8Array)=>createHash('sha256').update(content).digest('hex');
type Index = Record<string,{bytes:number;sha256:string}>;

function readDocuments(root:string,index:Index):CanonData{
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
  return Object.fromEntries(documents);
}

function asset(name:string,body:unknown){
  const source=Buffer.from(JSON.stringify(body));
  const sha256=digest(source);
  return {source,descriptor:{path:'assets/'+name+'-'+sha256.slice(0,20)+'.json',bytes:source.length,sha256}};
}

export function packCanon(root:string,index:Index){
  return asset('garden-data',readDocuments(root,index));
}

function packBeds({groundCover,understory,sunwenPlanting}:NearBeds):PackedBeds{
  function columns(rows:NearBeds['groundCover']){
    function values(get:(row:typeof rows[number])=>number){
      const raw=rows.map(get);
      for(const unit of [1,10,100,1000,10000,100000]){
        const ints=raw.map(value=>Math.round(value*unit));
        if(ints.every((n,i)=>Number.isSafeInteger(n)&&n/unit===raw[i]))return [unit,...ints];
      }
      return [1,...raw];
    }
    return {x:values(p=>p.position[0]),y:values(p=>p.position[1]),z:values(p=>p.position[2]),
      scale:values(p=>p.scale),rotation:values(p=>p.rotation)};
  }
  return {
    version:1,groundCover:columns(groundCover),
    understory:{...columns(understory),species:understory.map(p=>p.species),placeId:understory.map(p=>p.placeId??null)},
    sunwenPlanting:{...columns(sunwenPlanting),kind:sunwenPlanting.map(p=>p.kind),placeId:sunwenPlanting.map(p=>p.placeId??null)},
  };
}

/** Verify all eight source files before deriving any view. Keep the tree
 * canopy, exact atlas points and every seasonal anchor in the first GET. */
export function packOpeningCanon(root:string,index:Index){
  const data=readDocuments(root,index);
  const {groundCover,understory,sunwenPlanting,...base}=data.manifest;
  if(!groundCover||!understory||!sunwenPlanting)throw Error('Incomplete planting in scene-manifest.json');
  const beds={groundCover,understory,sunwenPlanting};
  const manifest:OpeningManifest={...base,plantingIndex:{
    counts:{groundCover:groundCover.length,understory:understory.length,sunwenPlanting:sunwenPlanting.length},
    atlas:atlasPines(data.manifest),
    seasons:{
      spring:seasonalPlants(data.manifest,'spring'),
      autumn:seasonalPlants(data.manifest,'autumn'),
      winter:seasonalPlants(data.manifest,'winter'),
    },
  }};
  const planting=asset('garden-beds',packBeds(beds));
  const restored=unpackBeds(JSON.parse(planting.source.toString('utf8')));
  if(!isDeepStrictEqual(restoreBeds(manifest,restored),data.manifest))throw Error('Lossy garden planting split');
  const {source,descriptor}=asset('garden-data',{...data,manifest});
  return {source,descriptor:{...descriptor,planting:planting.descriptor},planting};
}

/** Named assets enter the Vite manifest used by packaging and production checks. */
export function canonBundlePlugin(root:string):Plugin{
  const index=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8'));
  const {source,descriptor,planting}=packOpeningCanon(root,index.entries);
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
      this.emitFile({type:'asset',name:'garden-beds.json',fileName:planting.descriptor.path,source:planting.source});
    },
  };
}
