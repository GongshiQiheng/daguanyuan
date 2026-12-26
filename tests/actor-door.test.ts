import {Matrix4,Mesh,PerspectiveCamera,Vector3} from 'three';
import {expect,it} from 'vitest';
import {siteShots} from '../src/repertory/court';
import {oldKerchiefs} from '../src/repertory/KerchiefPair';
import {stageCues} from '../src/repertory/sound';
import type {Performance} from '../src/repertory/stagePlan';
import {fromSide} from '../src/repertory/viewpoint';
import {siteFrame,sitePoint,tracksShot} from '../src/scene/sitePlacements';
import type {ScenePlace} from '../src/data/types';
import manifest from '../public/scene-manifest.json';
import {readSet} from './setFixture';
import {actor,available,shot} from './actorActionFixture';
import {surface} from './siteActorFixture';

async function entry(){
  const gate=await readSet('gate');
  const piece=(name:string)=>surface(gate.root.getObjectByName(name)!.children[0] as Mesh);
  const bolt=piece('bolt-cedar'),ring=piece('gate_right-metal');
  const panels=[piece('gate_right-cedar'),piece('gate_left-cedar')];
  const metal=[ring,piece('gate_left-metal')];
  return {
    bolt,ring,panels,dispose:gate.dispose,
    sample(p:Performance,t:number,garden=false){
      gate.root.position.z=garden&&!p.beat.id.startsWith('if-')?-.02:0;
      gate.pose(p,t);
      gate.root.updateMatrixWorld(true);
      const parts=[...panels,...metal];
      if(gate.root.getObjectByName('bolt')!.visible)parts.push(bolt);
      for(const part of parts)part.pose();
      return parts;
    },
  };
}
const steps=(n:number)=>Array.from({length:n+1},(_,i)=>i/n);

it('meets the real knocker on the three sound cues, on stage and at the recessed garden gate',async()=>{
  const p=shot('call-1'),d=await actor('daiyu'),gate=await entry();
  try{
    const knocks=stageCues(p).filter(c=>c.sound==='knock').map(c=>c.at);
    expect(knocks).toHaveLength(3);
    for(const garden of [false,true]){
      const parts=gate.sample(p,0,garden);
      for(const t of [...steps(61),...knocks,knocks[0]]){
        d.sample(p,t,garden);
        for(const part of parts)expect(d.left.touches(part.g),'ring '+t).toBe(false);
        if(knocks.includes(t))expect(d.left.distance(gate.ring.g)).toBeLessThan(.003);
      }
    }
    for(const b of ['reply-2','laughter','if-stay','if-face']){
      const next=shot(b);
      for(const t of [...steps(28),.824,.832,.835,.845]){
        d.sample(next,t);
        if(b!=='laughter')continue;
        d.face.pose();
        expect(d.left.touches(d.face.g),'cheek '+t).toBe(false);
        if(t===.835)expect(d.left.distance(d.face.g)).toBeLessThan(.005);
      }
    }
  }finally{d.dispose();gate.dispose()}
},10000);

it('brings a real thumb under the beam, then settles both open hands against the moving doors',async()=>{
  const q=await actor('qingwen'),gate=await entry();
  try{
    const p=shot('if-unbolt');
    for(const t of [...steps(86),.112,.224,.358,.54,.621,.761,.112]){
      const parts=gate.sample(p,t);
      q.sample(p,t);
      for(const test of q.hands)for(const part of parts)
        expect(test.touches(part.g),'bar or panel '+t).toBe(false);
      for(const [i,hand] of [q.right,q.left].entries()){
        if(t>=.112&&t<=.412)expect(hand.distance(gate.bolt.g),'bolt '+t).toBeLessThan(.004);
        if(t>=.53&&t<=.648)expect(hand.distance(gate.panels[i].g),'board '+t).toBeLessThan(.004);
      }
    }
    for(const b of ['if-voice','if-listen','if-own']){
      const next=shot(b);
      for(const t of steps(28)){
        q.sample(next,t);
        const parts=gate.sample(next,t);
        for(const test of q.hands)for(const part of parts)expect(test.touches(part.g),b+' '+t).toBe(false);
        if(t===(b==='if-own'?0:1))expect(q.right.distance(gate.panels[0].g)).toBeLessThan(.004);
      }
    }
    const listen=shot('call-2');
    for(const a of [listen,fromSide(listen,'inner',available)!])for(const t of steps(44)){
      q.sample(a,t);
      q.face.pose();
      expect(q.face.touches(q.right.g)).toBe(false);
    }
  }finally{q.dispose();gate.dispose()}
},10000);

