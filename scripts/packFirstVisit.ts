import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {Plugin} from 'vite';
import {deliveryScope,fullIndexPath,type AssetIndex,type Delivery,type SharedMap} from '../src/loading/firstDelivery.ts';

export function splitDelivery({revision,entries}:Delivery){
  const home:Delivery={revision,entries:{}},cast:AssetIndex={},maps:SharedMap[]=[];
  for(const [path,entry] of Object.entries(entries)){
    switch(deliveryScope(path)){
      case 'archive':break;
      case 'entry':home.entries[path]=entry;break;
      case 'cast':cast[path]=entry;break;
      case 'maps':{
        const ext=path.endsWith('.png')?'png':'jpg';
        if(path!=='textures/shared/'+entry.sha256+'.'+ext)
          throw Error('Mismatched content-addressed garden texture: '+path);
        maps.push([entry.sha256,entry.bytes,ext]);
      }
    }
  }
  return {home,cast,maps};
}

export function packFirstVisit(root:string){
  const index=readFileSync(join(root,'config/runtime-delivery.json'));
  if(!index.equals(readFileSync(join(root,'public',fullIndexPath))))
    throw Error('Run npm run delivery:prepare before bundling '+fullIndexPath);
  const result=splitDelivery(JSON.parse(index.toString('utf8')));
  result.home.entries[fullIndexPath]={bytes:index.length,sha256:createHash('sha256').update(index).digest('hex')};
  return result;
}

// Keep each table beside the first module that needs it. Only a legacy
// consumer needs the full public index, pinned to this exact build above.
export function firstVisitPlugin(root:string):Plugin{
  const {home,cast,maps}=packFirstVisit(root);
  return {
    name:'garden-first-visit',
    apply:'build',
    config(){return {define:{
      __GARDEN_SPLIT__:'true',
      __GARDEN_OPENING_INDEX__:JSON.stringify(home),
      __GARDEN_CAST_INDEX__:JSON.stringify(cast),
      __GARDEN_SHARED_MAPS__:JSON.stringify(maps),
    }};},
  };
}
