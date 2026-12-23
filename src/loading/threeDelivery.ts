import type {GLTFLoader} from 'three-stdlib';
import {ActorLoads,shareActorImages} from './actorImages';
import {configureBaseLoader,deliveryLoader} from './modelDelivery';

export function configureModelLoader(loader:GLTFLoader){
  configureBaseLoader(loader,shareActorImages);
}

// Add the shared costume image pool to the same Drei loader only when the
// first performance, daily visit or simulation actually needs people.
export const actorLoads=new ActorLoads();
const loader=deliveryLoader();
configureModelLoader(loader);
actorLoads.track(loader);
