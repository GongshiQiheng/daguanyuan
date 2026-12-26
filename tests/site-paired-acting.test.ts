import {existsSync,readFileSync} from 'node:fs';
import {Mesh,Vector3,Group} from 'three';
import {expect,it} from 'vitest';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {readModel,surface} from './siteActorFixture';
import {rigOf} from '../src/repertory/rig';
import {grounded,pairedRole,type Role} from '../src/repertory/pairedActing';
import type {Repertory,RepertoryActor} from '../src/repertory/data';
import {actorMark,stagePlan,type Performance} from '../src/repertory/director';
import {sits,contacts,holdsVolume} from '../src/repertory/movement';
import {costume} from '../src/repertory/staging';
import {floorPose} from '../src/repertory/floorPose';
import {poseActor,actorPhase,sharedContacts} from '../src/repertory/poseActor';
import {readActor,palm} from './performerFixture';
import {speechAt} from '../src/repertory/speech';
import {listeningNotes} from '../src/repertory/listeningNotes';
import {prepareFootwork} from '../src/repertory/footwork';
import {business} from '../src/repertory/stageActions';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
const rows:{p:Performance;actor:RepertoryActor;role:Role}[]=[];
for(const scene of book.scenes)for(const beat of scene.beats){
  const p=stagePlan(scene,beat,cast,false);
  if(p)for(const actor of p.visible){
    const role=pairedRole(p,actor.id);
    if(role)rows.push({p,actor,role});
  }
}

it('reserves these moves for empty hands only',()=>{
  expect(rows.length).toBe(24);
  for(const {p,actor,role} of rows){
    expect(p.beat.id).not.toMatch(/^if-/);
    expect(sits(p,actor)||holdsVolume(p,actor)||!!floorPose(p,actor.id)).toBe(false);
    for(const t of [0,.3,.5,.7,1]){
      if(grounded(role))expect(actorMark(p,actor,t).stride).toBe(0);
      expect([...sharedContacts(p,actor,t),...contacts(p,actor.id,t),...business(p,actor.id,t)]).toHaveLength(0);
    }
  }
});

const models=rows.flatMap(row=>{
  const {p,actor}=row;
  const key=costume(p.scene,p.beat.id,actor.id);
  const cuts=existsSync('public/models/characters-stream/'+key+'.glb')?[key,key+'-low']:[key+'-low'];
  return cuts.map(key=>({...row,key}));
});

