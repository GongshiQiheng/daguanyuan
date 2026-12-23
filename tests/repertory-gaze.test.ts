import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,Group,MathUtils,Matrix4,Triangle,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {eligible} from '../server/ensemble.mjs';
import {actorMark,stagePlan,type Performance} from '../src/repertory/director';
import {brushHold,brushTip,handover,holdsVolume} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import type {Repertory,RepertoryBeat} from '../src/repertory/data';
import type {SavedStage} from '../src/repertory/saved';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const cast=['baoyu','daiyu','baochai','wangxifeng',...eligible.map(c=>c.id)];
function shot(code:string){
  const [name,beat='moment']=code.split('/');
  const scene=data.scenes.find(s=>s.id.endsWith('.'+name))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,ids,false)!;
}
function saved(id:string,cue:'read'|'write'){
  const beat:RepertoryBeat={id:'cue-1',durationMs:7000,text:'',direction:'',paragraphIds:[],
    voices:[],observations:[],actors:[{id,cue,slot:'center'}]};
  const place={location:'',placeId:cue==='read'?'yihongyuan':'qiushuangzhai'};
  const scene:SavedStage={...data.scenes[0],origin:'saved',editionId:'original80',id:'saved.test',
    certainty:'display_only',beats:[beat],shots:{[beat.id]:place}};
  return stagePlan(scene,beat,ids,false)!;
}

function performer(p:Performance,id:string){
  const a=p.visible.find(c=>c.id===id)!;
  const {root,rig}=readActor(id,costume(p.scene,p.beat.id,id));
  const eyes=[rig.leftEye,rig.rightEye];
  const book=holdsVolume(p,a)?new Group():null;
  if(book)root.add(book);
  const play=(t:number,still=false)=>{
    poseActor(rig,root,p,a,t,still,actorPhase(id),book,null);
    root.updateMatrixWorld(true);
  };
  const error=(point:Vector3)=>eyes.map(eye=>MathUtils.radToDeg(eye.getWorldDirection(new Vector3())
    .angleTo(point.clone().sub(eye.getWorldPosition(new Vector3())))));
  const centre=()=>eyes[0].getWorldPosition(new Vector3()).lerp(eyes[1].getWorldPosition(new Vector3()),.5);
  return {a,rig,root,book,play,eyes,error,centre};
}

