import {BoxGeometry,Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {expect,it,vi} from 'vitest';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import {laterProgram} from '../src/fate/laterProgram';
import {startLater} from '../src/fate/sequel';
import type {Repertory} from '../src/repertory/data';
import {floorPose} from '../src/repertory/floorPose';
import {visitVessels} from '../src/repertory/VisitTeaProps';
import {kettleDown,teaAt,teaCues,teaTable,visitCamera,visitId} from '../src/repertory/visitTea';
import {actor} from './actorActionFixture';
import {surface} from './siteActorFixture';

const {scores}=laterProgram({...catalogue,fiction} as Repertory,{
  ...startLater(['open','hail','message','draft']),step:'visit',acts:['admit','record','plead'],
},77).run;

it('keeps the same bowl on the table, in both pairs of hands and finally on the bed',()=>{
  expect(scores.map(s=>s.beat.id)).toEqual(['ask','pour','sip','trust']);
  expect(scores.every(s=>s.scene.id===visitId&&s.set==='cottage')).toBe(true);
  const {start,end}=teaCues.pour;
  expect(teaAt('pour',start).level).toBe(0);
  expect(teaAt('pour',end).level).toBe(.5);
  expect(teaAt('sip',teaCues.sip.start).level).toBe(.432);
  expect(teaAt('sip',teaCues.sip.end).level).toBe(.432);
  expect(teaAt('sip',.854).level).toBe(0);
  for(let i=1;i<scores.length;i++){
    const a=teaAt(scores[i-1].beat.id,1),b=teaAt(scores[i].beat.id,0);
    for(const point of ['bowl','handle','spout'] as const){
      expect(new Vector3(...a[point]).distanceTo(new Vector3(...b[point]))).toBeLessThan(.00001);
    }
    expect(a.level).toBe(b.level);expect(a.tilt).toBe(b.tilt);
  }
});

it('spills no liquid through the rim, resets the pour on seek and releases all five untextured meshes',()=>{
  const set=visitVessels(),{cup,tea,jet,ripple,kettle}=set;
  const meshes=[cup,kettle,tea,jet,ripple];
  const spies=meshes.flatMap(m=>[vi.spyOn(m.geometry,'dispose'),vi.spyOn(m.material,'dispose')]);
  try{
    expect(set.root.children).toHaveLength(meshes.length);
    expect(meshes.every(m=>m.material.map===null)).toBe(true);
    expect(meshes.reduce((sum,m)=>sum+m.geometry.index!.count/3,0)).toBeLessThan(9000);
    const p=jet.geometry.attributes.position;
    for(const t of [.63,.251,.717,.403,.63]){
      set.update('pour',t);
      const {spout,bowl,level}=teaAt('pour',t);
      expect(jet.visible&&ripple.visible).toBe(true);
      expect(Math.hypot(spout[0]-bowl[0],spout[2]-bowl[2])).toBeLessThan(.006);
      expect(p.getY(0)).toBeCloseTo(spout[1],5);
      expect(p.getY(p.count-1)).toBeLessThan(tea.position.y);
      expect(tea.position.y).toBeCloseTo(cup.position.y-.064*(1-level),5);
    }
    for(const t of [.14,.18,.46,.74,.81,.84]){
      set.update('sip',t);
      expect(jet.visible||ripple.visible).toBe(false);
      expect(tea.quaternion.w).toBe(1);
      expect(tea.position.y).toBeLessThanOrEqual(cup.position.y-.064*Math.sin(teaAt('sip',t).tilt)+1e-7);
      expect(tea.scale.x**2+(tea.position.y-cup.position.y)**2).toBeCloseTo(.064**2,7);
    }
    set.update('ask',0);
    expect(jet.visible||ripple.visible||tea.visible).toBe(false);
  }finally{set.dispose()}
  for(const spy of spies)expect(spy).toHaveBeenCalledOnce();
});

it('checks the streamed fingers, cuffs and lips against the animated vessels and both faces in frame',async()=>{
  const b=await actor('baoyu',false),q=await actor('qingwen',false),set=visitVessels();
  const bowl=surface(set.cup),pot=surface(set.kettle),v=new Vector3();
  const desk=new Mesh(new BoxGeometry(.675,.042,.29),new MeshBasicMaterial());
  desk.position.set(.3525,teaTable-.021,.46);desk.updateMatrixWorld();
  const board=surface(desk);board.pose();
  const limbs=[...b.hands,...q.hands],faces=[b.face,q.face];
  const hits=(x:typeof bowl,y:typeof bowl)=>x.g.boundingBox!.intersectsBox(y.g.boundingBox!)&&x.touches(y.g);
  try{
    for(const score of scores){
      const {id,durationMs}=score.beat;
      const elbows=[b.rig.rightForearm,b.rig.leftForearm,q.rig.rightForearm,q.rig.leftForearm];
      const previous=elbows.map(()=>new Vector3());
      for(const who of score.visible)expect(floorPose(score,who.id)).toBe('seated');
      for(let i=0;i<=72;i++){
        const t=i/72,where=id+' '+t;
        b.sample(score,t,true);q.sample(score,t,true);
        b.face.pose();q.face.pose();
        set.update(id,t);set.root.updateMatrixWorld(true);
        bowl.pose();pot.pose();
        expect([...limbs,...faces].some(x=>hits(x,bowl)||hits(x,pot)),where+' vessel').toBe(false);
        expect(limbs.some(x=>hits(x,board)||faces.some(f=>hits(x,f))),where+' cuff').toBe(false);
        expect(b.hands.some(x=>q.hands.some(y=>hits(x,y))),where+' handover').toBe(false);
        for(const [j,joint] of elbows.entries()){
          joint.getWorldPosition(v);
          if(i)expect(previous[j].distanceTo(v)*72000/durationMs,where+' elbow speed').toBeLessThan(1.6);
          previous[j].copy(v);
        }
        if(id==='pour'){
          expect(b.left.distance(bowl.g),where).toBeLessThan(.002);
          if(t<=kettleDown)expect(b.right.distance(pot.g),where).toBeLessThan(.002);
          if(t>=teaCues.pour.start&&t<=teaCues.pour.end)expect(previous[0].y).toBeLessThan(1.1);
        }
        if(id==='sip'){
          if(t<=.27)expect(b.left.distance(bowl.g),where).toBeLessThan(.002);
          if(t>=.087&&t<=.548)expect(b.right.distance(bowl.g),where).toBeLessThan(.002);
          if(t>=.482)expect(q.right.distance(bowl.g),where).toBeLessThan(.002);
          if(t>=.681&&t<=.854)expect(q.left.distance(bowl.g),where).toBeLessThan(.002);
          if(t>=.13&&t<=.213)expect(b.face.distance(bowl.g),where).toBeLessThan(.003);
          if(t>=.713&&t<=.854)expect(q.face.distance(bowl.g),where).toBeLessThan(.003);
        }
        if(i%6)continue;
        for(const aspect of [320/746,375/812,768/1024,4/3,1440/846]){
          const {eye,aim,fov}=visitCamera(id,t,aspect);
          const cam=new PerspectiveCamera(fov,aspect,.01,25);
          cam.position.set(...eye);cam.lookAt(...aim);cam.updateMatrixWorld();
          expect(cam.position.distanceTo(v.set(...aim))).toBeGreaterThanOrEqual(1.76);
          for(const part of [...faces,bowl]){
            const p=part.g.attributes.position;
            let extent=0;
            for(let j=0;j<p.count;j++){
              v.fromBufferAttribute(p,j).project(cam);
              extent=Math.max(extent,Math.abs(v.x),Math.abs(v.y));
            }
            expect(extent,where+' aspect '+aspect).toBeLessThan(.91);
          }
        }
      }
    }
  }finally{set.dispose();q.dispose();b.dispose();desk.geometry.dispose();desk.material.dispose()}
},15000);
