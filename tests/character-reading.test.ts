import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Group,MathUtils,Matrix4,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {performActivity,writingPoint} from '../src/scene/characterActivity';
import {readActor,palm} from './performerFixture';

const cast=['baoyu','daiyu','baochai','wangxifeng'];
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

function fixture(id:string,high:boolean){
  const {root,rig}=readActor(id,id,high);
  root.position.set(7.91,.1,116.43);
  root.rotation.y=-1.62;
  const volume=new Group(),paper=new Group(),pen=new Group();
  root.add(volume,paper);paper.add(pen);
  const write={book:null,board:paper,brush:pen,cup:null};
  const read={book:volume,board:null,brush:null,cup:null};
  const play=(writing:boolean,t:number,motion=true)=>performActivity(rig,writing?write:read,
    writing?'write':'read',t,motion,cast.indexOf(id));
  return {rig,volume,paper,pen,play,root};
}

describe.each(cast)('%s reads and writes in the courtyard',id=>{
  it.each([false,true])('intersects both optical axes with the page throughout both cycles, high=%s',high=>{
    const {rig,volume,paper,pen,play}=fixture(id,high);
    for(const writing of [false,true]){
      const page=writing?paper:volume,seconds=writing?9:6;
      const errors:number[]=[];
      let missed=0,speed=0,previous:Vector3|undefined,eyeRoom=Infinity;
      for(let i=0;i<=seconds*60;i++){
        play(writing,i/60);
        const target=writing?pen.getWorldPosition(new Vector3()):volume.localToWorld(new Vector3(0,.017,0));
        const palmPoint=palm(rig,'right');
        if(previous)speed=Math.max(speed,previous.distanceTo(palmPoint)*60);
        previous=palmPoint;
        for(const eye of [rig.leftEye,rig.rightEye]){
          const origin=eye.getWorldPosition(new Vector3()),axis=eye.getWorldDirection(new Vector3());
          errors.push(MathUtils.radToDeg(axis.angleTo(target.clone().sub(origin))));
          // Intersect the local +Z sightline with the writing surface or
          // the centre plane of the open book; do not compare Euler angles.
          const dir=page.worldToLocal(origin.clone().add(axis));
          const start=page.worldToLocal(origin);
          dir.sub(start);
          const distance=((writing?.010:.017)-start.y)/dir.y;
          const hit=start.addScaledVector(dir,distance);
          if(distance<=0||Math.abs(hit.x)>(writing?.144:.176)||Math.abs(hit.z)>(writing?.108:.114))missed++;
          // Upper bound of the turning leaf (height .014 + radius .176).
          if(!writing)eyeRoom=Math.min(eyeRoom,eye.getWorldPosition(new Vector3()).y-
            page.localToWorld(new Vector3(0,.19,.114)).y);
        }
      }
      expect(missed).toBe(0);
      errors.sort((a,b)=>a-b);
      expect(errors[Math.floor(errors.length*.95)]).toBeLessThan(writing?14:12);
      expect(errors.at(-1)).toBeLessThan(writing?18:13);
      if(!writing)expect(eyeRoom).toBeGreaterThan(.02);
      expect(speed).toBeLessThan(writing?2.8:.03);
    }
    const staticPose=(t:number)=>{
      play(true,t,false);
      return [rig.leftEye.quaternion.clone(),rig.rightEye.quaternion.clone(),rig.head.quaternion.clone(),palm(rig,'right')];
    };
    const start=staticPose(0);
    play(false,3);play(true,7.72);
    expect(staticPose(5)).toEqual(start);
  });

  it.each([false,true])('brings the curled fingers to the shaft on the delivered mesh, high=%s',async high=>{
    const {rig,root,pen,play}=fixture(id,high);
    const doc=await io.read('public/models/characters-stream/'+id+(high?'':'-low')+'.glb');
    const part=doc.getRoot().listNodes().find(n=>n.getName()===id+'_rightHand')!;
    const mesh=part.getMesh()!,p=mesh.listPrimitives()[0];
    const names=mesh.getExtras().targetNames as string[];
    const grasp=names.indexOf('grasp');
    const rest=p.getAttribute('POSITION')!,curl=p.listTargets()[grasp].getAttribute('POSITION')!;
    const hand=Object.assign(rig.rightHand,{morphTargetDictionary:{grasp},morphTargetInfluences:[0]});
    const fingers:{base:Vector3;offset:Vector3}[]=[];
    for(let k=0;k<rest.getCount();k++){
      const base=new Vector3().fromArray(rest.getElement(k,[]));
      if(base.y<rig.rightForearm.userData.handAnchorY-.012)
        fingers.push({base,offset:new Vector3().fromArray(curl.getElement(k,[]))});
    }
    // A nearby finger vertex must reach the 6–8 mm tapered handle, in
    // addition to the independent hand-anchor checks in character-activity.
    // This measures contact only and is not a collision-free guarantee.
    const matrix=new Matrix4(),point=new Vector3();
    let worst=0;
    for(let frame=0;frame<=9*60;frame++){
      play(true,frame/60);
      root.updateMatrixWorld(true);
      matrix.copy(pen.matrixWorld).invert().multiply(hand.matrixWorld);
      let gap=Infinity;
      for(const {base,offset} of fingers){
        point.copy(base).addScaledVector(offset,hand.morphTargetInfluences[grasp]).applyMatrix4(matrix);
        if(point.y<.073||point.y>.182)continue;
        const radius=.008-.002*(point.y-.032)/.246;
        gap=Math.min(gap,Math.abs(Math.hypot(point.x,point.z)-radius));
      }
      worst=Math.max(worst,gap);
    }
    expect(worst).toBeLessThan(.0045);
  });
});

it('keeps all 84 original ink marks, lifting the tip across each column break',()=>{
  const {play,pen}=fixture('daiyu',false);
  for(let i=0;i<84;i++){
    const t=(i+.33)/84,cell=Math.floor(i/3),column=Math.floor(cell/7),s=(i%3+.33)/3;
    const x=.116-column*.036+.015*Math.sin(s*7+column),z=-.083+cell%7*.026+.01*Math.sin(8*s);
    play(true,t*9);
    expect(pen.position.distanceTo(new Vector3(x,.0106,z))).toBeLessThan(1e-8);
  }
  for(const t of [.25,.5,.75,1]){
    expect(writingPoint(t).y).toBeGreaterThan(.03);
    expect(writingPoint(t-1e-6).distanceTo(writingPoint(t+1e-6))).toBeLessThan(.0001);
  }
});