it.each(['baoyu','xiren'])('leaves space for the doors to swing behind the departing guest (%s)',async id=>{
  const p=shot('part','027.farewell'),member=await actor(id),gate=await entry();
  try{
    for(const t of steps(41)){
      const parts=gate.sample(p,t,true);
      member.sample(p,t,true);
      member.coat.pose();
      for(const test of [...member.hands,member.coat])for(const part of parts)
        expect(test.touches(part.g),'closing '+t).toBe(false);
    }
  }finally{member.dispose();gate.dispose()}
});

it('supports the hanging corner from below and releases the folds before settling them on the desk',async()=>{
  const q=await actor('qingwen',false),p=shot('deliver','034.revisit'),prop=oldKerchiefs(p);
  const silk=surface(prop.mesh);
  try{
    for(const t of steps(45).map(t=>.25*t)){
      q.sample(p,t);
      prop.update(t);prop.mesh.updateMatrixWorld();silk.pose();
      expect(q.left.touches(silk.g)||q.sleeve.touches(silk.g),'left '+t).toBe(false);
      if(t<=.07)expect(q.left.distance(silk.g),'grip '+t).toBeLessThan(.006);
    }
  }finally{q.dispose();prop.dispose()}
});

it('reconstructs each response from the current beat and gives the characters different sightlines',async()=>{
  const q=await actor('qingwen'),d=await actor('daiyu');
  try{
    const listen=shot('if-listen'),answer=shot('if-voice');
    q.pose(listen,.91);
    const look=q.rig.rightEye.rotation.x;
    const snapshot=()=>[q.rig.head.matrixWorld.toArray(),q.rig.leftHand.matrixWorld.toArray(),
      q.rig.rightHand.matrixWorld.toArray(),q.rig.skirt.scale.toArray(),(q.rig.face as Mesh).morphTargetInfluences!.slice()];
    const start=snapshot();
    q.pose(answer,.91);
    expect(q.rig.rightEye.rotation.x).toBeLessThan(look-.12);
    q.pose(shot('if-unbolt'),.399);
    q.pose(listen,.91);
    expect(snapshot()).toEqual(start);
    d.pose(shot('if-face'),.89);
    expect(d.value('smile')).toBeGreaterThan(.2);
    d.pose(shot('reply-2'),.89);
    expect(d.value('sorrow')).toBeGreaterThan(.4);
    const poem=shot('inscribe','034.revisit');
    d.pose(poem,4/11);
    expect(d.value('blink')).toBe(1);
    d.pose(poem,4/11,false,true);
    expect(d.value('blink')).toBe(0);
  }finally{q.dispose();d.dispose()}
});

