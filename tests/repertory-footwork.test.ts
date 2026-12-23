import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,type Performance} from '../src/repertory/director';
import {prepareFootwork} from '../src/repertory/footwork';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const ids=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

function shot(code:string){
  const [name,beat='moment']=code.split('/');
  const scene=data.scenes.find(s=>s.id.endsWith('.'+name))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,ids,false)!;
}

async function performer(p:Performance,id:string){
  const a=p.visible.find(v=>v.id===id)!;
  const look=costume(p.scene,p.beat.id,id);
  const {rig,root}=readActor(id,look);
  const doc=await io.read('public/models/characters-stream/'+look+'-low.glb');
  const shoes=[rig.leftLeg,rig.rightLeg].map(leg=>{
    const part=doc.getRoot().listNodes().find(n=>n.getName()===leg.name+'_Woven_silk')!.getMesh()!.listPrimitives()[0];
    const geometry=new BufferGeometry(),pos=part.getAttribute('POSITION')!;
    geometry.setAttribute('position',new Float32BufferAttribute(pos.getArray()!,3));
    geometry.setIndex(Array.from(part.getIndices()!.getArray()!));
    const boot=new Mesh(geometry);
    leg.add(boot);
    const sole=Array.from({length:pos.getCount()},(_,i)=>new Vector3().fromArray(pos.getElement(i,[])))
      .sort((v,w)=>v.y-w.y)[0];
    return {leg,boot,geometry,sole,base:leg.position.clone()};
  });
  function pose(t:number,still=false,score=p){
    poseActor(rig,root,score,a,t,still,actorPhase(id),null,null);
    root.updateMatrixWorld(true);
    return shoes.map(({leg,sole})=>sole.clone().applyMatrix4(leg.matrixWorld));
  }
  return {a,rig,root,shoes,pose};
}

