import {isPulse} from '../src/repertory/pulse';
import {stillPhase} from '../src/repertory/stagePhase';
import {readFileSync} from 'node:fs';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {angleFor} from '../src/repertory/blocking';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt,type Performance,type Frame} from '../src/repertory/director';
import {holdsVolume} from '../src/repertory/movement';
import {portraitJoint,tracksPortrait} from '../src/repertory/portraitFraming';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const variants=new Map<string,ReturnType<typeof readActor>>();
function playback(p:Performance){
  const scene=new Group();
  const cast=p.visible.map(a=>{
    const look=costume(p.scene,p.beat.id,a.id);
    if(!variants.has(look))variants.set(look,readActor(a.id,look));
    const {root,rig}=variants.get(look)!;
    root.name='player-'+a.id;
    scene.add(root);
    const head=portraitJoint(scene,a.id)!;
    const book=holdsVolume(p,a)?new Group():null;
    const phase=actorPhase(a.id);
    return (t:number,still:boolean)=>{
      poseActor(rig,root,p,a,t,still,phase,book,null);
      return {head:head.localToWorld(new Vector3(0,.057,.01)),normal:head.getWorldDirection(new Vector3())};
    };
  });
  return (t:number,still=false)=>cast.map(update=>update(t,still));
}
function lens(frame:Frame,aspect:number){
  const camera=new PerspectiveCamera(frame.fov,aspect,.04,125);
  camera.position.fromArray(frame.eye);camera.lookAt(...frame.aim);
  camera.updateMatrixWorld();
  return camera;
}
function shot(id:string){
  const [code,beat]=id.split('/');
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,false)!;
}

describe('portrait framing on the posed, streamed cast',()=>{
  it.each([1.78,.53])('keeps a face in every available portrait at aspect %s',aspect=>{
    const failures=new Set<string>();
    let count=0;
    for(const scene of data.scenes)for(const beat of scene.beats){
      const p=stagePlan(scene,beat,available,aspect<1);
      // 051 labels this control 手部. Its deliberately hidden faces and visible wrist
      // are checked against the posed gauze in repertory-sightlines.test.ts.
      if(!p||isPulse(p.id)||['gate','pavilion','bamboo'].includes(p.set))continue;
      const pose=playback(p);
      count++;
      for(const sample of [0,.21,.43,.55,.66,.81,1,null]){
        const phase=sample??stillPhase(p);
        const cast=pose(phase,sample===null);
        const tracking=tracksPortrait(p,angleFor(p,phase,'portrait',aspect));
        const camera=lens(viewAt(p,phase,aspect,'portrait',cast[0].head),aspect);
        // A hand-authored reverse shot can foreground the listener.
        const candidates=tracking?[cast[0]]:cast;
        const visible=candidates.some(({head,normal})=>{
          const center=head.clone().project(camera);
          const crown=head.clone().add(new Vector3(0,.18,0)).project(camera);
          const facing=normal.dot(camera.position.clone().sub(head).normalize());
          return Math.abs(center.z)<1&&Math.abs(center.x)<.75&&Math.abs(center.y)<.72&&
            crown.y<.96&&crown.y-center.y>.11&&(!tracking||facing>-.09);
        });
        if(!visible)failures.add(p.id+' @ '+phase);
      }
    }
    expect(count).toBeGreaterThan(290);
    expect([...failures]).toEqual([]);
  });

  it.each(['030.revisit/trace','030.revisit/palm','030.revisit/rain','066.revisit/salute',
    '092.revisit/moment','113.revisit/moment','119.revisit/moment'])('frames %s on first render and after a seek',id=>{
    const p=shot(id),pose=playback(p);
    const target=(t:number)=>pose(t)[0].head;
    const head=target(.55),frame=viewAt(p,.55,1.78,'portrait',head);
    for(const t of [.55,.07,.935,.44,.55]){
      const joint=target(t);
      for(const anchor of [undefined,joint]){
        const camera=lens(viewAt(p,t,1.78,'portrait',anchor),1.78);
        const v=joint.clone().project(camera);
        expect(Math.max(Math.abs(v.x),Math.abs(v.y))).toBeLessThan(.68);
      }
    }
    expect(viewAt(p,.55,1.78,'portrait',target(.55))).toEqual(frame);
  });

  it('moves with the head without following small tremors or altering other lenses',()=>{
    const p=shot('092.revisit/moment');
    const head=playback(p)(.55)[0].head;
    const moved=head.clone().add(new Vector3(.18,-.23,.12));
    const frame=viewAt(p,.55,1.78,'portrait',head);
    const change=viewAt(p,.55,1.78,'portrait',moved);
    expect(frame.aim[1]-change.aim[1]).toBeGreaterThan(.14);
    const resting=viewAt(p,.55,1.78,'portrait');
    expect(viewAt(p,.55,1.78,'portrait',{x:resting.aim[0],y:.91,z:resting.aim[2]})).toEqual(resting);
    for(const mode of ['director','wide'] as const){
      expect(viewAt(p,.55,1.78,mode,moved)).toEqual(viewAt(p,.55,1.78,mode));
    }
  });
});
