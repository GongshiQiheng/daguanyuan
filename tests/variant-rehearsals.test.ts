import {PerspectiveCamera,Raycaster,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {actorMark,viewAt,type Performance} from '../src/repertory/director';
import {emotions,flowerLot} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stillPhase} from '../src/repertory/stagePhase';
import {costume} from '../src/repertory/staging';
import {variantDialogue} from '../src/repertory/variantDialogue';
import {variantFrame,variantMark,variantMood} from '../src/repertory/variantStage';
import {palm,readActor} from './performerFixture';
import {duets,originals,rehearsalSet} from './variantFixture';

const shots=duets.flatMap(f=>f.shots);
function frame(p:Performance){
  const actors=p.visible.map(a=>({a,...readActor(a.id,costume(p.scene,p.beat.id,a.id))}));
  return (t:number,still=false)=>actors.map(({a,root,rig})=>{
    poseActor(rig,root,p,a,t,still,actorPhase(a.id),null,null);
    const head=rig.head.localToWorld(new Vector3(0,.057,.01));
    const gaze=rig.head.getWorldDirection(new Vector3());
    return {id:a.id,head,gaze,chest:rig.body.localToWorld(new Vector3(0,1.02,0)),
      left:palm(rig,'left'),right:palm(rig,'right')};
  });
}
const sample=(id:string,t:number)=>frame(shots.find(p=>p.beat.id===id)!)(t);

