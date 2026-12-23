import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Group,Matrix4,Object3D,Vector3} from 'three';
import {osmanthusSpray} from '../src/scene/dailyCrafts';
import {dailyLeaf,dailyStitch,poseDailyHands} from '../src/scene/dailyGestures';
import {dailyPose,dailyStop} from '../src/scene/dailySchedule';
import type {Rig} from '../src/repertory/rig';
import type {Vec3} from '../src/data/types';

type Joint={name:string;translation?:Vec3;rotation?:[number,number,number,number];scale?:Vec3;children?:number[];extras?:object};

/** Parse the same transforms and author-defined palm offsets as the runtime
 * actor, without a browser, Draco mesh decode, or loading the whole play. */
function actor(id:string) {
  const bytes=readFileSync('public/models/characters-stream/'+id+'-low.glb');
  const {nodes,scenes}=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString()) as {nodes:Joint[];scenes:{nodes:number[]}[]};
  const rig:Rig={}, court=new Group(), root=new Group(), object=new Group();
  court.position.set(-31,1.25,17);
  court.add(root);
  root.add(object);
  function add(i:number,parent:Object3D) {
    const node=new Object3D(), n=nodes[i];
    if(n.translation) node.position.fromArray(n.translation);
    if(n.rotation) node.quaternion.fromArray(n.rotation);
    if(n.scale) node.scale.fromArray(n.scale);
    if(n.extras) Object.assign(node.userData,n.extras);
    if(n.name?.startsWith(id+'_')) rig[n.name.slice(id.length+1)]=node;
    parent.add(node);
    n.children?.forEach(child=>add(child,node));
  }
  scenes[0].nodes.forEach(i=>add(i,root));
  const palm=(side:string)=>{
    const fore=rig[side+'Forearm'];
    return fore.localToWorld(new Vector3(0,fore.userData.handAnchorY,0));
  };
  return {court,root,rig,object,palm};
}

