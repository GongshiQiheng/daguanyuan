import {cachedAssetAvailable,primeGarden,savesData,versionAsset} from './assetDelivery';
import {packets,primeOverview} from '../arrival/transfer';
import {groundResources,firstCanopy} from '../scene/groundResources';

declare const __GARDEN_PREVIEW__:boolean;
export const wholeGarden='models/overview-fast.glb';
export const firstGarden='models/overview-shell-fast.glb';
export const gardenAccents='models/overview-fast-accents.glb';
let selection:Promise<string>|undefined;

// Three's TextureLoader uses <img crossorigin="anonymous">. Start the same
// requests during module loading. A fetch() here would download them twice.
function primeGardenMaps(){
 if(typeof __GARDEN_PREVIEW__!=='undefined'&&__GARDEN_PREVIEW__)return;
 if(typeof document==='undefined'||savesData())return;
 for(const path of [...groundResources(true),firstCanopy]){
  const hint=document.createElement('link');
  hint.rel='preload';
  hint.as='image';
  hint.crossOrigin='anonymous';
  hint.fetchPriority='low';
  hint.href=versionAsset(path);
  hint.onload=hint.onerror=()=>hint.remove();
  document.head.append(hint);
 }
}

// A verified copy from the previous version is as useful as both new pieces.
// Resolve once so a cache eviction cannot change the layer during a visit.
export function selectOverview(){
 if(packets){
  // Both passes use the exact shell geometry. Only the legacy route or a
  // failed packet needs GLTF, Draco or a copy in the model download queue.
  void primeOverview(packets);
  return selection??=Promise.resolve(firstGarden);
 }
 return selection??=cachedAssetAvailable(wholeGarden).then(hit=>{
  const model=hit?wholeGarden:firstGarden;
  primeGarden(model);
  primeGardenMaps();
  return model;
 });
}

type Connection = {saveData?:boolean;effectiveType?:string;downlink?:number};
export function limitBackground(connection?:Connection){
 return !!connection?.saveData||/2g|3g/.test(connection?.effectiveType??'')||
  (connection?.downlink!=null&&connection.downlink>0&&connection.downlink<3);
}
export function slowArrival(){
 const connection=(navigator as Navigator&{connection?:Connection}).connection;
 // Some browsers expose no Network Information API. Also use the measured
 // rate of this navigation. Ignore cached replies and the small HTML shell.
 return limitBackground(connection)||performance.getEntriesByType('resource').some(r=>{
  const entry=r as PerformanceResourceTiming;
  return entry.transferSize>120000&&entry.responseStart>0&&
   entry.responseEnd-entry.responseStart>entry.transferSize/240;
 });
}
