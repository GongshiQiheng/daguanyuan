import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt} from '../src/repertory/director';
import {mirrorAt} from '../src/repertory/chamberActions';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {stagePhase} from '../src/repertory/stagePhase';
import {cageAt,jadeAt,looseItem,traced} from '../src/repertory/stageActions';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,beat:string){
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,false)!;
}

describe('reduced motion uses a single stage time',()=>{
  it('keeps the chosen moment on a seek without changing the playback clock',()=>{
    const clock={current:.196},score=shot('012.revisit','moment');
    const frozen=stagePhase(score,clock,true);
    expect(mirrorAt(frozen.current).lower).toBe(0);
    expect(clock.current).toBe(.196);
    clock.current=.867;
    expect(stagePhase(score,clock,true).current).toBe(frozen.current);
    expect(stagePhase(score,clock,false)).toBe(clock);
    expect(stagePhase(score,clock,false).current).toBe(.867);
  });

  it.each([
    ['012.revisit','moment','jiarui'],
    ['030.revisit','trace','lingguan'],
    ['036.revisit','rise','jiaqiang'],
    ['036.revisit','release','jiaqiang'],
  ])('holds the visible prop in the delivered right hand for %s / %s',(code,beat,id)=>{
    const p=shot(code,beat),a=p.visible.find(a=>a.id===id)!;
    const {root,rig}=readActor(id,costume(p.scene,beat,id));
    const t=stagePhase(p,{current:0},true).current;
    poseActor(rig,root,p,a,t,true,actorPhase(id),null,null);
    const grip=id==='jiarui'?mirrorAt(t).hand:id==='lingguan'?traced(p,t).hand:cageAt(p,t).handle;
    const point=new Vector3(...grip);
    expect(palm(rig,'right').distanceTo(point)).toBeLessThan(.003);
    for(const aspect of [1.78,.53]){
      const frame=viewAt(p,t,aspect,'director');
      const camera=new PerspectiveCamera(frame.fov,aspect,.04,125);
      camera.position.fromArray(frame.eye);camera.lookAt(...frame.aim);camera.updateMatrixWorld();
      const v=point.clone().project(camera);
      expect(Math.abs(v.z)).toBeLessThan(1);
      expect(Math.max(Math.abs(v.x),Math.abs(v.y))).toBeLessThan(.91);
    }
  });

  it('shows the airborne jade, mirror face, partly written character and departing bird',()=>{
    const time=(code:string,beat:string)=>{
      const p=shot(code,beat);
      return {p,t:stagePhase(p,{current:.99},true).current};
    };
    const jade=time('003.first-meeting','throw-jade');
    const {air}=jadeAt(jade.p,jade.t);
    expect(air).toBeGreaterThan(.2);expect(air).toBeLessThan(.8);
    expect(mirrorAt(time('012.revisit','moment').t)).toMatchObject({lower:0,turn:0});
    const rose=time('030.revisit','trace');
    expect(traced(rose.p,rose.t).n).toBeGreaterThan(12);
    expect(traced(rose.p,rose.t).n).toBeLessThan(18);
    const bird=time('036.revisit','release');
    const {flight}=cageAt(bird.p,bird.t);
    expect(flight).toBeGreaterThan(.3);expect(flight).toBeLessThan(.7);
  });

  it.each([['015.revisit','moment'],['028.exchange','sashes']])(
    'shows both hands on the exchange in %s / %s',(code,beat)=>{
      const p=shot(code,beat);
      const t=stagePhase(p,{current:0},true).current;
      expect(looseItem(p,t)).toMatchObject({giving:1,taking:1});
    });
});
