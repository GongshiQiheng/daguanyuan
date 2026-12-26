import {Group,Mesh} from 'three';
import {expect} from 'vitest';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import {finishActor} from '../src/repertory/actorFinish';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import type {Repertory} from '../src/repertory/data';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {rigOf} from '../src/repertory/rig';
import {stagePlan,type Performance} from '../src/repertory/stagePlan';
import {viewResources} from '../src/repertory/viewResources';
import {readModel,surface} from './siteActorFixture';

const book={...catalogue,fiction} as Repertory;
export const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
export function shot(beat:string,episode='026.closed-door'){
  const s=book.scenes.find(s=>s.id==='original80.'+episode)!;
  const choices=book.fiction!.variations.find(f=>f.sceneId===s.id)?.options.flatMap(o=>o.beats)??[];
  return stagePlan(s,[...s.beats,...choices].find(b=>b.id===beat)!,available,false)!;
}

export async function actor(id:string,gate=true){
  const model=cloneActorRig(await readModel(id+'-low')),root=new Group();
  root.add(model);
  const view=viewResources();
  view.prepare(model);
  const finish=finishActor(model,id),rig=rigOf(model,id);
  if(gate)fitPairCostume(model,id);
  const part=(name:string)=>surface(model.getObjectByName(id+'_'+name) as Mesh);
  const left=part('leftHand'),right=part('rightHand');
  const sleeve=part('left_continuousSleeve'),other=part('right_continuousSleeve');
  const face=part('face'),coat=part('body_Woven_silk');
  const hands=[left,right,sleeve,other];
  const value=(key:string)=>{
    const m=rig.face as Mesh;
    return m.morphTargetInfluences![m.morphTargetDictionary![key]];
  };
  return {
    left,right,sleeve,face,coat,hands,rig,value,
    pose(p:Performance,t:number,garden=false,still=false){
      const a=p.visible.find(q=>q.id===id)!;
      poseActor(rig,root,p,a,t,still,actorPhase(id),null,null,garden?0:undefined);
      finish.update(t*p.beat.durationMs*.001,still);
      root.updateMatrixWorld(true);
    },
    sample(p:Performance,t:number,garden=false){
      this.pose(p,t,garden);
      for(const item of hands)item.pose();
      const message=p.id+'/'+id+' '+t;
      expect(left.touches(right.g),message+' fingers').toBe(false);
      expect(sleeve.touches(right.g)||other.touches(left.g),message+' opposite sleeve').toBe(false);
      expect(sleeve.touches(other.g),message+' cuffs').toBe(false);
    },
    dispose(){finish.dispose();view.dispose();disposeActorRig(model)},
  };
}