describe('world-space sight lines in the playhouse',()=>{
  it.each(cast)('keeps both optical axes on the moving volume and both hands on its cover, %s',id=>{
    const {book,rig,play,eyes}=performer(saved(id,'read'),id);
    let width=0,depth=0,grip=0,left=0,right=0;
    for(let i=-1;i<=120;i++){
      play(i<0?.38:i/120,i<0);
      for(const eye of eyes){
        const origin=eye.getWorldPosition(new Vector3());
        const far=origin.clone().add(eye.getWorldDirection(new Vector3()));
        const direction=book!.worldToLocal(far).sub(book!.worldToLocal(origin));
        const distance=(.018-origin.y)/direction.y;
        if(distance<=0)throw Error('Page behind eyes');
        const hit=origin.addScaledVector(direction,distance);
        width=Math.max(width,Math.abs(hit.x));depth=Math.max(depth,Math.abs(hit.z));
        left=Math.min(left,hit.x);right=Math.max(right,hit.x);
      }
      for(const side of ['left','right'] as const){
        const gripPoint=book!.localToWorld(new Vector3(side==='left'?-.146:.146,-.029,.001));
        grip=Math.max(grip,palm(rig,side).distanceTo(gripPoint));
      }
    }
    expect(width).toBeLessThan(.17);
    expect(depth).toBeLessThan(.112);
    expect(left).toBeLessThan(-.035);
    expect(right).toBeGreaterThan(.035);
    expect(grip).toBeLessThan(.003);
  });

  it.each([...cast,'miaoyu','jiayucun'])('looks toward the ink with limited neck and eye travel, %s',id=>{
    const p=id==='miaoyu'?shot('076.tea/write'):id==='jiayucun'?shot('004.verdict'):saved(id,'write');
    const {rig,play,eyes,error}=performer(p,id);
    const angles:number[]=[];
    let grip=0,turn=0,vertical=0,yaw=0,nod=0;
    let prev:Vector3|undefined;
    for(let i=0;i<=240;i++){
      const t=i/240;
      play(t);
      angles.push(...error(new Vector3(...brushTip(p,t))));
      grip=Math.max(grip,palm(rig,'right').distanceTo(new Vector3(...brushHold(p,t))),
        palm(rig,'left').distanceTo(new Vector3(-.142,.794,.678)));
      const direction=rig.leftEye.getWorldDirection(new Vector3());
      if(prev)turn=Math.max(turn,direction.angleTo(prev)*240000/p.beat.durationMs);
      prev=direction;
      vertical=Math.max(vertical,...eyes.map(e=>Math.abs(e.rotation.x)));
      yaw=Math.max(yaw,...eyes.map(e=>Math.abs(e.rotation.y)));
      nod=Math.max(nod,rig.head.rotation.x+rig.head.parent!.rotation.x);
    }
    expect(grip).toBeLessThan(.003);
    expect(nod).toBeLessThan(.76);
    expect(vertical).toBeLessThan(.29);
    expect(yaw).toBeLessThan(.21);
    // The near end of a stroke can be too steep to sight perfectly while
    // keeping the chin clear. Do not snap the pupils back on a column break.
    expect(turn).toBeLessThan(1.5);
    expect(Math.max(...angles)).toBeLessThan(26);
    expect(angles.reduce((a,b)=>a+b,0)/angles.length).toBeLessThan(id==='tanchun'?12:18);
  });

  it.each(['003.first-meeting/ask-jade','007.school','042.revisit','048.learn-poetry/ask',
    '066.promise-question/doubt','074.tanchun-protest/challenge'])('meets the other pair of eyes in %s',code=>{
    const p=shot(code),players=p.visible.slice(0,2).map(c=>performer(p,c.id));
    let worst=0;
    for(const t of [.22,.74,.46,.12]){
      for(const actor of players)actor.play(t);
      for(const [i,actor] of players.entries())worst=Math.max(worst,...actor.error(players[1-i].centre()));
    }
    expect(worst).toBeLessThan(6);
  });

  it.each(eligible.map(c=>c.id))('meets the listener at the archived address, including distinct heights, %s',id=>{
    for(const listener of cast.slice(0,4)){
      const base=saved(id,'read'),beat:RepertoryBeat={...base.beat,id:'ensemble-'+id,actors:[
        {id,slot:'left',cue:'talk',targetId:listener},{id:listener,slot:'right',cue:'listen',targetId:id},
      ]};
      const scene:SavedStage={...base.scene as SavedStage,beats:[beat],characterIds:[id,listener],
        shots:{[beat.id]:{location:'潇湘馆',placeId:'xiaoxiangguan'}}};
      const plan=stagePlan(scene,beat,ids,true)!;
      const players=[performer(plan,id),performer(plan,listener)];
      for(const t of [.7,.3,.06,.9]){
        for(const actor of players)actor.play(t);
        for(const [i,actor] of players.entries()){
          expect(Math.max(...actor.error(players[1-i].centre())),listener+' '+actor.a.id).toBeLessThan(5);
        }
      }
    }
  });

  it('follows the handover, then alternates the page and the teacher, even when seeking backwards',()=>{
    const give=shot('048.learn-poetry/teach'),returning=shot('048.learn-poetry/return');
    const learner=performer(give,'xiangling');
    learner.play(.448);
    expect(Math.max(...learner.error(new Vector3(...handover(give,.448)!.position)))).toBeLessThan(9);
    const pupil=performer(returning,'xiangling'),teacher=performer(returning,'daiyu');
    teacher.play(.55);pupil.play(.55);
    expect(Math.max(...pupil.error(teacher.centre()))).toBeLessThan(6);
    pupil.play(.119);
    expect(Math.max(...pupil.error(pupil.book!.localToWorld(new Vector3(0,.018,0))))).toBeLessThan(11);
    const review=shot('048.learn-poetry/review');
    const reader=performer(review,'daiyu'),listener=performer(review,'xiangling');
    reader.play(.22);listener.play(.22);
    expect(Math.max(...listener.error(reader.book!.localToWorld(new Vector3(0,.018,0))))).toBeLessThan(3);
    reader.play(.943);listener.play(.943);
    expect(Math.max(...listener.error(reader.centre()))).toBeLessThan(8);
  });

  it('clears the collar hinge on a cut to the deliberately lowered eyes',()=>{
    const p=shot('045.swallows/confide'),id='daiyu';
    const writer=performer(shot('034.revisit/inscribe'),id),fresh=performer(p,id);
    writer.play(.4);
    poseActor(writer.rig,writer.root,p,fresh.a,.46,false,actorPhase(id),null,null);
    writer.root.updateMatrixWorld(true);
    fresh.play(.46);
    for(const part of ['head','leftEye','rightEye','rightHand']){
      const target=fresh.rig[part].matrixWorld.elements;
      writer.rig[part].matrixWorld.elements.forEach((v,i)=>expect(v).toBeCloseTo(target[i],10));
    }
    expect(fresh.rig.head.rotation.x).toBeCloseTo(actorMark(p,fresh.a,.46).nod,1);
    expect(fresh.rig.head.rotation.x).toBeGreaterThan(.3);
  });
});

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Sample real chin vertices against nearby costume triangles. The neck
// goes inside the collar by design; this is not a full collision solver.
it.each(['tanchun','miaoyu','jiazheng','jiamu','zijuan','sheyue','xiangyun'])(
  'keeps the jaw clear of the standing collar when writing, %s',async id=>{
    const {rig,play}=performer(id==='miaoyu'?shot('076.tea/write'):saved(id,'write'),id);
    const doc=await io.read('public/models/characters-stream/'+id+'-low.glb');
    const nodes=doc.getRoot().listNodes();
    const inverse=(name:string)=>new Matrix4().fromArray(nodes.find(n=>n.getName()===name)!.getWorldMatrix()).invert();
    const collar:Triangle[]=[],jaw:Vector3[]=[];
    const head=rig.eyes.parent!;
    for(const node of nodes){
      const face=node.getName()===rig.face.name;
      if(!node.getMesh()||!face&&!node.getName().includes('_body_'))continue;
      const local=inverse(face?head.name:rig.body.name).multiply(new Matrix4().fromArray(node.getWorldMatrix()));
      for(const part of node.getMesh()!.listPrimitives()){
        const pos=part.getAttribute('POSITION')!,indices=part.getIndices()!.getArray()!;
        const points=Array.from({length:pos.getCount()},(_,i)=>new Vector3().fromArray(pos.getElement(i,[])).applyMatrix4(local));
        if(face)jaw.push(...points.filter(v=>v.z>.07&&v.y<-.025));
        else for(let i=0;i<indices.length;i+=3){
          const tri=new Triangle(points[indices[i]],points[indices[i+1]],points[indices[i+2]]);
          if(Math.max(tri.a.y,tri.b.y,tri.c.y)>1.205)collar.push(tri);
        }
      }
    }
    const samples:Vector3[]=[];
    for(let i=0;i<=10;i++){
      play(i/10);
      const matrix=rig.body.matrixWorld.clone().invert().multiply(head.matrixWorld);
      samples.push(...jaw.map(v=>v.clone().applyMatrix4(matrix)));
    }
    const region=new Box3().setFromPoints(samples).expandByScalar(.006);
    const triangles=collar.filter(f=>region.intersectsTriangle(f));
    const near=new Vector3();
    let margin=Infinity;
    for(const v of samples)for(const f of triangles)margin=Math.min(margin,f.closestPointToPoint(v,near).distanceTo(v));
    expect(samples.length).toBeGreaterThan(50);
    expect(collar.length).toBeGreaterThan(10);
    expect(margin).toBeGreaterThan(.001);
  });