it.each(['call-2','reply-2','laughter'])(
  'keeps the face in view from the correct side of the closed gate through the %s push',async b=>{
    const p=shot(b),id=p.visible[0].id,q=await actor(id);
    const cut=siteShots.find(s=>s.sceneId===p.scene.id&&s.beatId===b)!;
    expect(tracksShot(cut)).toBe(true);
    const place=manifest.places.find(s=>s.id===cut.placeId)! as unknown as ScenePlace;
    const offset=sitePoint(place,cut,[0,0,0]);
    const parts=[q.rig.face,q.rig.head.getObjectByName(id+'_cranium_Combed_dark_hair')] as Mesh[];
    const v=new Vector3(),base=new Matrix4().makeTranslation(...offset);
    try{
      for(const [w,h] of [[320,746],[390,844],[1440,846],[844,390]]){
        const camera=new PerspectiveCamera(42,w/h,.04,140);
        const start=siteFrame(place,cut,w,h,0);
        let first=0;
        for(const t of steps(24)){
          const view=siteFrame(place,cut,w,h,t);
          camera.position.set(...view.position);
          camera.lookAt(...view.target);
          camera.fov=view.vertical;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld(true);
          const range=camera.position.distanceTo(v.set(...view.target));
          expect(range).toBeGreaterThan(1.76);
          expect((view.position[2]-offset[2])*(b==='call-2'?-1:1)).toBeGreaterThan(.25);
          q.pose(p,t,true);
          let low=1,high=-1,edge=0;
          for(const mesh of parts){
            const project=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
              .multiply(base).multiply(mesh.matrixWorld);
            const points=mesh.geometry.attributes.position;
            for(let i=0;i<points.count;i++){
              v.fromBufferAttribute(points,i).applyMatrix4(project);
              low=Math.min(low,v.y);high=Math.max(high,v.y);
              edge=Math.max(edge,Math.abs(v.x));
            }
          }
          expect(edge).toBeLessThan(.86);
          expect(low).toBeGreaterThan(-.19);
          expect(high).toBeLessThan(.86);
          if(t===0)first=high-low;
          if(t===1)expect(high-low).toBeGreaterThan(1.5*first);
        }
        expect(siteFrame(place,cut,w,h,0)).toEqual(start);
      }
    }finally{q.dispose()}
  });

it.each(['deliver','inscribe'])('shows the full silk and both faces through the %s camera move',async beat=>{
  const p=shot(beat,'034.revisit');
  const cut=siteShots.find(s=>s.sceneId===p.scene.id&&s.beatId===beat)!;
  const place=manifest.places.find(s=>s.id===cut.placeId)! as unknown as ScenePlace;
  const players=await Promise.all(p.visible.map(a=>actor(a.id,false)));
  const prop=oldKerchiefs(p),point=new Vector3();
  const origin=new Matrix4().makeTranslation(...sitePoint(place,cut,[0,0,0]));
  expect(tracksShot(cut)).toBe(true);
  try{
    for(const [w,h] of [[320,746],[390,844],[1440,846]]){
      const camera=new PerspectiveCamera(42,w/h,.04,140);
      const start=siteFrame(place,cut,w,h,0);
      let width=0;
      for(const t of steps(24)){
        const view=siteFrame(place,cut,w,h,t);
        camera.position.set(...view.position);
        camera.lookAt(...view.target);
        camera.fov=view.vertical;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        prop.update(t);prop.mesh.updateMatrixWorld();
        for(const player of players)player.pose(p,t,true);
        for(const mesh of [prop.mesh,...players.map(a=>a.rig.face as Mesh)]){
          const clip=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
            .multiply(origin).multiply(mesh.matrixWorld);
          let left=1,right=-1,top=1,bottom=0;
          for(let i=0;i<mesh.geometry.attributes.position.count;i++){
            point.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(clip);
            left=Math.min(left,.5+.5*point.x);right=Math.max(right,.5+.5*point.x);
            top=Math.min(top,.5-.5*point.y);bottom=Math.max(bottom,.5-.5*point.y);
          }
          expect(left).toBeGreaterThan(.05);
          expect(right).toBeLessThan(.95);
          expect(top).toBeGreaterThan(.087);
          // Leave the closing text and choices beneath the cloth.
          expect(bottom).toBeLessThan(t===1?(w<h?.61:.72):.80);
          if(mesh===prop.mesh&&t===0)width=right-left;
          if(mesh===prop.mesh&&t===.5)expect(right-left).toBeGreaterThan(width*(w<h?1.22:1.58));
        }
      }
      expect(siteFrame(place,cut,w,h,0)).toEqual(start);
    }
  }finally{prop.dispose();players.forEach(q=>q.dispose())}
});
