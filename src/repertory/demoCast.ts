/** The chapter sampler ships these six full rigs in its private model tree.
 * Other productions keep selecting LOD and period costumes as before. */
export const demoAvailable=!import.meta.env.PROD||import.meta.env.VITE_STEAM_DEMO===true;
const fullCast = new Set(['daiyu','baoyu','baochai','qingwen','xiaohong','zhuier']);
export function demoActorDetail(costumeId:string){
  return fullCast.has(costumeId);
}