it.each(models)('keeps fingers outside the cuffs and wrists inside on $p.id $key $role',{timeout:15000},async({p,actor,key,role})=>{
  const id=actor.id,model=await readModel(key),rig=rigOf(model,id);
  const root=new Group().add(model);
  fitPairCostume(model,id);
  const get=(part:string)=>{
    const mesh=model.getObjectByName(id+'_'+part) as Mesh;
    if(part!=='skirt_Woven_silk')return surface(mesh);
    const v=mesh.geometry.attributes.position;
    const distance=(i:number,j:number)=>Math.hypot(v.getX(i)-v.getX(j),v.getZ(i)-v.getZ(j));
    // Blender closes the underside with a flat cap between the ankles.
    // Check the visible sides of the robe, omitting only that cap.
    return surface(mesh,(a,b,c)=>v.getY(a)>.12||Math.max(distance(a,b),distance(a,c),distance(b,c))<.047);
  };
  const release=prepareFootwork(rig,p,actor);
  const left=get('leftHand'),right=get('rightHand');
  const l=get('left_continuousSleeve'),r=get('right_continuousSleeve');
  const garment=['body_Woven_silk','skirt_Woven_silk','body_Polished_jade_and_enamel','ming_11_front1','ming_11_front','ming_1_front','ming_material']
    .filter(part=>model.getObjectByName(id+'_'+part)).map(get);
  const feet=[get('leftLeg_Woven_silk'),get('rightLeg_Woven_silk')];
  const collisions:number[]=[];
  let minFoot=Infinity,minSkirt=Infinity,maxFoot=0,ground=0;
  const fingers=(side:string)=>{
    const hand=rig[side+'Hand'] as Mesh;
    const wrist=rig[side+'Forearm'].userData.handAnchorY+.065;
    // The first 42 mm nest inside the cuff. The rest of the palm and the
    // curled fingers must never emerge through the lining.
    const palm=(i:number)=>hand.geometry.attributes.position.getY(i)<wrist-.042;
    return surface(hand,(a,b,c)=>palm(a)&&palm(b)&&palm(c));
  };
  const lf=fingers('left'),rf=fingers('right');
  const errors:string[]=[];
  const down=new Vector3(0,-1,0);
  const angle=(side:string)=>down.angleTo(down.clone().applyQuaternion(rig[side+'Hand'].quaternion));
  const clasp=['report','guest','answer','stream'].includes(role)||role==='guide'&&p.beat.id==='lead';
  const frames=['father','answer','command','guide'].includes(role)?84:30;
  let angleMax=0,drift=0;
  const shoes=[rig.leftLeg,rig.rightLeg].map(leg=>({leg,y:-leg.position.y,initial:new Vector3()}));
  for(let i=0;i<=frames;i++){
    const t=i/frames;
    poseActor(rig,root,p,actor,t,false,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
    for(const {leg,y,initial} of shoes){
      const foot=leg.localToWorld(new Vector3(0,y,.041));
      if(!i)initial.copy(foot);
      drift=Math.max(drift,foot.distanceTo(initial));
    }
    garment.forEach(part=>part.pose());
    left.pose();l.pose();right.pose();r.pose();
    const hit=[];lf.pose();rf.pose();
    let planted=Infinity;
    for(const foot of feet){
      foot.pose();
      minFoot=Math.min(minFoot,foot.g.boundingBox!.min.y);
      maxFoot=Math.max(maxFoot,foot.g.boundingBox!.min.y);
      planted=Math.min(planted,foot.g.boundingBox!.min.y);
      minSkirt=Math.min(minSkirt,garment[1].g.boundingBox!.min.y);
      if(garment[1].touches(foot.g))collisions.push(i);
    }
    ground=Math.max(ground,planted);
    if(l.touches(lf.g))hit.push('Lfingers');
    if(r.touches(rf.g))hit.push('Rfingers');
    if(left.touches(right.g))hit.push('palms');
    if(l.touches(r.g))hit.push('sleeves');
    if(left.touches(r.g))hit.push('L->R');
    if(right.touches(l.g))hit.push('R->L');
    if(!left.touches(l.g))hit.push('Lgap');
    if(!right.touches(r.g))hit.push('Rgap');
    if(garment.some(part=>part.touches(left.g)))hit.push('Lrobe');
    if(garment.some(part=>part.touches(right.g)))hit.push('Rrobe');
    if(clasp&&i===Math.round(.59*frames))expect(left.distance(right.g)).toBeLessThan(.004);
    angleMax=Math.max(angleMax,angle('left'),angle('right'));
    if(hit.length)errors.push(i+' '+hit.join());
  }
  release?.();
  expect(collisions).toEqual([]);
  expect(minFoot).toBeGreaterThan(0);
  expect(ground).toBeLessThan(.008);
  expect(maxFoot).toBeLessThan(.033);
  expect(minSkirt).toBeGreaterThan(.04);
  if(grounded(role))expect(drift,p.id).toBeLessThan(.00001);
  expect(angleMax).toBeLessThan(1);
  expect(errors).toEqual([]);
});

it('keeps the addressed listener engaged once the speaker answers',()=>{
  for(const {p,actor} of rows){
    if(!listeningNotes[p.id]?.[actor.id])continue;
    const other=p.visible.find(a=>a!==actor)!;
    const target=readActor(other.id,costume(p.scene,p.beat.id,other.id));
    const {rig,root}=readActor(actor.id,costume(p.scene,p.beat.id,actor.id));
    const angles:number[]=[];
    let separation=Infinity;
    for(let i=0;i<=40;i++){
      const t=i/40;
      poseActor(rig,root,p,actor,t,false,actorPhase(actor.id),null,null);
      root.updateMatrixWorld(true);
      separation=Math.min(separation,palm(rig,'left').distanceTo(palm(rig,'right')));
      if(speechAt(p,other,t).voice<=.2)continue;
      poseActor(target.rig,target.root,p,other,t,false,actorPhase(other.id),null,null);
      target.root.updateMatrixWorld(true);
      const aim=target.rig.leftEye.getWorldPosition(new Vector3()).lerp(target.rig.rightEye.getWorldPosition(new Vector3()),.5);
      angles.push(Math.max(...[rig.leftEye,rig.rightEye].map(eye=>{
        const dir=aim.clone().sub(eye.getWorldPosition(new Vector3()));
        return eye.getWorldDirection(new Vector3()).angleTo(dir)*180/Math.PI;
      })));
    }
    expect(separation,p.id).toBeGreaterThan(.061);
    expect(angles.sort((a,b)=>a-b)[angles.length>>1],p.id).toBeLessThan(4);
  }
});

it.each(['answer','command'])('keeps the two actors apart throughout the %s and reconstructs the same pose on seek',async role=>{
  const {p}=rows.find(row=>row.role===role)!;
  const players=await Promise.all(p.visible.map(async actor=>{
    const id=actor.id,model=await readModel(id+'-low'),rig=rigOf(model,id);
    const root=new Group().add(model);
    fitPairCostume(model,id);
    const volumes=['leftHand','rightHand','left_continuousSleeve','right_continuousSleeve']
      .map(name=>surface(model.getObjectByName(id+'_'+name) as Mesh));
    return {
      volumes,
      pose(t:number){
        poseActor(rig,root,p,actor,t,false,actorPhase(id),null,null);
        root.updateMatrixWorld(true);
        volumes.forEach(part=>part.pose());
        return Object.values(rig).flatMap(item=>item.matrixWorld.elements);
      },
    };
  }));
  const frame=(t:number)=>players.flatMap(a=>a.pose(t));
  const before=frame(.45);
  const errors:number[]=[];
  for(let i=0;i<=96;i++){
    frame(i/96);
    for(const a of players[0].volumes)for(const b of players[1].volumes){
      if(a.g.boundingBox!.intersectsBox(b.g.boundingBox!)&&a.touches(b.g))errors.push(i);
    }
  }
  expect(frame(.45)).toEqual(before);
  expect(errors).toEqual([]);
});

it('follows the elder to the rock and returns to him after the bow',()=>{
  const {p}=rows.find(row=>row.role==='answer')!;
  const pair=p.visible.map(actor=>({...readActor(actor.id),actor}));
  for(const t of [0,.215,.48,.66,.76]){
    for(const {actor,rig,root} of pair){
      poseActor(rig,root,p,actor,t,false,actorPhase(actor.id),null,null);
      root.updateMatrixWorld(true);
    }
    const pos=pair.map(({rig})=>rig.leftEye.getWorldPosition(new Vector3()).lerp(rig.rightEye.getWorldPosition(new Vector3()),.5));
    for(const [i,{rig,actor}] of pair.entries()){
      const dir=rig.leftEye.getWorldDirection(new Vector3());
      const rock=new Vector3(.02,1.95,-.51).sub(pos[i]);
      const aim=pos[1-i].clone().sub(pos[i]);
      if(t===.215)expect(dir.angleTo(rock)*180/Math.PI).toBeLessThan(11);
      else if(t===.48&&actor.id==='baoyu')expect(dir.y).toBeLessThan(-.2);
      else expect(dir.angleTo(aim)*180/Math.PI).toBeLessThan(t===0?10:6);
    }
  }
});