describe('two-person fictional exchanges',()=>{
  it('matches all eight new forks, never a book shot, a swapped cast or another chapter',()=>{
    expect(duets).toHaveLength(8);
    expect(shots).toHaveLength(48);
    expect(originals.flatMap(f=>f.shots)).toHaveLength(18);
    for(const f of originals)for(const p of [...f.source,...f.shots]){
      for(const a of p.visible)expect(variantDialogue(p,a.id)).toBeUndefined();
    }
    for(const f of duets){
      for(const p of f.source)expect(variantDialogue(p)).toBeUndefined();
      for(const branch of f.branches)for(const [i,p] of branch.entries()){
        expect(variantDialogue(p)?.slice(0,2)).toEqual(p.visible.map(a=>a.id));
        expect(variantDialogue({...p,side:'outer'})).toBeUndefined();
        expect(variantDialogue({...p,side:'inner'})).toBeUndefined();
        expect(variantDialogue(p,'unlisted')).toBeUndefined();
        expect(variantDialogue({...p,visible:[...p.visible].reverse()})).toBeUndefined();
        expect(variantDialogue({...p,scene:{...f.scene,id:'saved.'+f.scene.id}})).toBeUndefined();
        const t=stillPhase(p);
        const view=viewAt(p,t,1.78,'director');
        expect(view).toEqual(variantFrame(p,t,'director',1.78));
        for(const a of p.visible){
          expect(actorMark(p,a,t)).toEqual(variantMark(p,a,t));
          expect(emotions(p,a,t)).toEqual(variantMood(p,a,t));
          if(!i)continue;
          const previous=branch[i-1];
          const b=previous.visible.find(b=>b.id===a.id)!;
          const from=actorMark(previous,b,1),to=actorMark(p,a,0);
          expect(Math.hypot(from.x-to.x,from.z-to.z),p.id+' '+a.id).toBeLessThan(.002);
        }
      }
    }
  });

  it('carries each decision through movement and keeps the slip in Baoyu’s left hand',()=>{
    const entering=sample('if-lamp-side',0),together=sample('if-lamp-side',1);
    for(const [i,a] of together.entries()){
      expect(a.gaze.z).toBeLessThan(-.9);
      expect(a.head.z).toBeLessThan(entering[i].head.z-.34);
    }
    expect(sample('if-message-ask',.3)[0].head.x-sample('if-message-ask',0)[0].head.x).toBeGreaterThan(.36);
    expect(sample('if-quatrain-pay',.4)[0].head.y).toBeLessThan(sample('if-quatrain-pay',0)[0].head.y);
    const [liu,maid]=sample('if-hire-pair',.69);
    expect(liu.left.distanceTo(liu.right)).toBeGreaterThan(.47);
    expect(maid.right.distanceTo(maid.head)).toBeLessThan(.3);
    expect(sample('if-wind-erase',.68)[0].right.z).toBeLessThan(sample('if-wind-erase',.24)[0].right.z-.18);
    expect(sample('if-search-order',0)[0].gaze.x).toBeLessThan(-.84);
    expect(sample('if-search-order',.66)[0].gaze.x).toBeGreaterThan(.47);
    expect(sample('if-moon-blank',.76)[0].right.y).toBeLessThan(sample('if-moon-blank',.31)[0].right.y-.08);
    let grips=0;
    for(const p of shots.filter(p=>p.scene.id.endsWith('flower-lots'))){
      const pose=frame(p);
      // Include a seek backwards and the reduced-motion frame after it.
      for(const t of [...Array.from({length:41},(_,i)=>i/40),.16,stillPhase(p)]){
        const a=pose(t,t===stillPhase(p)).find(a=>a.id==='baoyu')!;
        expect(a.left.distanceTo(new Vector3(...flowerLot(p,t).point))).toBeLessThan(.003);
        grips++;
      }
    }
    expect(grips).toBe(258);
  });

  it.each(duets)('clears both sides of the scenery and the other actor in $id',async({shots})=>{
    const set=await rehearsalSet(shots[0]);
    const camera=new PerspectiveCamera(36,1,.04,125),ray=new Raycaster();
    ray.firstHitOnly=true;
    try{
      for(const p of shots){
        const pose=frame(p),cut=variantDialogue(p)![2];
        for(const t of [0,.111,.24,.37,stillPhase(p),.697,.812,.892,1]){
          const meshes=set.at(p,t),cast=pose(t,t===stillPhase(p));
          for(const lens of ['director','wide','portrait'] as const)for(const aspect of [.39,.61,1.1,1.78]){
            const f=viewAt(p,t,aspect,lens,cast[0].head);
            camera.position.fromArray(f.eye);camera.lookAt(...f.aim);
            camera.fov=f.fov;camera.aspect=aspect;
            camera.updateProjectionMatrix();camera.updateMatrixWorld();
            const pair=lens==='wide'||lens==='director'&&cut!=='reverse'&&cut!=='across';
            for(const [i,a] of cast.entries()){
              if(i&&!pair)continue;
              const where=[p.id,a.id,lens,aspect,t].join(' ');
              const {head}=a,peer=cast[1-i];
              const centre=head.clone().project(camera),top=head.clone().add(new Vector3(0,.176,0));
              if(Math.abs(centre.x)>.83||Math.abs(centre.y)>.81||Math.abs(centre.z)>1||top.clone().project(camera).y>.965)
                throw Error('Face outside frame '+where);
              const clear=(pt:Vector3)=>{
                ray.set(camera.position,pt.clone().sub(camera.position).normalize());
                ray.near=.04;ray.far=camera.position.distanceTo(pt)-.04;
                const hit=ray.intersectObjects(meshes,false)[0];
                if(hit)throw Error('Obstruction '+hit.object.name+' '+where);
              };
              clear(top);
              for(const x of [-.082,.082])clear(head.clone().add(new Vector3(x,0,.061)));
              clear(head);
              // Unlike a direct set hit, a second performer's profile can
              // pass in front of a cheek during the turn through the gate.
              for(const [point,r] of [[peer.head,.211],[peer.chest,.285],[peer.left,.102],[peer.right,.102]] as const){
                if(point.distanceTo(camera.position)<ray.far&&ray.ray.distanceToPoint(point)<r)
                  throw Error('Other actor blocks the face '+where);
              }
              if(lens==='director')for(const hand of [a.left,a.right]){
                if(hand.y<1)continue; // A lowered hand may be behind the desk.
                clear(hand);
                const v=hand.clone().project(camera);
                if(Math.abs(v.x)>.94||Math.abs(v.y)>.89)throw Error('Gesture outside frame '+where);
              }
            }
          }
        }
      }
    }finally{set.dispose();}
  },10000);
});
