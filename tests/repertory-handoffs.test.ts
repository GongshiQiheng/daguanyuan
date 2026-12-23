import {stillPhase} from '../src/repertory/stagePhase';
import {readFileSync} from 'node:fs';
import {Euler,PerspectiveCamera,Quaternion,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt} from '../src/repertory/director';
import {chestTipping,contacts,fanSector,fanTear,flowerLot,handover} from '../src/repertory/movement';
import {poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,id:string,compact=false){
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===id)!,available,compact)!;
}

const transfers=[
  ['023.read-west','share','baoyu','daiyu'],
  ['034.revisit','deliver','qingwen','daiyu'],
  ['048.learn-poetry','teach','zijuan','xiangling'],
  ['076.tea','pass','miaoyu','daiyu'],
];
const beats=[
  ...transfers.map(([code,id])=>[code,id]),
  ['031.revisit','tear'],['031.revisit','another'],['062.skirt','moment'],
  ['063.flower-lots','draw'],['063.flower-lots','sing'],['063.flower-lots','return'],
  ['074.search-chest','open'],['074.search-chest','empty'],['074.tanchun-protest','protest'],
];
function requiredHands(id:string,t:number){
  switch(id){
    case 'draw':return t>=.184?1:0;
    case 'return':return t<=.383||t>=.718?1:0; // in flight between the two
    case 'open':return t>=.124&&t<=.688?2:0;
    case 'empty':return t>=.055&&t<=.495?2:0;
    case 'protest':return t>=.541&&t<=.661?1:0;
    default:return 1;
  }
}

