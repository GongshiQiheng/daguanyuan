import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Box3,Mesh,PerspectiveCamera,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt,type Performance} from '../src/repertory/director';
import {holdsVolume} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {makeVisitObjects} from '../src/repertory/VisitScene';
import {bookStand,casket,catchOnQuilt,deskTop,hasVisitObjects,land,quiltTop,release,toss,
  visitObjectFrame,visitObjectMark,visitPlace,type Piece} from '../src/repertory/visitObjects';
import {readActor} from './performerFixture';
import {readSet} from './setFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(chapter:number,compact=false){
  const scene=data.scenes.find(s=>s.chapter===chapter&&s.id.endsWith('.revisit'))!;
  return stagePlan(scene,scene.beats[0],ids,compact)!;
}
const visits=[14,60,73,89,90,118];

function player(p:Performance,id:string){
  const {root,rig}=readActor(id);
  const a=p.visible.find(a=>a.id===id)!;
  function play(t:number){
    poseActor(rig,root,p,a,t,false,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
  }
  return {rig,root,play};
}

describe('objects in the selected six excerpts',()=>{
  it('does not take over other scenes, saved actors, or the portrait lens',()=>{
    expect(data.scenes.flatMap(s=>s.beats.map(b=>stagePlan(s,b,ids,false))).filter(
      p=>p&&hasVisitObjects(p)).map(p=>p!.scene.chapter)).toEqual(visits);
    for(const n of visits){
      const p=shot(n);
      expect(visitObjectFrame(p,.23,'portrait',1.78)).toBeUndefined();
      expect(visitObjectMark({...p,id:'saved.ensemble/visit'},p.visible[0],.23)).toBeUndefined();
    }
  });
  it('replaces generic paperwork with only the visible objects and releases their geometry',async()=>{
    const inventory=[
      ['accounts-table','requests','returned-one','returned-two'],['kang-and-quilt','paper-packet'],
      ['open-empty-casket'],['mended-peacock-coat'],['wrapped-garments'],
      ['book-stand','zhuangzi','books-sheyue','books-qiuwen','books-yinger'],
    ];
    for(const [i,n] of visits.entries()){
      const p=shot(n),item=makeVisitObjects(p),set=await readSet(p.set);
      let faces=0,disposed=0;
      try{
        item.update(.43);set.pose(p,.43);
        for(const name of ['desk','paperwork','brush_rest'])expect(set.root.getObjectByName(name)!.visible).toBe(false);
        expect(item.root.children.map(o=>o.name)).toEqual(inventory[i]);
        for(const child of item.root.children){
          const m=child as Mesh;
          faces+=m.geometry.getAttribute('position').count/3;
          m.geometry.addEventListener('dispose',()=>disposed++);
        }
        expect(faces).toBeLessThan(8000);
      }finally{set.dispose();item.dispose()}
      expect(disposed).toBe(inventory[i].length);
    }
    const compact=makeVisitObjects(shot(118,true));
    expect(compact.root.children.map(o=>o.name)).toEqual(['book-stand','zhuangzi','books-sheyue']);
    compact.dispose();
  });

  it('rejects exactly two sheets, lets the packet rest before pickup, and sets the closed book aside',()=>{
    const p=shot(14);
    expect(holdsVolume(p,p.visible[0])).toBe(false);
    for(const piece of ['returned-one','returned-two'] as const){
      expect(visitPlace(piece,release).position[1]).toBeGreaterThan(deskTop+.16);
      expect(visitPlace(piece,land).position[1]).toBeCloseTo(deskTop+.002);
    }
    expect(visitPlace('returned-one',.9).position[0]-visitPlace('returned-two',.9).position[0]).toBeGreaterThan(.2);
    expect(visitPlace('packet',toss).position[0]).toBeLessThan(0);
    expect(visitPlace('packet',catchOnQuilt).position[1]).toBeCloseTo(quiltTop+.026);
    expect(visitPlace('packet',.606)).toEqual(visitPlace('packet',.728));
    expect(visitPlace('packet',.966).position[1]).toBeGreaterThan(.97);
    for(const [n,names,y] of [[14,['returned-one','returned-two'],deskTop],
      [60,['paper-packet'],quiltTop],[118,['zhuangzi'],bookStand]] as const){
      const item=makeVisitObjects(shot(n));
      item.update(.661);
      item.update(.06);
      item.update(n===60?.66:.907);
      for(const name of names){
        const box=new Box3().setFromObject(item.root.getObjectByName(name)!);
        expect(Math.abs(box.min.y-y)).toBeLessThan(.002);
      }
      item.dispose();
    }
  });

  it('keeps Pinger outside the first delivery even after replaying the second',()=>{
    const p=shot(90),actor=player(p,'pinger');
    for(const t of [.78,.31,.96,.003,.399,.4]){
      actor.play(t);expect(actor.root.visible).toBe(t>=.4);
    }
    const m=actorMark(p,p.visible.find(a=>a.id==='pinger')!,.4);
    for(const aspect of [1.78,.53])for(const lens of ['director','wide'] as const){
      const f=viewAt(p,.4,aspect,lens),camera=new PerspectiveCamera(f.fov,aspect,.01,88);
      camera.position.fromArray(f.eye);camera.lookAt(...f.aim);camera.updateMatrixWorld(true);
      expect(new Vector3(m.x-.28,1.03,m.z).project(camera).x).toBeGreaterThan(1);
    }
  });

  it('lets Pinger enter ahead of Fenger after the first refusal',()=>{
    const p=shot(90),people=['pinger','fenger'].map(id=>player(p,id));
    for(const t of [.50,.52,.55,.57,.6,.64,.73,.88]){
      const f=viewAt(p,t,1.78,'director'),cam=new PerspectiveCamera(f.fov,1.78,.01,88);
      cam.position.fromArray(f.eye);cam.lookAt(...f.aim);cam.updateMatrixWorld(true);
      const [a,b]=people.map(w=>{
        w.play(t);
        return w.rig.eyes.getWorldPosition(new Vector3()).project(cam).x;
      });
      expect(b-a).toBeGreaterThan(.11);
    }
  });

  it('separates the three book carriers before the cut back to Baochai',()=>{
    const p=shot(118);
    const cast=['qiuwen','sheyue','yinger'].map(id=>player(p,id));
    for(const t of [.01,.175,.243,.372,.454]){
      const f=viewAt(p,t,1.78,'director'),cam=new PerspectiveCamera(f.fov,1.78,.01,88);
      cam.position.fromArray(f.eye);cam.lookAt(...f.aim);cam.updateMatrixWorld(true);
      const x=cast.map(v=>{v.play(t);return v.rig.head.getWorldPosition(new Vector3()).project(cam).x});
      expect(Math.min(x[1]-x[0],x[2]-x[1])).toBeGreaterThan(.145);
      expect(x[2]).toBeLessThan(.917);
    }
  });

  it.each([1.78,.53])('frames the important contacts at aspect %s',aspect=>{
    const moments:[number,Piece|'box',number[]][]=[
      [14,'returned-one',[.416,release,land]],[60,'packet',[.101,toss,catchOnQuilt,.718,.933]],
      [73,'box',[.04,.168]],[89,'peacock',[.026,.26,.596,.814]],
      [90,'clothes',[.203,.633,.94]],[118,'zhuangzi',[.056,.194]],
    ];
    for(const [n,key,times] of moments)for(const t of times){
      const f=viewAt(shot(n,aspect<1),t,aspect,'director'),cam=new PerspectiveCamera(f.fov,aspect,.01,99);
      cam.position.fromArray(f.eye);cam.lookAt(...f.aim);cam.updateMatrixWorld(true);
      const obj=key==='box'?casket:visitPlace(key,t);
      const point=new Vector3(...obj.position).project(cam);
      expect(Math.max(Math.abs(point.x),Math.abs(point.y)),key+' '+t).toBeLessThan(.824);
      expect(Math.abs(point.z)).toBeLessThan(1);
    }
  });
});

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Compare actual fingertips (including the grasp morph) to triangles
// rather than a palm pivot or an object centre. Exercise backward seeks.
type Side='left'|'right';
async function grip(p:Performance,id:string){
  const actor=player(p,id),item=makeVisitObjects(p);
  const doc=await io.read('public/models/characters-stream/'+id+'-low.glb');
  function fingers(side:Side){
    const mesh=doc.getRoot().listNodes().find(n=>n.getName()===id+'_'+side+'Hand')!.getMesh()!;
    const part=mesh.listPrimitives()[0],index=(mesh.getExtras().targetNames as string[]).indexOf('grasp');
    const positions=part.getAttribute('POSITION')!,grasp=part.listTargets()[index].getAttribute('POSITION')!;
    const joint=Object.assign(actor.rig[side+'Hand'],{morphTargetDictionary:{grasp:0},morphTargetInfluences:[0]});
    const cloud=Array.from({length:positions.getCount()},(_,i)=>({
      v:new Vector3().fromArray(positions.getElement(i,[])),d:new Vector3().fromArray(grasp.getElement(i,[])),
    })).filter(({v})=>v.y<actor.rig[side+'Forearm'].userData.handAnchorY+.007);
    return ()=>cloud.map(({v,d})=>v.clone().addScaledVector(d,joint.morphTargetInfluences[0]).applyMatrix4(joint.matrixWorld));
  }
  const left=fingers('left'),right=fingers('right');
  function sample(name:string,side:Side,times:number[]){
    const mesh=item.root.getObjectByName(name) as Mesh,tree=new MeshBVH(mesh.geometry);
    return times.map(t=>{
      actor.play(t);item.update(t);item.root.updateMatrixWorld(true);
      const inv=mesh.matrixWorld.clone().invert();
      const points=side==='left'?left():right();
      return Math.min(...points.map(pt=>tree.closestPointToPoint(pt.applyMatrix4(inv))!.distance));
    });
  }
  return {sample,dispose:item.dispose};
}

describe('streamed fingers and moving surfaces',()=>{
  const cases:[number,string,Side|'both',string,number[]][]=[
    [14,'caiming','both','requests',[.473,.026,.274,.657,.923]],
    [14,'wangxifeng','right','returned-one',[.054,.493,.689,.71]],
    [14,'wangxifeng','left','returned-one',[.396,.532]],
    [60,'fangguan','left','paper-packet',[.327,.031,.478]],
    [60,'fangguan','right','paper-packet',[.082,.16]],
    [60,'jiahuan','right','paper-packet',[.965,.714,.768,.791,.831,.91]],
    [73,'xiuju','left','open-empty-casket',[.056,.091]],
    [89,'mingyan','both','mended-peacock-coat',[.127,.429,.899,.031]],
    [90,'fenger','both','wrapped-garments',[.128,.336,.534,.716,.974]],
    [90,'xingxiuyan','right','wrapped-garments',[.955,.983]],
    [118,'baoyu','both','zhuangzi',[.051,.145,.19]],
    [118,'sheyue','both','books-sheyue',[.036,.247,.436,.712]],
    [118,'qiuwen','both','books-qiuwen',[.036,.247,.436,.712]],
    [118,'yinger','both','books-yinger',[.036,.247,.436,.712]],
  ];
  it.each(cases)('%i %s %s hand follows %s',async(n,id,side,name,times)=>{
    const actor=await grip(shot(n),id);
    try{
      for(const hand of side==='both'?['left','right'] as const:[side]){
        const ds=actor.sample(name,hand,[...times,times[0]]);
        expect(ds.at(-1)).toBeCloseTo(ds[0],7);
        expect(Math.max(...ds)).toBeLessThan(.009);
      }
      if(id==='jiahuan')expect(Math.min(...actor.sample(name,'right',[.425,.478,.54]))).toBeGreaterThan(.04);
    }finally{actor.dispose()}
  });
});
