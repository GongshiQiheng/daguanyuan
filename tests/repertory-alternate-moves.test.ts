import {readFileSync} from 'node:fs';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {altFan,altFrame,altGesture,altMark,altMood,altWindow} from '../src/repertory/alternateMoves';
import type {Repertory,Variation} from '../src/repertory/data';
import {actorMark,propState,stagePlan,viewAt,type Lens,type Performance} from '../src/repertory/director';
import {emotions} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stillPhase} from '../src/repertory/stagePhase';
import {palm,readActor} from './performerFixture';

const source:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const {variations}:{variations:Variation[]}=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const available=new Set(source.characters.filter(c=>c.modelId).map(c=>c.id));
const branches=variations.filter(v=>['original80.027.butterflies','original80.048.rhyme'].includes(v.sceneId));
const shots=branches.flatMap(v=>v.options.flatMap(o=>o.beats.map(b=>
  stagePlan(source.scenes.find(s=>s.id===v.sceneId)!,b,available,false)!)));
const shot=(id:string)=>shots.find(s=>s.beat.id===id)!;

function actor(p:Performance,id:string){
  const a=p.visible.find(person=>person.id===id)!;
  const {root,rig}=readActor(id);
  const fan=id==='baochai'&&propState(p,0).fan?new Group():null;
  if(fan)root.add(fan);
  return {rig,fan,pose:(t:number,still=false)=>{
    poseActor(rig,root,p,a,t,still,actorPhase(id),null,fan);
    return rig.head.localToWorld(new Vector3(0,.057,.01));
  }};
}

function cameraAt(p:Performance,t:number,aspect:number,lens:Lens){
  const frame=viewAt(p,t,aspect,lens);
  const camera=new PerspectiveCamera(frame.fov,aspect,.04,125);
  camera.position.fromArray(frame.eye);camera.lookAt(...frame.aim);
  camera.updateMatrixWorld();
  return camera;
}

