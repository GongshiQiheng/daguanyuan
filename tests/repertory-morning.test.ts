import {readFileSync} from 'node:fs';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {actorMark,stagePlan,viewAt} from '../src/repertory/director';
import {morning,morningPlan,morningScript,birdEye,chirp,perch} from '../src/repertory/morning';
import {canopy} from '../src/repertory/morningLight';
import {plumage} from '../src/repertory/BranchBird';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {stageCues,stageSample} from '../src/repertory/sound';
import {buildTimeline,momentAt} from '../src/repertory/reading';
import {isSaved} from '../src/repertory/saved';
import {readActor} from './performerFixture';

const plans=morning.beats.map(b=>morningPlan(b,false));
const [enter,listen,leaf]=plans;

describe('the original morning vignette',()=>{
  it('stays outside both the public repertoire and the simulation',()=>{
    expect(morningScript.kind).toBe('artistic');
    expect(morningScript.reviewStatus).toBe('staging_checked');
    expect(morningScript.notice).toContain('原创');
    expect(morningScript.placeId).toBe('xiaoxiangguan');
    expect(morningScript.actorId).toBe('daiyu');
    expect(morning.paragraphIds).toEqual([]);
    expect(morning.chapter).toBe(0);
    expect(isSaved(morning)).toBe(false);
    expect(morning).not.toHaveProperty('editionId');
    for(const file of ['data/canon/repertory.json','public/data/repertory.json']){
      expect(readFileSync(file,'utf8')).not.toContain(morning.id);
    }
    const timeline=buildTimeline(morning.beats);
    expect(timeline.starts).toEqual([0,6600,12400]);
    expect(timeline.duration).toBe(21600);
    expect(momentAt(morning.beats,6600).beat.id).toBe('listen');
    for(const plan of plans){
      expect(plan.beat.highlight).toBeUndefined();
      expect(plan.beat.paragraphIds).toHaveLength(0);
      expect(stagePlan(morning,plan.beat,new Set(['daiyu']),true)).toEqual(plan);
      expect(stagePlan(morning,plan.beat,new Set(),false)).toBeNull();
    }
  });

  it('keeps the actor on her mark across the cut and ties the notes to the bill',()=>{
    const at=actorMark(enter,enter.visible[0],1);
    expect(at).toMatchObject({stride:0});
    const b=actorMark(listen,listen.visible[0],0);
    for(const key of ['x','z','yaw','look','nod'] as const)expect(at[key]).toBeCloseTo(b[key],9);
    const sounds=stageCues(listen).filter(c=>c.sound==='warble');
    expect(sounds).toHaveLength(2);
    for(const c of sounds){
      expect(chirp(c.at+.017)).toBeGreaterThan(.99);
      expect(chirp(c.at+.088)).toBe(0);
    }
    const sample=stageSample('warble');
    expect(sample.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)).toBe(true);
    expect(sample.some(v=>v>.36)).toBe(true);
    expect(stageCues(leaf).filter(x=>x.sound==='page')).toHaveLength(1);
  });

  for(const high of [false,true])it('aims the two eyes at the same branch, detail '+high,()=>{
    const {root,rig}=readActor('daiyu','daiyu',high);
    const target=new Vector3(...birdEye);
    let worst=0;
    for(const t of [1,.708,.39,.791,.989,.285,.678,.837,1]){
      poseActor(rig,root,listen,listen.visible[0],t,false,actorPhase('daiyu'),null,null);
      if(t<.666)continue;
      for(const eye of [rig.leftEye,rig.rightEye]){
        const direction=eye.getWorldDirection(new Vector3());
        const ray=target.clone().sub(eye.getWorldPosition(new Vector3()));
        worst=Math.max(worst,direction.angleTo(ray));
      }
    }
    expect(worst*180/Math.PI).toBeLessThan(.15);
  });

  it('fits the chosen subject across landscape, narrow tablets and tall phones',()=>{
    const {root,rig}=readActor('daiyu'),book=new Group();
    root.add(book);
    const camera=new PerspectiveCamera(),edge:Record<string,number>={};
    function probe(key:string,p:Vector3){
      const v=p.project(camera);
      edge[key]=Math.max(edge[key]??0,Math.abs(v.x),Math.abs(v.y),v.z>1||v.z< -1?10:0);
    }
    for(const p of plans)for(let i=0;i<=60;i++){
      const t=i/60;
      poseActor(rig,root,p,p.visible[0],t,false,actorPhase('daiyu'),p===leaf?book:null,null);
      for(const lens of ['director','portrait','wide'] as const)for(const aspect of [.45,.57,.62,.736,1,1.78,2.55,3.1]){
        const v=viewAt(p,t,aspect,lens);
        camera.position.fromArray(v.eye);camera.lookAt(...v.aim);
        camera.aspect=aspect;camera.fov=v.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
        if(p===listen&&(lens==='wide'||lens==='director'&&t>=.354)){
          probe('bird',new Vector3(...birdEye));probe('perch',new Vector3(...perch));
          if(lens==='director'&&t<.582)continue;
        }
        if(p===leaf&&lens==='director'&&t>=.263&&t<.549){
          for(const x of [-.18,.18])for(const z of [-.109,.109]){
            probe('folio',book.localToWorld(new Vector3(x,.01,z)));
          }
          continue;
        }
        for(const eye of [rig.leftEye,rig.rightEye])probe('eyes',eye.getWorldPosition(new Vector3()));
        const crown=rig.leftEye.getWorldPosition(new Vector3());
        for(const x of [-.115,.115])probe('crown',crown.clone().add(new Vector3(x,.146,0)));
      }
    }
    for(const [part,v] of Object.entries(edge))expect(v,part).toBeLessThan(.96);
  });

  it('holds the bird on the twig and confines the bill to the head',()=>{
    const parts=plumage();
    for(const g of Object.values(parts)){
      g.computeBoundingBox();
      expect(g.boundingBox!.getSize(new Vector3()).length()).toBeLessThan(.21);
      expect(g.boundingBox!.getCenter(new Vector3()).length()).toBeLessThan(g===parts.body?.081:.054);
      g.dispose();
    }
    expect(parts.feet.boundingBox!.min.y).toBeLessThan(0);
    expect(parts.feet.boundingBox!.max.y).toBeGreaterThan(.042);
    expect(parts.head.boundingBox!.min.x).toBeCloseTo(-.06,2);
  });

  it('rebuilds the same one-channel bamboo shadow without an image request',()=>{
    const a=canopy(),b=canopy();
    expect(a.image.data.byteLength).toBe(384*384);
    expect(new Uint8Array(a.image.data.buffer).some(x=>x<102)).toBe(true);
    expect(Buffer.compare(Buffer.from(a.image.data.buffer),Buffer.from(b.image.data.buffer))).toBe(0);
    a.dispose();b.dispose();
  });
});
