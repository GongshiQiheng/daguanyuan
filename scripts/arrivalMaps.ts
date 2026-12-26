import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';
import type {Plugin} from 'vite';
import type {Delivery} from '../src/loading/firstDelivery';

const targets=[
  ['textures/landscape-light-low.webp',384,77],
  ['textures/ground/garden-ground.webp',640,79],
  ['textures/ground/garden-ground-zones-fast.webp',512,88],
  ['textures/vegetation/canopy-atlas-fast.webp',240,77],
] as const;
const digest=(buffer:Buffer)=>createHash('sha256').update(buffer).digest('hex');

// Only the first distant frame uses these. All high-detail and data maps
// remain unchanged. Treat the input set as part of the verified public build.
export async function bakeArrivalMaps(root:string){
  const {entries}:Delivery=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8'));
  return Promise.all(targets.map(async ([path,width,quality])=>{
    const file=readFileSync(join(root,'public',path));
    const source=entries[path];
    if(!source||source.bytes!==file.length||source.sha256!==digest(file))throw Error('Unverified garden map '+path);
    const {data,info}=await sharp(file).resize(width).webp({quality,alphaQuality:75,effort:5}).toBuffer({resolveWithObject:true});
    if(info.width!==width||info.height!==width*(path.includes('canopy')?8/5:1))throw Error('Unexpected aspect for '+path);
    return {path,source:source.sha256,sha256:digest(data),width,height:info.height,quality,bytes:data.length,url:'data:image/webp;base64,'+data.toString('base64')};
  }));
}

export function arrivalMaps(root:string):Plugin{
  return {
    name:'garden-entry-maps', apply:'build',
    async config(){
      const maps=await bakeArrivalMaps(root);
      if(maps.reduce((sum,m)=>sum+m.bytes,0)>52000)throw Error('Opening map budget exceeded');
      // Shipped inside the lazy 3D scene. The novel and map remain independent.
      return {define:{__GARDEN_PREVIEW__:'true',__GARDEN_ARRIVAL_MAPS__:JSON.stringify(maps.map(m=>m.url))}};
    },
  };
}
