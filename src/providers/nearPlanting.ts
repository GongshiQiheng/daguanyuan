import {restoreBeds,unpackBeds,type OpeningManifest,type PackedBeds} from '../data/planting';
import type {Manifest} from '../data/types';
import {throwIfAborted} from '../loading/abort';
import {deliveryEntries} from '../loading/assetDelivery';
import {canonBundle,canonFiles} from './canonBundle';
import {fetchJson} from './fetchJson';

// Register before the first GET so both the compact file and the original
// public manifest use the same checked transport, cache and cancellation.
const planting=canonBundle?.planting;
if(planting)deliveryEntries[planting.path]=planting;
const completed=new WeakMap<Manifest,Manifest>();

export function readyPlanting(manifest:OpeningManifest){
  return manifest.plantingIndex?completed.get(manifest):manifest;
}
export async function loadPlanting(manifest:OpeningManifest,signal:AbortSignal){
  throwIfAborted(signal);
  const ready=readyPlanting(manifest);
  if(ready)return ready;
  let full:Manifest|undefined;
  if(planting){
    try{
      const packed=await fetchJson<PackedBeds>(import.meta.env.BASE_URL+planting.path,signal);
      throwIfAborted(signal);
      full=restoreBeds(manifest,unpackBeds(packed));
    }
    catch{throwIfAborted(signal);}
  }
  if(!full){
    const fallback=await fetchJson<Manifest>(import.meta.env.BASE_URL+canonFiles.manifest,signal);
    full=restoreBeds(manifest,fallback);
  }
  throwIfAborted(signal);
  completed.set(manifest,full);
  return full;
}
