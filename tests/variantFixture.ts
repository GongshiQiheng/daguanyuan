import {readFileSync} from 'node:fs';
import {Mesh} from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import type {Repertory,Variation} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const {variations}:{variations:Variation[]}=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));

// Derive the cast and cues from the published data, independently of the
// choreography table. The three window and door scenes have their own tests.
const staged=variations.map(f=>{
  const scene=data.scenes.find(s=>s.id===f.sceneId)!;
  const source=scene.beats.map(b=>stagePlan(scene,b,available,false)!);
  const branches=f.options.map(o=>o.beats.map(b=>stagePlan(scene,b,available,false)!));
  return {id:f.sceneId,scene,source,branches,shots:branches.flat()};
});
const isDuet=({shots}:typeof staged[number])=>shots[0].beat.actors.every(a=>['left','center','right'].includes(a.slot));
export const duets=staged.filter(isDuet);
export const originals=staged.filter(f=>!isDuet(f));

export async function rehearsalSet(p:Performance){
  const set=await readSet(p.set);
  const versions=new Map<Mesh,number>();
  const surfaces:Mesh[]=[];
  return {
    dispose:set.dispose,
    at(score:Performance,t:number){
      set.pose(score,t);set.root.updateMatrixWorld(true);
      surfaces.length=0;
      set.root.traverseVisible(o=>{
        if(!(o instanceof Mesh))return;
        const g=o.geometry,version=g.attributes.position.version;
        if(!versions.has(o)){
          g.boundsTree=new MeshBVH(g);
          o.raycast=acceleratedRaycast;
        }else if(versions.get(o)!==version)g.boundsTree.refit();
        versions.set(o,version);
        surfaces.push(o);
      });
      return surfaces;
    },
  };
}