describe('stage handoffs with the streamed performers',()=>{
  it.each(beats)('%s / %s keeps full grips in reach and on screen', (code,id)=>{
    let worst=0,nearest=Infinity,margin=0,clearance=Infinity;
    for(const compact of [false,true]){
      const p=shot(code,id,compact);
      const cast=p.visible.map(a=>({
        a,...readActor(a.id,costume(p.scene,id,a.id)),
        variation:[...a.id].reduce((n,c)=>n+c.charCodeAt(0),0)%7,
      }));
      const aspect=compact?.55:16/9;
      const camera=new PerspectiveCamera(40,aspect,.04,125);
      for(let i=0;i<=121;i++){
        const still=i===121,t=still?stillPhase(p):i/120;
        const frame=viewAt(p,t,aspect,'director');
        camera.position.fromArray(frame.eye);
        camera.lookAt(...frame.aim);
        camera.fov=frame.fov;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const anchors:Vector3[]=[];
        for(const {a,rig,root,variation} of cast){
          const grips=contacts(p,a.id,t).filter(c=>c.weight>=.999);
          if(!grips.length&&id!=='protest'&&id!=='return')continue;
          poseActor(rig,root,p,a,t,still,variation,null,null);
          for(const grip of grips){
            const hand=palm(rig,grip.side);
            worst=Math.max(worst,hand.distanceTo(new Vector3(...grip.point)));
            for(const other of anchors)nearest=Math.min(nearest,hand.distanceTo(other));
            anchors.push(hand);
            const point=hand.clone().project(camera);
            margin=Math.max(margin,Math.abs(point.x),Math.abs(point.y));
          }
        }
        expect(anchors.length).toBeGreaterThanOrEqual(requiredHands(id,t));
        if(id==='return'&&t<=.18){
          // During the approach Xiangyun's partial reach must also clear
          // Baoyu's palm, which is still holding the foot of the slip.
          const giver=palm(cast.find(c=>c.a.id==='baoyu')!.rig,'left');
          const taking=palm(cast.find(c=>c.a.id==='xiangyun')!.rig,'right');
          nearest=Math.min(nearest,giver.distanceTo(taking));
        }
        if(id==='protest'){
          const hand=palm(cast.find(c=>c.a.id==='tanchun')!.rig,'right');
          const head=cast.find(c=>c.a.id==='wangshanbaojia')!.rig.head.localToWorld(new Vector3(0,.06,0));
          clearance=Math.min(clearance,head.distanceTo(hand));
        }
      }
    }
    expect(worst).toBeLessThan(.003);
    expect(nearest).toBeGreaterThan(.06);
    expect(margin).toBeLessThan(.94);
    if(id==='protest')expect(clearance).toBeGreaterThan(.16);
  });

  it.each(transfers)('transfers a single object in %s / %s', (code,id,from,to)=>{
    const p=shot(code,id);
    expect(handover(p,0)?.owner).toBe(from);
    expect(handover(p,.46)).toMatchObject({giver:from,receiver:to,owner:to,sending:1,taking:1});
    expect(handover(p,1)?.owner).toBe(to);
    for(let i=0;i<=120;i++){
      const t=i/120,transfer=handover(p,t)!;
      expect(contacts(p,transfer.owner,t).some(c=>c.weight===1)).toBe(true);
    }
  });

  it('keeps the book in front of Zijuan for the entire entrance',()=>{
    const p=shot('048.learn-poetry','teach');
    const a=p.visible.find(c=>c.id==='zijuan')!;
    for(let i=0;i<=21;i++){
      const t=i/100,mark=actorMark(p,a,t),[x,,z]=handover(p,t)!.position;
      expect(x-mark.x).toBeCloseTo(.351*Math.sin(mark.yaw));
      expect(z-mark.z).toBeCloseTo(.351*Math.cos(mark.yaw));
    }
    expect(handover(p,.21)!.position[2]-handover(p,0)!.position[2]).toBeGreaterThan(1);
  });

  it.each(['tear','another'])('grips a different pleated sector in each hand during %s',id=>{
    const p=shot('031.revisit',id);
    for(const t of [fanTear(p,0).start,fanTear(p,0).start+.08,1]){
      const hands=contacts(p,'qingwen',t);
      expect(hands).toHaveLength(2);
      for(const c of hands){
        const index=c.side==='left'?-1:1;
        const sector=fanSector(fanTear(p,t),t,index);
        const local=new Vector3(...c.point).sub(new Vector3(...sector.position))
          .applyQuaternion(new Quaternion().setFromEuler(new Euler(...sector.rotation)).invert());
        const angle=index*Math.atan2(local.x,local.y+.075);
        expect(angle).toBeGreaterThan(.416);
        expect(angle).toBeLessThan(1.04);
        expect(Math.hypot(local.x,local.y+.075)).toBeGreaterThan(.081);
        expect(Math.hypot(local.x,local.y+.075)).toBeLessThan(.211);
        expect(Math.abs(local.z)).toBeLessThan(.01);
      }
    }
  });

  it('draws the peony slip from the tube and releases it before the catch',()=>{
    const draw=shot('063.flower-lots','draw'),back=shot('063.flower-lots','return');
    expect(flowerLot(draw,0).point).toEqual([-.291,.916,.405]);
    expect(flowerLot(draw,.57).point[1]).toBeGreaterThan(1.15);
    expect(back.visible.flatMap(a=>contacts(back,a.id,.51))).toHaveLength(0);
    expect(contacts(back,'baochai',1)[0].point).toEqual(flowerLot(back,1).point);
  });

  it('keeps both hands at the base before the lift and throughout the turn',()=>{
    const p=shot('074.search-chest','empty');
    for(const t of [.055,.12,.26,.35,.465,.495]){
      const {angle,lift,depth}=chestTipping(t);
      const hands=contacts(p,'qingwen',t);
      expect(hands).toHaveLength(2);
      for(const hand of hands){
        const local=new Vector3(...hand.point).sub(new Vector3(0,.37+lift,.712+depth))
          .applyAxisAngle(new Vector3(1,0,0),-angle);
        expect(local.x).toBeCloseTo(hand.side==='left'?-.35:.35);
        // Palm centres wrap around the bottom corner as the case rotates.
        expect(local.y+.37).toBeGreaterThan(.01);
        expect(local.y+.37).toBeLessThan(.07);
        expect(local.z+.712).toBeGreaterThan(.35);
        expect(local.z+.712).toBeLessThan(.39);
      }
    }
  });
});
