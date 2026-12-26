import {useLoader} from '@react-three/fiber';
import {firstGround,openingTrees,CanopyLoader} from './arrivalMaps';
import {groundResources,pondResources} from './groundResources';
import {useGLTF,useTexture} from '@react-three/drei';
import {deliveryEntries} from '../loading/assetDelivery';
/** Clear only loader error/decoded caches; retain validated disk downloads and local saves. */
export function resetSceneLoads(){
 const base=import.meta.env.BASE_URL;
 for(const path of Object.keys(deliveryEntries)){
  if(path.endsWith('.glb'))useGLTF.clear(base+path);
  else if(/\.(jpg|png|webp|hdr)$/.test(path))useTexture.clear(base+path);
 }
 useGLTF.clear(['iris','peony','lotus','chrysanthemum','orchid'].map(name=>base+`models/vegetation/${name}.glb`));
 useGLTF.clear([0,1].map(i=>base+`models/vegetation/fern-${i}.glb`));
 for(const coarser of [true,false])useTexture.clear(groundResources(coarser));
 useTexture.clear(firstGround);
 useLoader.clear(CanopyLoader,openingTrees);
 for(const suffix of ['', '-low', '-fast'])useLoader.clear(CanopyLoader,base+`textures/vegetation/canopy-atlas${suffix}.webp`);
 useTexture.clear(pondResources);
}