describe('fictional window alternatives',()=>{
  it('does not replace source choreography, a different scene or a saved episode',()=>{
    const untouched:Performance[]=[];
    for(const v of branches){
      const scene=source.scenes.find(s=>s.id===v.sceneId)!;
      for(const b of scene.beats)untouched.push(stagePlan(scene,b,available,false)!);
    }
    const peek=shot('if-peek');
    untouched.push({...peek,scene:shot('if-ask').scene},{...peek,scene:{...peek.scene,id:'saved.027.butterflies'}});
    for(const p of untouched){
      const a=p.visible[0];
      expect(altWindow(p,.5)).toBeUndefined();
      expect(altFan(p,.5)).toBeUndefined();
      expect(altMood(p,a,.5)).toBeUndefined();
      expect(altMark(p,a,.5)).toBeUndefined();
      expect(altFrame(p,.5,'director',1.78)).toBeUndefined();
      expect(altGesture(p,{},a.id,.5)).toBeUndefined();
    }
  });

  it('gives each branch its own handoff positions without borrowing extra actors',()=>{
    expect(shots).toHaveLength(12);
    const joins=[
      ['if-hail','if-peek','baochai'],['if-peek','if-leave','baochai'],
      ['if-wonder','if-pause','xiaohong'],['if-wonder','if-pause','zhuier'],
      ['if-ask','if-breathe','xiangling'],['if-search','if-verse','xiangling'],
    ];
    for(const [left,right,id] of joins){
      const mark=(p:Performance,t:number)=>actorMark(p,p.visible.find(a=>a.id===id)!,t);
      const before=mark(shot(left),1),after=mark(shot(right),0);
      expect(Math.hypot(before.x-after.x,before.z-after.z,before.yaw-after.yaw)).toBeLessThan(.001);
    }
    for(const p of shots){
      expect(p.visible.some(a=>a.id==='daiyu')).toBe(false);
      expect(p.away).toEqual([]);
      for(const a of p.visible){
        const m=altMark(p,a,.4)!;
        expect(actorMark(p,a,.4)).toEqual(m);
        expect(a.slot==='inner'?m.z<0:m.z>0).toBe(true);
        const mood=altMood(p,a,.4)!;
        expect(emotions(p,a,.4)).toEqual(mood);
        expect(Object.values(mood).every(w=>w>=0&&w<=1)).toBe(true);
      }
    }
  });

  it('lifts the shutter only for the announced visit and keeps it open on departure',()=>{
    const peek=shot('if-peek');
    const half=propState(peek,1).window;
    expect(half).toBeGreaterThan(.6);expect(half).toBeLessThan(.8);
    let previous=0;
    for(let i=0;i<=60;i++){
      const t=i/60;
      for(const id of ['if-hail','if-back','if-wonder','if-pause'])expect(propState(shot(id),t).window).toBe(0);
      for(const p of shots.filter(p=>p.set==='bamboo'))expect(propState(p,t).window).toBe(1);
      expect(propState(shot('if-leave'),t).window).toBe(half);
      const current=propState(peek,t).window;
      expect(current).toBeGreaterThanOrEqual(previous);
      previous=current;
    }
  });

  it.each([false,true])('keeps the moving ring and fixed sill in reach, still=%s',still=>{
    const p=shot('if-peek'),{pose,rig}=actor(p,'xiaohong');
    let worst=0;
    for(let i=0;i<=130;i++){
      const t=.376+((i*37)%131)/1000;
      pose(t,still);
      const angle=propState(p,t).window*1.3,c=Math.cos(angle),s=Math.sin(angle);
      const ring=new Vector3(.146,2.244-1.188*c-.056*s,1.188*s-.056*c);
      worst=Math.max(worst,palm(rig,'left').distanceTo(ring),palm(rig,'right').distanceTo(new Vector3(.579,.848,-.064)));
      for(const aspect of [.46,1.78]){
        const v=ring.clone().project(cameraAt(p,t,aspect,'director'));
        expect(Math.max(Math.abs(v.x),Math.abs(v.y))).toBeLessThan(.86);
      }
    }
    expect(worst).toBeLessThan(.003);
  });

  it('keeps the fan attached while lowering it, backing up and walking away',()=>{
    for(const id of ['if-hail','if-peek','if-leave','if-back']){
      const p=shot(id),{pose,rig,fan}=actor(p,'baochai');
      const centers=[];
      for(let i=0;i<=80;i++){
        pose(i/80);
        const handle=fan!.localToWorld(new Vector3());
        expect(palm(rig,'right').distanceTo(handle)).toBeLessThan(.003);
        centers.push(fan!.localToWorld(new Vector3(0,.29,0)).y);
      }
      if(id==='if-hail'||id==='if-back')expect(centers[0]-centers[80]).toBeGreaterThan(.25);
      else expect(Math.max(...centers)).toBeLessThan(1.1);
    }
  });

  it('carries the fan inside the pavilion rails and leaves space for the rim on a phone',()=>{
    let extent=0,edge=0;
    for(const id of ['if-hail','if-back','if-leave']){
      const p=shot(id),{pose,fan}=actor(p,'baochai');
      for(let i=0;i<=90;i++){
        const t=i/90;
        pose(t);
        const camera=cameraAt(p,t,.46,'director');
        for(let j=0;j<16;j++){
          const angle=j*Math.PI/8;
          const rim=fan!.localToWorld(new Vector3(.156*Math.sin(angle),.29+.156*Math.cos(angle),0));
          extent=Math.max(extent,Math.abs(rim.x));
          edge=Math.max(edge,Math.abs(rim.project(camera).x));
        }
      }
    }
    expect(extent).toBeLessThan(2.79);
    expect(edge).toBeLessThan(.99);
  });

  it.each([.46,1.78])('frames the speaker or active listener across cuts, stills and seeks at aspect %s',aspect=>{
    const offscreen=new Set<string>();
    for(const p of shots){
      const cast=p.visible.map(a=>actor(p,a.id));
      for(let i=0;i<=61;i++){
        const still=i===61,t=still?stillPhase(p):((i*37)%61)/60;
        const heads=cast.map(c=>c.pose(t,still));
        for(const lens of ['director','wide'] as const){
          const camera=cameraAt(p,t,aspect,lens);
          for(const [j,head] of heads.entries()){
            // Baochai waits behind the paper. The insert focuses on
            // Xiaohong's hand before the reverse on the two girls.
            if(p.beat.id==='if-peek'&&(j===2&&(lens==='director'||t<.62)||j===1&&lens==='director'&&t>=.281&&t<.581))continue;
            const v=head.clone().project(camera);
            const crown=head.clone().add(new Vector3(0,.18,0)).project(camera);
            if(!(Math.abs(v.x)<.86&&Math.abs(v.y)<.8&&Math.abs(v.z)<1&&crown.y<.96))
              offscreen.add([p.id,p.visible[j].id,lens,t].join('/'));
          }
        }
      }
    }
    expect([...offscreen]).toEqual([]);
  });
});
