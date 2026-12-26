import {Group,Mesh,Vector3} from 'three';
import {expect,it} from 'vitest';
import {readModel,surface} from './siteActorFixture';
import {viewResources} from '../src/repertory/viewResources';
import {finishActor} from '../src/repertory/actorFinish';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {rigOf} from '../src/repertory/rig';
import {performActivity} from '../src/scene/characterActivity';
import {agentIds} from '../src/simulation/types';
import {palm,readActor} from './performerFixture';

const empty={book:null,board:null,brush:null,cup:null};
const keys=['daiyu','baochai','wangxifeng'].flatMap(id=>[id,id+'-low']);

it.each(agentIds)('returns %s to the same open book after resting and answering',id=>{
  const {rig,root}=readActor(id);
  const book=new Group(),cup=new Group(),board=new Group(),brush=new Group();
  root.add(book,cup,board);board.add(brush);
  root.rotation.y=1.36;root.position.set(-47,1.5,70);
  const pose=(name:string,t:number)=>{
    performActivity(rig,{book:name==='read'?book:null,cup:name==='rest'?cup:null,
      brush:name==='write'?brush:null,board:name==='write'?board:null},name,t,true,agentIds.indexOf(id),id);
    root.updateMatrixWorld(true);
    return [rig.head,rig.leftHand,rig.rightHand,book].flatMap(part=>part.matrixWorld.elements);
  };
  const before=pose('read',2.71);
  pose('observe',.2);pose('rest',1.6);pose('talk',.84);
  pose('listen',.445);pose('write',.3);pose('observe',2.1);
  expect(pose('read',2.71)).toEqual(before);
});

it.each(keys)('folds the empty sleeves on %s',{timeout:12000},async key=>{
  const id=key.split('-')[0];
  const model=await readModel(key),view=viewResources();
  view.prepare(model);
  const finish=finishActor(model,id);
  fitPairCostume(model,id,true);
  const rig=rigOf(model,id,false),index=agentIds.findIndex(a=>a===id);
  const mesh=(part:string)=>model.getObjectByName(id+'_'+part) as Mesh;
  const get=(part:string)=>surface(mesh(part));
  const left=get('leftHand'),right=get('rightHand'),l=get('left_continuousSleeve'),r=get('right_continuousSleeve');
  const panel=['ming_11_front','ming_11_front1','ming_1_front','ming_material','body_Woven_silk','body_Polished_jade_and_enamel','body_Brushed_gold_thread','face']
    .filter(part=>mesh(part)).map(part=>({name:part,...get(part)}));
  const down=new Vector3(0,-1,0);
  const angle=(side:string)=>Math.round(down.angleTo(down.clone().applyQuaternion(rig[side+'Hand'].quaternion))*180/Math.PI);
  const space=()=>Math.round(palm(rig,'left').distanceTo(palm(rig,'right'))*1000);
  performActivity(rig,empty,'talk',.3,true,index,id);
  const talking=space();
  for(const t of [0,.3,1.17,2.08,3.05]){
    performActivity(rig,empty,'observe',t,t>0,index,id);
    model.updateMatrixWorld(true);
    for(const part of [left,right,l,r,...panel])part.pose();
    const hit=[];
    if(!left.touches(l.g))hit.push('Lgap');
    if(!right.touches(r.g))hit.push('Rgap');
    if(left.touches(right.g))hit.push('palms');
    if(l.touches(r.g))hit.push('sleeves');
    if(left.touches(r.g))hit.push('LtoR');
    if(right.touches(l.g))hit.push('RtoL');
    for(const part of panel){
      if(part.touches(left.g))hit.push('L'+part.name);
      if(part.touches(right.g))hit.push('R'+part.name);
    }
    expect(hit).toEqual([]);
    expect(space()).toBeLessThan(talking);
    expect(Math.max(angle('left'),angle('right'))).toBeLessThan(60);
    // The hands should come to rest at the intended surface: the yoke,
    // the opposite palm, or the jacket at the waist, respectively.
    const cloth=id==='daiyu'?'body_Woven_silk':'ming_11_front1';
    const target=id==='baochai'?left:panel.find(part=>part.name===cloth)!;
    const pts=right.g.attributes.position,v=new Vector3();
    let distance=.012;
    for(let i=0;i<pts.count;i+=4){
      v.fromBufferAttribute(pts,i);
      const nearest=target.g.boundsTree?.closestPointToPoint(v,undefined,0,distance);
      if(nearest)distance=Math.min(distance,nearest.distance);
    }
    expect(distance).toBeLessThan(.01);
  }
  finish.dispose();view.dispose();
});
