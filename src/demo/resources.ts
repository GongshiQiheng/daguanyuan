// Fixed offline cast. These objects are shared by all angles and all
// save slots for the lifetime of the single desktop WebGL renderer.
export const actorURL=(id:string)=>'./models/characters-stream/'+id+'.glb';
export const setURL=(id:string)=>'./models/playhouses/'+id+'.glb';
export function useStageResource(){ /* The six roles and three sets never stream from the site. */ }