describe('garden hand choreography',()=>{
  it('keeps one sheet held in both actual hand chains through the exchange and on the return walk',()=>{
    const stop=dailyStop('qiushuangzhai','day')!, pair=stop.people.map(actor);
    const still=dailyLeaf(stop,0,false);
    expect(still).toEqual(dailyLeaf(stop,38,false));
    expect(still.weights).toEqual([1,1]);
    const states=new Set<string>();
    let last=dailyLeaf(stop,0,true);
    let step=0,error=0;
    for(let n=0;n<=420;n++) {
      const t=.05*n, sheet=dailyLeaf(stop,t,true);
      step=Math.max(step,last.center.distanceTo(sheet.center));
      last=sheet;
      expect(Math.max(...sheet.weights)).toBe(1);
      states.add(sheet.weights.map(w=>w===1?'held':'free').join('/'));
      pair.forEach(({court,root,rig,object,palm},i)=>{
        const pose=dailyPose(stop,t,i,true);
        root.position.fromArray(pose.position);
        root.rotation.y=pose.yaw;
        rig.body.rotation.z=.006*Math.sin(t*1.78)+.011*pose.stride;
        poseDailyHands(rig,root,object,stop,i,pose,t,true);
        if(sheet.weights[i]===1) {
          const finger=court.worldToLocal(palm(i===0?'left':'right'));
          error=Math.max(error,finger.distanceTo(sheet.grips[i]));
        }
      });
    }
    expect(states).toEqual(new Set(['held/free','held/held','free/held']));
    expect(step).toBeLessThan(.11);
    expect(error).toBeLessThan(.003);
  });

  it('matches scaled props to actual adult and child hands and supports still views',()=>{
    for (const place of ['daguanyuan_gate','dicuiting','xiaoxiangguan','daoxiangcun','yihongyuan','hengwuyuan','ouxiangxie','qiushuangzhai']) {
      for(const time of ['day','night'] as const) {
        const stop=dailyStop(place,time);
        stop?.people.forEach((id,index)=>{
          const item=stop.objects[index];
          if(item==='leaf'||item==='none') return;
          const {root,rig,object,palm}=actor(id);
          let error=0;
          for(let i=-1;i<420;i++){
            const seconds=Math.max(0,i*.05);
            const pose=dailyPose(stop,seconds,index,i!==-1);
            root.position.fromArray(pose.position);
            root.rotation.y=pose.yaw;
            rig.body.rotation.z=.006*Math.sin(seconds*1.78)+.011*pose.stride;
            rig.head.rotation.set(0,pose.look,0);
            poseDailyHands(rig,root,object,stop,index,pose,seconds,i!==-1);
            if(item==='volume'||item==='cup') {
              for(const side of ['left','right']) {
                const grip=object.worldToLocal(palm(side));
                const s=side==='left'?-1:1;
                const point=item==='volume'?new Vector3(s*.146,-.029,0):new Vector3(s*.055,s*.024-.014,0);
                error=Math.max(error,grip.distanceTo(point));
              }
            } else if(item==='hoop'||item==='basin'){
              const left=item==='hoop'?new Vector3(-.129,0,0):new Vector3(-.157,-.013,0);
              const right=item==='hoop'?dailyStitch(seconds,i!==-1).grip:new Vector3(.157,-.013,0);
              error=Math.max(error,object.worldToLocal(palm('left')).distanceTo(left),object.worldToLocal(palm('right')).distanceTo(right));
            } else error=Math.max(error,object.worldToLocal(palm('right')).length());
          }
          expect(error,id+' '+item).toBeLessThan(.003);
          expect(object.scale.y).toBeCloseTo(rig.body.getWorldScale(new Vector3()).y);
        });
      }
    }
  });

  it('works five points of a blossom, lifting the tip before shifting and holding still on request',()=>{
    const fixed=dailyStitch(0,false);
    expect(fixed).toEqual(dailyStitch(220,false));
    expect(fixed.rise).toBeGreaterThan(.92);
    const punctures=new Set<string>();
    let prev=dailyStitch(0,true);
    for(let n=1;n<=1200;n++){
      const step=dailyStitch(n/100,true);
      expect(step.tip.distanceTo(prev.tip)).toBeLessThan(.004);
      if(step.point.distanceTo(prev.point)>.0001)expect(step.rise).toBeGreaterThan(.95);
      if(!step.rise){
        expect(step.tip.z).toBeCloseTo(.003);
        punctures.add(step.point.toArray().map(x=>x.toFixed(4)).join('/'));
      }
      expect(step.point.length()).toBeLessThan(.11);
      prev=step;
    }
    expect(punctures.size).toBe(5);
  });

  it('keeps blossoms in front of the actual face and both working rims clear of the bodice',()=>{
    const spray=osmanthusSpray();
    for(const [place,time,index] of [['daguanyuan_gate','day',1],['dicuiting','day',0],['yihongyuan','night',1]] as const){
      const stop=dailyStop(place,time)!;
      const id=stop.people[index],{root,rig,object}=actor(id);
      const bytes=readFileSync('public/models/characters-stream/'+id+'-low.glb');
      const data=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
      const item=stop.objects[index];
      const name=item==='sprig'?'face':'body_Woven_silk';
      const node=data.nodes.find((n:Joint)=>n.name===id+'_'+name);
      const front=data.accessors[data.meshes[node.mesh].primitives[0].attributes.POSITION].max[2];
      const phase=[...id].reduce((sum,c)=>sum+c.charCodeAt(0),0)%11;
      const v=new Vector3(),local=new Matrix4();
      let clearance=Infinity,look=0,high=-Infinity,low=Infinity;
      for(let i=0;i<420;i++){
        const t=i*.05,p=dailyPose(stop,t,index,true);
        root.position.fromArray(p.position);
        root.rotation.y=p.yaw;
        const breath=Math.sin(t*1.78+phase);
        rig.body.rotation.z=.006*breath+.011*p.stride;
        rig.head.rotation.set(.015+.023*breath+.038*p.voice*Math.sin(t*4)+.11*p.nod,p.look+.071*Math.sin(t*.59+phase),-.035*p.voice);
        poseDailyHands(rig,root,object,stop,index,p,t,true);
        root.updateMatrixWorld(true);
        look=Math.max(look,rig.rightEye.rotation.x);
        high=Math.max(high,object.position.y);low=Math.min(low,object.position.y);
        local.copy(rig[name].matrixWorld).invert().multiply(object.matrixWorld);
        if(item==='sprig'){
          for(const [a,b,radius] of spray){
            for(const endpoint of [a,b])clearance=Math.min(clearance,v.copy(endpoint).applyMatrix4(local).z-radius-front);
          }
        }else{
          for(let j=0;j<32;j++){
            const angle=Math.PI*j/16;
            if(item==='hoop')v.set(.129*Math.cos(angle),.129*Math.sin(angle),0);
            else v.set(.156*Math.cos(angle),0,.156*Math.sin(angle));
            clearance=Math.min(clearance,v.applyMatrix4(local).z-.008-front);
          }
        }
      }
      expect(look,id).toBeGreaterThan(.055);
      expect(high-low,id).toBeGreaterThan(item==='hoop'?.008:.05);
      expect(clearance,id).toBeGreaterThan(.003);
    }
  });
});
