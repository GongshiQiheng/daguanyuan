import {Group,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {performActivity,writingPoint} from '../src/scene/characterActivity';
import {readActor,palm} from './performerFixture';

const cast=['baoyu','daiyu','baochai','wangxifeng'];
describe.each(cast)('Free-story gestures on %s',id=>{
  it.each([false,true])('keeps two independent hands on the book, paper and porcelain (high=%s)',high=>{
    const {rig,root}=readActor(id,id,high);
    root.position.set(7.93,-.8,-5.963);
    root.rotation.y=1.38;
    const phase=cast.indexOf(id);
    const volume=new Group(),tablet=new Group(),pen=new Group(),tea=new Group();
    root.add(volume,tablet,tea);tablet.add(pen);
    const to=(o:Group,x:number,y:number,z:number)=>o.localToWorld(new Vector3(x,y,z));
    const run=(pose:string,t:number,motion=true)=>performActivity(rig,{
      book:pose==='read'?volume:null,board:pose==='write'?tablet:null,
      brush:pose==='write'?pen:null,cup:pose==='rest'?tea:null,
    },pose,t,motion,phase);
    const errors={read:0,write:0,rest:0};
    const points=(pose:keyof typeof errors,l:Vector3,r:Vector3)=>{
      errors[pose]=Math.max(errors[pose],palm(rig,'left').distanceTo(l),palm(rig,'right').distanceTo(r));
    };
    for(let i=-1;i<=120;i++){
      const t=i<0?0:12*i/120;
      run('read',t,i>=0);
      points('read',to(volume,-.154,-.017,.006),to(volume,.154,-.017,.006));
      run('write',t,i>=0);
      points('write',to(tablet,-.132,-.021,.005),to(pen,0,.122,0));
      run('rest',t,i>=0);
      points('rest',to(tea,-.021,-.063,0),to(tea,.071,-.007,.005));
    }
    for(const [pose,err] of Object.entries(errors))expect(err,pose+' (m)').toBeLessThan(.003);
    const hands=()=>[palm(rig,'left'),palm(rig,'right')];
    run('read',1.825);
    const start=hands();
    run('move',2.25);run('write',4.227);run('talk',11.72);run('rest',1.56);
    run('read',1.825);
    expect(hands()).toEqual(start);
  });
});

it('starts each new column at the top and keeps the brush within its paper',()=>{
  for(let i=0;i<=640;i++){
    const {x,y,z}=writingPoint(i/640);
    expect(x).toBeGreaterThan(-.15);expect(x).toBeLessThan(.143);
    expect(y).toBeGreaterThanOrEqual(.014);
    expect(Math.abs(z)).toBeLessThan(.107);
  }
  expect(writingPoint(.25).z).toBeLessThan(writingPoint(.24).z);
  expect(writingPoint(1)).toEqual(writingPoint(0));
});
