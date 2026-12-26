export type Entry={bytes:number;sha256:string};
export type AssetIndex=Record<string,Entry>;
export type Delivery={revision:string;entries:AssetIndex};
export type SharedMap=[string,number,'jpg'|'png'];
export const fullIndexPath='asset-index.json';

// The online viewer uses characters-stream. Original authoring models and
// provenance files stay in the full public index, not the opening script.
// Keep portrait thumbnails and any new, unclassified file in the first tier.
export function deliveryScope(path:string){
  if(/^(?:models|textures)\/characters\//.test(path)||/^textures\/.+\.json$/.test(path))return 'archive';
  if(/^models\/(?:characters-stream|playhouses(?:\/court)?)\/[\w-]+\.glb$/.test(path)||
      path.startsWith('textures/characters-shared/'))return 'cast';
  if(/^textures\/shared\/[0-9a-f]{64}\.(?:jpg|png)$/.test(path))return 'maps';
  return 'entry';
}

export function restoreMaps(target:AssetIndex,maps:SharedMap[]){
  for(const [sha256,bytes,ext] of maps)target['textures/shared/'+sha256+'.'+ext]={sha256,bytes};
}

// Only an explicit request outside the normal viewer graph can get here.
// In particular, a future new consumer must not silently bypass verification
// just because it ran before the relevant model module was registered.
export function deferredIndex(revision:string,entries:AssetIndex,read:()=>Promise<Response>){
  let pending:Promise<void>|undefined;
  async function load(){
    const response=await read();
    if(!response.ok)throw Error('资源清单未载入，请刷新页面重试。');
    const index:Delivery=await response.json();
    if(index.revision!==revision)throw Error('资源版本已更新，请刷新页面。');
    Object.assign(entries,index.entries);
  }
  return async(path:string)=>{
    pending??=load().catch(error=>{pending=undefined;throw error;});
    await pending;
    return Object.hasOwn(entries,path);
  };
}
