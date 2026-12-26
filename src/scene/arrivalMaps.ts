import {firstCanopy,groundResources} from './groundResources';

declare const __GARDEN_ARRIVAL_MAPS__:string[];
const maps=typeof __GARDEN_ARRIVAL_MAPS__!=='undefined'?__GARDEN_ARRIVAL_MAPS__:undefined;
export const hasArrivalMaps=!!maps;
export const firstGround=maps?.slice(0,3)??groundResources(true);
export const openingTrees=maps?.[3]??firstCanopy;
