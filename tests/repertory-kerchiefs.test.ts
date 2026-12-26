import {Group,MathUtils,Mesh,Raycaster,Vector3} from 'three';
import {expect,it,vi} from 'vitest';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {courtProgram} from '../src/repertory/courtProgram';
import {answerShot,laterVisit} from '../src/repertory/replies';
import {oldKerchiefs} from '../src/repertory/KerchiefPair';
import {afterDelivery,deliverShot,examineShot,poemShot,railingShot} from '../src/repertory/oldKerchiefs';
import {brushTip,contacts,handover} from '../src/repertory/movement';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stillPhase} from '../src/repertory/stagePhase';
import {finishActor} from '../src/repertory/actorFinish';
import {rigOf} from '../src/repertory/rig';
import {readActor} from './performerFixture';
import {readModel,surface} from './siteActorFixture';
import {readSet} from './setFixture';

const book={...catalogue,fiction} as Repertory;
const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(key:string){
  const [sceneId,beatId]=key.split('/');
  const scene=book.scenes.find(s=>s.id===sceneId)!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beatId)!,available,false)!;
}
const door=book.fiction!.variations.find(f=>f.sceneId==='original80.026.closed-door')!;
const bridge=courtProgram(book,laterVisit(door,door.options[0].id,null)!);
const replies=bridge.reply!.route.choices.flatMap(c=>courtProgram(book,answerShot(bridge.reply!,c.id)!).scores);

it('keeps the two hems in place through every reply and on a backwards seek',()=>{
  const prop=oldKerchiefs(bridge.scores[1]);
  const dispose=[prop.mesh.geometry,prop.mesh.material].map(o=>vi.spyOn(o,'dispose'));
  function snapshot({mesh,update}:typeof prop,t:number){
    update(t);mesh.updateMatrixWorld();
    return {owner:mesh.userData.owner,transform:mesh.matrixWorld.toArray(),
      vertices:mesh.geometry.attributes.position.array.slice()};
  }
  try{
    const desk=snapshot(prop,1);
    expect(desk.owner).toBe('daiyu');
    const half=snapshot(prop,.682);
    expect(snapshot(prop,.2).owner).toBe('qingwen');
    expect(snapshot(prop,.682)).toEqual(half);
    expect(snapshot(prop,1)).toEqual(desk);
    expect(replies).toHaveLength(6);
    for(const p of replies){
      expect(afterDelivery(p.id)).toBe(true);
      const next=oldKerchiefs(p);
      try{expect(snapshot(next,stillPhase(p))).toEqual(desk)}
      finally{next.dispose()}
    }
    expect(afterDelivery('original80.026.closed-door/if-message-ask')).toBe(false);
  }finally{prop.dispose()}
  for(const spy of dispose)expect(spy).toHaveBeenCalledTimes(1);
});

it('lets Qingwen glance at the pair on the desk before answering',()=>{
  const p=replies.find(s=>s.id===examineShot)!,a=p.visible.find(c=>c.id==='qingwen')!;
  const {rig,root}=readActor(a.id,a.id);
  const target=new Vector3(.035,.78,.517);
  function error(t:number){
    poseActor(rig,root,p,a,t,false,actorPhase(a.id),null,null);
    root.updateMatrixWorld(true);
    return Math.max(...[rig.leftEye,rig.rightEye].map(eye=>MathUtils.radToDeg(
      eye.getWorldDirection(new Vector3()).angleTo(target.clone().sub(eye.getWorldPosition(new Vector3()))))));
  }
  expect(error(.34)).toBeLessThan(4);
  expect(error(.95)).toBeGreaterThan(30);
  expect(error(.34)).toBeLessThan(4);
});

async function hands(p:Performance){
  const cast=[];
  for(const a of p.visible){
    const model=await readModel(a.id+'-low'),root=new Group();
    root.add(model);
    const finish=finishActor(model,a.id,a.id),rig=rigOf(model,a.id);
    const palms=(['left','right'] as const).map(side=>({side,skin:surface(rig[side+'Hand'] as Mesh)}));
    cast.push({a,root,rig,finish,palms});
  }
  return cast;
}

it.each([railingShot,deliverShot,poemShot])('fits both folds to the streamed hands and actual furniture in %s',async key=>{
  const p=shot(key),cast=await hands(p),prop=oldKerchiefs(p);
  const cloth=surface(prop.mesh),split=prop.mesh.geometry.attributes.position.count/2;
  const under=surface(prop.mesh,a=>a<split),over=surface(prop.mesh,a=>a>=split);
  const set=key===railingShot?null:await readSet('study');
  const furniture:ReturnType<typeof surface>[]=[];
  try{
    set?.pose(p,.5);
    set?.root.updateMatrixWorld(true);
    for(const name of ['desk','brush_rest','paperwork']){
      const item=set?.root.getObjectByName(name);
      if(item?.visible)item.traverse(o=>{
        if(o instanceof Mesh){const s=surface(o);s.pose();furniture.push(s)}
      });
    }
    if(set)expect(furniture.length).toBeGreaterThan(0);
    let far=0;
    const phases=key===deliverShot?[0,.07,.25,.3,.317,.325,.345,.46,.53,.612,.64,.667,.675,.71,.75,.785,.817,1]:
      [0,.07,.126,.222,.328,.446,.54,.61,.76,.864,1];
    for(const [index,t] of [...phases,stillPhase(p)].entries()){
      const still=index===phases.length;
      prop.update(t);prop.mesh.updateMatrixWorld();
      cloth.pose();under.pose();over.pose();
      expect(under.touches(over.g)).toBe(false);
      for(const s of furniture)expect(cloth.touches(s.g)).toBe(false);
      if(key===deliverShot)expect(prop.mesh.userData.owner).toBe(handover(p,t)!.owner);
      if(key===poemShot){
        const [x,y,z]=brushTip(p,t);
        const hit=new Raycaster(new Vector3(x,y,z),new Vector3(0,-1,0)).intersectObject(prop.mesh)[0];
        expect(hit.distance).toBeLessThan(.01);
        expect(hit.face!.a).toBeGreaterThanOrEqual(split);
      }
      for(const {a,root,rig,finish,palms} of cast){
        poseActor(rig,root,p,a,t,still,actorPhase(a.id),null,null);
        finish.update(t*p.beat.durationMs/1000,still);
        root.updateMatrixWorld(true);
        const grip=contacts(p,a.id,t);
        for(const {side,skin} of palms){
          skin.pose();
          expect(skin.touches(cloth.g)).toBe(false);
          for(const s of furniture)expect(skin.touches(s.g)).toBe(false);
          if(grip.some(c=>c.side===side&&c.weight===1)||key===poemShot&&side==='left'){
            far=Math.max(far,skin.distance(cloth.g));
          }
        }
        expect(palms[0].skin.touches(palms[1].skin.g)).toBe(false);
      }
    }
    expect(far).toBeGreaterThan(0);
    expect(far).toBeLessThan(.006);
  }finally{
    cast.forEach(c=>c.finish.dispose());
    prop.dispose();
    set?.dispose();
  }
},15000);