describe('stage-space steps, measured on the streamed shoe and gaiter vertices',()=>{
  it.each([
    ['003.arrival/porters','daiyu'],['003.first-meeting/return','baoyu'],
    ['027.visitors','siqi'],['037.poetry-club/gather','baoyu'],['037.poetry-club/gather','liwan'],
    ['049.snow-gathering','daiyu'],['050.snow-hill','jiamu'],['072.revisit','yuanyang'],
    ['085.revisit','xueyima'],['097.revisit/old-cloth','xueyan'],['099.trust','jiazheng'],
    ['102.departure','tanchun'],['119.revisit','qiaojie'],['119.revisit','pinger'],
  ])('grounds the stance foot in %s, %s',async(code,id)=>{
    const p=shot(code);
    const {a,rig,root,shoes,pose}=await performer(p,id);
    const detach=prepareFootwork(rig,p,a)!;
    const frames=Math.ceil(p.beat.durationMs*.06);
    let drift=0,oldDrift=0,worst=0,lowest=Infinity,support=0,hemRadius=0,pathError=0;
    const peak=[0,0],point=new Vector3(),local=new Matrix4();
    let prev:Vector3[]|undefined,prevOld:Vector3[]|undefined;
    const slip=(v:Vector3[],last:Vector3[])=>Math.min(...v.map((f,j)=>f.distanceTo(last[j])));
    for(let i=0;i<=frames;i++){
      const t=i/frames,mark=actorMark(p,a,t),feet=pose(t);
      pathError=Math.max(pathError,Math.hypot(root.position.x-mark.x,root.position.z-mark.z),Math.abs(root.rotation.y-mark.yaw));
      // Reconstruct the previous clock-driven hip rotation on the same
      // root, body and sole landmarks. Count the quieter foot each frame.
      const stride=mark.stride>.02?Math.sin(t*p.beat.durationMs*.00815)*mark.stride:0;
      const old=shoes.map(({base,sole},j)=>sole.clone().applyMatrix4(
        local.makeRotationX((j?-1:1)*stride*.164).setPosition(base)).applyMatrix4(rig.body.matrixWorld));
      if(prev&&prevOld){
        const step=slip(feet,prev);
        worst=Math.max(worst,step);drift+=step;oldDrift+=slip(old,prevOld);
      }
      prev=feet;prevOld=old;
      const soles=shoes.map(({leg,boot,base},j)=>{
        let min=Infinity;
        const target=boot.geometry.morphAttributes.position![0];
        const sy=base.y/.66;
        local.copy(rig.skirt.matrixWorld).invert().multiply(leg.matrixWorld);
        for(let k=0;k<target.count;k++){
          boot.getVertexPosition(k,point).applyMatrix4(leg.matrixWorld);
          min=Math.min(min,point.y);
          if(target.getX(k)===0)continue;
          boot.getVertexPosition(k,point).applyMatrix4(local);
          // Approximate long-skirt cross-section. This guards against the
          // rigid gaiter poking through, not every thread of embroidery.
          if(point.y>.078*sy)hemRadius=Math.max(hemRadius,Math.hypot(point.x/.225,point.z/.142)/sy);
        }
        peak[j]=Math.max(peak[j],min);
        return min;
      });
      lowest=Math.min(lowest,...soles);
      support=Math.max(support,Math.min(...soles));
      if(i===0||i===frames)expect(Math.max(...soles)).toBeLessThan(.003);
    }
    expect(pathError).toBeLessThan(1e-7);
    expect(lowest).toBeGreaterThan(0);
    expect(support).toBeLessThan(.003);
    expect(Math.min(...peak)).toBeGreaterThan(.008);
    expect(Math.max(...peak)).toBeLessThan(.032);
    expect(hemRadius).toBeLessThan(1);
    expect(worst).toBeLessThan(.002);
    expect(oldDrift).toBeGreaterThan(.4);
    expect(drift).toBeLessThan(.01*oldDrift);
    detach();
  });

  it('plants both shoes during the wait, repeats seeks and follows distance even if retimed',async()=>{
    const p=shot('119.revisit'),id='pinger';
    const {a,rig,pose}=await performer(p,id);
    const detach=prepareFootwork(rig,p,a)!;
    const at=(t:number,still=false,score=p)=>[...pose(t,still,score),palm(rig,'left'),palm(rig,'right')];
    const frame=at(.804);
    const pause=at(.287);
    expect(Math.max(...pause.slice(0,2).map(point=>point.y))).toBeLessThan(.003);
    const later=at(.356);
    for(const j of [0,1])expect(pause[j].distanceTo(later[j])).toBeLessThan(1e-7);
    expect(Math.max(...pose(.804,true).map(point=>point.y))).toBeLessThan(.003);
    expect(at(.804)).toEqual(frame);
    const faster=at(.804,false,{...p,beat:{...p.beat,durationMs:p.beat.durationMs*.75}});
    for(const j of [0,1])expect(faster[j].distanceTo(frame[j])).toBeLessThan(1e-7);
    detach();
  });

  it('releases private shapes on remount and restores the original rig for a cut to a rescue',async()=>{
    const p=shot('097.revisit/old-cloth'),id='xueyan',rescue=shot('097.revisit/remains');
    const {rig,root,pose,shoes,a}=await performer(p,id);
    for(let i=0;i<2;i++){
      const detach=prepareFootwork(rig,p,a)!;
      let disposed=0;
      for(const {boot,geometry} of shoes){
        expect(boot.geometry).not.toBe(geometry);
        boot.geometry.addEventListener('dispose',()=>disposed++);
        expect(geometry.morphAttributes.position).toBeUndefined();
      }
      pose(.328);
      expect(shoes.some(({boot})=>boot.morphTargetInfluences!.some(w=>Math.abs(w)>.01))).toBe(true);
      detach();
      expect(disposed).toBe(2);
      for(const {boot,geometry} of shoes){
        expect(boot.geometry).toBe(geometry);
        expect(boot.morphTargetInfluences).toBeUndefined();
      }
    }
    const other=readActor(id),actor=rescue.visible.find(c=>c.id===id)!;
    for(const v of [{rig,root},other]){
      poseActor(v.rig,v.root,rescue,actor,.742,false,actorPhase(id),null,null);
      v.root.updateMatrixWorld(true);
    }
    for(const key of ['leftLeg','rightLeg','skirt','head','leftHand','rightHand'])
      expect(rig[key].matrixWorld).toEqual(other.rig[key].matrixWorld);
  });

  it.each([['120.revisit/bows','baoyu'],['047.revisit','xuepan'],['066.swords','jialian'],
    ['003.arrival/curtain','daiyu'],['074.search-chest/open','xiren'],['087.revisit','miaoyu']])(
    'does not replace special staging in %s for %s',(code,id)=>{
      const p=shot(code),a=p.visible.find(c=>c.id===id)!;
      const {rig}=readActor(id,costume(p.scene,p.beat.id,id));
      expect(prepareFootwork(rig,p,a)).toBeUndefined();
    });
});
