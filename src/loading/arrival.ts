import {cachedAssetAvailable} from './assetDelivery';

export const wholeGarden='models/overview-fast.glb';
export const firstGarden='models/overview-shell-fast.glb';
export const gardenAccents='models/overview-fast-accents.glb';
let selection:Promise<string>|undefined;

// A verified copy from the previous version is as useful as both new pieces.
// Resolve once so a cache eviction cannot change the layer during a visit.
export function selectOverview(){
 return selection??=cachedAssetAvailable(wholeGarden).then(hit=>hit?wholeGarden:firstGarden);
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
