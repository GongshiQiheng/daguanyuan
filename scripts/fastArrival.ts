import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import {ShapeGeometry} from 'three';
import {waterShape} from '../src/scene/waterGeometry';
import type {Plugin} from 'vite';
import {bakeArrivalMaps} from './arrivalMaps';
import {packGardenZone,packPavilion,packPavilionRoof} from './packGardenZones';
import {packGardenGeometry} from './packGardenGeometry';
import type {Delivery} from '../src/loading/firstDelivery';
import type {Manifest} from '../src/data/types';
import type {GuideData,OverviewFiles} from '../src/arrival/transfer';

const digest=(b:Uint8Array)=>createHash('sha256').update(b).digest();
export function sceneData(m:Manifest,canopy:string):GuideData{
  // Use the same triangulation and Blender XY → WebGL XZ rotation, including
  // every dry island. No second, hand-traced contour in the preview.
  const lake=new ShapeGeometry(waterShape(m.lake)).rotateX(-Math.PI/2);
  const edge=lake.getAttribute('position'),shore:number[]=[];
  for(let i=0;i<edge.count;i++)shore.push(edge.getX(i),edge.getZ(i));
  const faces=Array.from(lake.getIndex()!.array);
  lake.dispose();
  const tenth=(n:number)=>Math.round(n*10);
  return {
    canopy,faces,shore,
    places:m.places.map(p=>[p.id,p.name,...p.position,p.boundingBox.min,p.boundingBox.max]),
    trees:(m.vegetation??[]).flatMap(p=>[...p.position.map(tenth),tenth(p.scale[0]),tenth(p.scale[1]),Math.round(p.rotation*2/Math.PI),p.species??0]),
  };
}

export async function packArrival(root:string){
  const files:{name:string;fileName:string;source:Uint8Array}[]=[];
  function asset(name:string,ext:string,source:Uint8Array){
    const hash=digest(source);
    const fileName='assets/'+name+'-'+hash.toString('hex').slice(0,20)+'.'+ext;
    files.push({name:name+'.'+ext,fileName,source});
    return {url:'./'+fileName,bytes:source.length,integrity:'sha256-'+hash.toString('base64')};
  }
  const {entries}:Delivery=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8'));
  function verified(name:string){
    const source=readFileSync(join(root,'public',name));
    if(entries[name]?.sha256!==digest(source).toString('hex'))throw Error('Unverified opening asset '+name);
    return source;
  }
  const [{shape,finish},maps]=await Promise.all([
    packGardenGeometry(verified('models/overview-shell-fast.glb')),bakeArrivalMaps(root),
  ]);
  if(maps.reduce((sum,m)=>sum+m.bytes,0)>52000)throw Error('Opening map budget exceeded');
  const zones:Record<string,{path:string;bytes:number;sha256:string}>={};
  for(const key of Object.keys(entries)){
    const match=key.match(/^models\/sunwen-fast\/([a-z_]+)\.glb$/)??
      key.match(/^models\/(overview-fast-accents|sunwen-architecture-fast|sunwen-landscape-fast|urban-context)\.glb$/);
    if(!match)continue;
    const zone=await packGardenZone(verified(key));
    const {url,bytes}=asset('garden-zone-'+match[1],'bin',zone);
    zones[key]={path:url.slice(2),bytes,sha256:digest(zone).toString('hex')};
  }
  for(const [path,key,pack] of [
    ['models/places/fast/daguanlou.glb','pavilion',packPavilion],
    ['models/places-low/fast/daguanlou-finish.glb','pavilion-roof',packPavilionRoof],
  ] as const){
    const packed=await pack(verified(path));
    const assetPath=asset('garden-zone-'+key,'bin',packed);
    zones[path]={path:assetPath.url.slice(2),bytes:assetPath.bytes,sha256:digest(packed).toString('hex')};
  }
  const packets:OverviewFiles={shape:asset('garden-shape','bin',shape),finish:asset('garden-finish','bin',finish)};
  const canopy=asset('garden-canopy','webp',Buffer.from(maps[3].url.split(',')[1],'base64')).url;
  const data=sceneData(JSON.parse(verified('scene-manifest.json').toString('utf8')),canopy);
  const definitions={__GARDEN_PACKETS__:JSON.stringify(packets)};
  // No React, Three, dynamic dependencies, credentials or inline executable
  // content. Keep this projection independent of the application graph.
  const script=await build({entryPoints:[join(root,'src/arrival/start.ts')],write:false,bundle:true,
    format:'iife',target:'es2020',minify:true,charset:'utf8',define:{...definitions,__GARDEN_GUIDE__:JSON.stringify(data)}});
  const guide=asset('garden-guide','js',script.outputFiles[0].contents);
  const start=await build({entryPoints:[join(root,'src/arrival/firstRequest.ts')],write:false,bundle:true,
    format:'iife',target:'es2020',minify:true,define:{__GARDEN_OPEN__:JSON.stringify({guide,shape:packets.shape,canopy})}});
  const inline=start.outputFiles[0].text.trim();
  if(inline.includes('<')||inline.length>2300)throw Error('Unexpected garden bootstrap');
  const define={...definitions,__GARDEN_ZONES__:JSON.stringify(zones),__GARDEN_PREVIEW__:'true',
    __GARDEN_ARRIVAL_MAPS__:JSON.stringify([...maps.slice(0,3).map(m=>m.url),canopy])};
  return {guide,files,define,inline};
}

export function fastArrival(root:string):Plugin{
  let bundle:Awaited<ReturnType<typeof packArrival>>;
  return {
    name:'garden-progressive-opening',apply:'build',
    async config(){
      bundle=await packArrival(root);
      return {define:bundle.define};
    },
    buildStart(){for(const file of bundle.files)this.emitFile({type:'asset',...file})},
    transformIndexHtml:{order:'post',handler(){
      return [{tag:'script',attrs:{id:'garden-request'},children:bundle.inline,injectTo:'head'}];
    }},
  };
}
