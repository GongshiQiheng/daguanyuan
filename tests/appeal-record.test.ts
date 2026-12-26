import {DoubleSide,Mesh,Ray,Raycaster,Vector3} from 'three';
import {expect,it,vi} from 'vitest';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import {laterProgram} from '../src/fate/laterProgram';
import {startLater} from '../src/fate/sequel';
import {edgeDown,fingersOff,laidFlat,recordDepth,recordPoint,recordWidth} from '../src/repertory/appealRecord';
import {finding,makeRecord,recordHeading} from '../src/repertory/appealRecordPaper';
import type {Repertory} from '../src/repertory/data';
import {siteFrame,sitePoint} from '../src/scene/sitePlacements';
import {actor} from './actorActionFixture';
import {readSet} from './setFixture';
import {surface} from './siteActorFixture';

const book={...catalogue,fiction} as Repertory;
const place=manifest.places.find(p=>p.id==='yihongyuan') as unknown as ScenePlace;
const overlaps=(a:ReturnType<typeof surface>,b:ReturnType<typeof surface>)=>
  a.g.boundingBox!.intersectsBox(b.g.boundingBox!)&&a.touches(b.g);

it('uses one two-sided folded slip and leaves the same face up after a seek or cut',()=>{
  const model=makeRecord(),{paper,update}=model;
  const {position,normal,uv}=paper.geometry.attributes;
  expect(recordHeading).toEqual(['驗箱','未見私弊']);
  expect(paper.geometry.groups).toHaveLength(0);
  expect(paper.geometry.index!.count/3).toBe(12);
  for(let i=0;i<normal.count;i++)if(normal.getY(i)>.99){
    expect(uv.getX(i)).toBe(position.getX(i)>0?1:0);
    expect(uv.getY(i)).toBe(position.getZ(i)<0?1:0);
  }
  const geometry=vi.spyOn(paper.geometry,'dispose'),material=vi.spyOn(paper.material,'dispose');
  for(const id of ['xiaohong','wangxifeng'] as const){
    update(id,laidFlat);
    const rest=paper.position.clone();
    for(const t of [1,.68,.07,.55,edgeDown,fingersOff,.21,laidFlat]){
      update(id,t);
      expect(paper.position.toArray()).toEqual(recordPoint(id,t));
    }
    for(const t of [0,.312,1]){
      update('filed',t);
      expect(paper.position.distanceTo(rest)).toBeLessThan(.00001);
      expect(paper.quaternion.w).toBe(1);
    }
  }
  model.dispose();
  expect(geometry).toHaveBeenCalledOnce();
  expect(material).toHaveBeenCalledOnce();
});

it.each(['wangxifeng','xiaohong'] as const)('keeps the actual %s hands, cuffs and writing desk clear throughout the offering',async id=>{
  const {run}=laterProgram(book,{
    ...startLater(['open',id==='xiaohong'?'hail':'pretend','message','draft']),
    step:'ruling',acts:['admit','record','plead'],
  },77);
  const index=run.scores.findIndex(s=>s.siteRecord===id);
  const score=run.scores[index],shot=run.shots[index];
  const origin=new Vector3(...sitePoint(place,shot,[0,0,0]));
  const bearer=await actor(id,false),room=await readSet('chamber');
  const model=makeRecord(),slip=surface(model.paper);
  try{
    room.pose(score,.5);
    room.root.updateMatrixWorld(true);
    const furniture:ReturnType<typeof surface>[]=[];
    for(const name of ['desk','brush_rest','paperwork']){
      room.root.getObjectByName(name)!.traverseVisible(node=>{
        if(node instanceof Mesh){
          const piece=surface(node);
          piece.pose();furniture.push(piece);
        }
      });
    }
    const limbs=bearer.hands;
    const steps=[...Array.from({length:49},(_,i)=>i/48),.075,.11,.542,.55,.56,.597,.611,.644,.757,
      edgeDown,.816,.826,fingersOff,.844,laidFlat,.882,.55,.279,.97];
    for(const t of steps){
      const tag=id+' at '+t;
      bearer.sample(score,t,true);
      model.update(id,t);model.paper.updateMatrixWorld();
      slip.pose();
      for(const part of limbs){
        expect(overlaps(part,slip),tag+' fold').toBe(false);
      }
      for(const part of [slip,...limbs]){
        expect(furniture.some(o=>overlaps(part,o)),tag+' desk').toBe(false);
      }
      if(t<=.55)expect(bearer.left.distance(slip.g),tag+' far hand').toBeLessThan(.0015);
      if(t<=edgeDown)expect(bearer.right.distance(slip.g),tag+' near hand').toBeLessThan(.0015);
      if(t>=laidFlat)expect(bearer.right.distance(slip.g),tag+' released').toBeGreaterThan(.045);
      for(const hand of [bearer.rig.leftHand,bearer.rig.rightHand]){
        const dir=new Vector3(0,-1,0).applyQuaternion(hand.quaternion);
        expect(-dir.y,tag+' wrist bend').toBeGreaterThan(.49);
      }
      for(const [w,h] of [[390,750],[1440,774]]){
        const camera=siteFrame(place,shot,w,h,t);
        const eye=new Vector3(...camera.position).sub(origin);
        const blocked=(target:Vector3)=>{
          const ray=new Ray(eye,target.clone().sub(eye).normalize());
          return [...furniture,...limbs].some(({g})=>g.boundsTree!.raycastFirst(ray,DoubleSide,0,eye.distanceTo(target)));
        };
        expect(blocked(model.paper.position),tag+' anchor').toBe(false);
        // Hiding 未 behind a finger would reverse the finding. Trace
        // the character's centre and edges from both live camera paths.
        if(t>=.55)for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
          const x=(finding.x+u*finding.size)/512,z=(finding.y+v*finding.size)/256;
          const target=new Vector3((x-.5)*recordWidth,.002,(z-.5)*recordDepth);
          expect(blocked(target.applyMatrix4(model.paper.matrixWorld)),tag+' 未').toBe(false);
        }
      }
    }
    // Measure the actual rest height at all four corners, including the
    // area nearest the inkstone. No corner should overhang the back edge.
    const {min,max}=slip.g.boundingBox!;
    for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
      const ray=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0));
      const top=ray.intersectObject(room.root.getObjectByName('desk')!,true)[0].point.y;
      expect(min.y-top).toBeGreaterThan(0);
      expect(min.y-top).toBeLessThan(.0015);
    }
  }finally{
    model.dispose();room.dispose();bearer.dispose();
  }
});
