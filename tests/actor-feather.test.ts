import {CylinderGeometry,Mesh,MeshStandardMaterial,Raycaster,ShaderLib,Vector3,type WebGLRenderer} from 'three';
import {expect,it} from 'vitest';
import {featherWork} from '../src/repertory/actorFeather';
import {featherStitches} from '../src/repertory/actorNeedle';
import {stageCues} from '../src/repertory/sound';
import {embroidery} from '../src/repertory/stageActions';
import {actor,shot} from './actorActionFixture';
import {surface} from './siteActorFixture';

const act=(beat:string)=>shot(beat,'052.revisit');
const steps=(n:number)=>Array.from({length:n+1},(_,i)=>i/n);

it('stitches the taut silk in seven audible passes and only lifts the nap on the brush cue',()=>{
  const work=featherWork(),s=act('stitch'),f=act('finish');
  try{
    const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
    work.robe.material.onBeforeCompile(shader,{} as WebGLRenderer);
    expect(shader.fragmentShader).toContain('6.4*brushed');
    const audible=stageCues(s).filter(c=>c.sound==='stitch');
    expect(audible).toHaveLength(7);
    const cast=new Raycaster();
    for(const [i,{down,lift,point}] of featherStitches.entries()){
      expect(audible[i].at).toBeCloseTo(down,7);
      const pierce=embroidery(s,down);
      expect(pierce.pin).toEqual(point);
      work.update(pierce);
      work.robe.updateMatrixWorld(true);
      cast.set(new Vector3(...point).add(new Vector3(0,.1,0)),new Vector3(0,-1,0));
      const [hit]=cast.intersectObject(work.robe,false);
      expect(hit.point.y-point[1]).toBeCloseTo(.001,5);
      expect(shader.uniforms.repair.value).toBeCloseTo(i/7);
      work.update(embroidery(s,lift));
      expect(shader.uniforms.repair.value).toBeCloseTo((i+1)/7);
      expect(shader.uniforms.brushed.value).toBe(0);
    }
    const at=stageCues(f).find(c=>c.sound==='brush')!.at;
    work.update(embroidery(f,at));
    expect(shader.uniforms.brushed.value).toBeGreaterThan(.2);
    expect(shader.uniforms.brushed.value).toBeLessThan(.8);
    work.update(embroidery(f,1));
    expect(shader.uniforms.brushed.value).toBe(1);
    expect(work.thread.visible).toBe(false);
    work.update(embroidery(act('inspect'),.27));
    expect(work.hoop.visible).toBe(false);
    expect(shader.uniforms.repair.value).toBe(0);
    expect(shader.uniforms.brushed.value).toBe(0);
    expect([work.robe,work.hoop,work.thread].reduce((n,obj)=>n+obj.geometry.index!.count/3,0)).toBeLessThan(9600);
  }finally{work.dispose()}
});

it('hands off the actual silk without passing either palm or sleeve through the fold',async()=>{
  const q=await actor('qingwen',false),b=await actor('baoyu',false);
  const work=featherWork(),cloth=surface(work.robe),p=act('inspect');
  try{
    for(const t of [...steps(84),.475,.2,.604]){
      work.update(embroidery(p,t));
      work.robe.updateMatrixWorld(true);
      cloth.pose();
      for(const a of [q,b]){
        a.sample(p,t);
        for(const part of a.hands)expect(part.touches(cloth.g),'mantle '+t).toBe(false);
      }
      if(t===.475){
        for(const a of [q,b])expect(a.left.distance(cloth.g)).toBeLessThan(.004);
      }
    }
  }finally{q.dispose();b.dispose();work.dispose()}
});

it('keeps the needle and brush between the fingers at the lift, contact, pause and rewind',async()=>{
  const q=await actor('qingwen',false),work=featherWork(),cloth=surface(work.robe),hoop=surface(work.hoop);
  const needle=new Mesh(new CylinderGeometry(.0015,.0008,.082,7),new MeshStandardMaterial());
  const brush=new Mesh(new CylinderGeometry(.0031,.0037,.103,8),new MeshStandardMaterial());
  const dates=featherStitches.flatMap(({pick,down,lift})=>[pick,down,lift]);
  const filament=work.thread.geometry.attributes.position;
  const signature=()=>[...q.rig.rightHand.matrixWorld.elements,...filament.array];
  try{
    for(const beat of ['thread','stitch','finish']){
      const s=act(beat),tool=beat==='stitch'?needle:brush,pin=surface(tool);
      const times=beat==='stitch'?[...steps(91),...dates,dates[7]]:steps(49);
      let earlier:number[]|undefined;
      for(const t of times){
        const frame=embroidery(s,t);
        work.update(frame);
        work.robe.updateMatrixWorld(true);
        cloth.pose();hoop.pose();q.sample(s,t);
        for(const part of q.hands){
          expect(part.touches(cloth.g),beat+' '+t).toBe(false);
          if(work.hoop.visible)expect(part.touches(hoop.g),beat+' hoop '+t).toBe(false);
        }
        if(frame.stitch||frame.end&&t>=.716){
          tool.position.fromArray(frame.pin);tool.position.y+=frame.stitch?.041:.052;
          tool.updateMatrixWorld(true);pin.pose();
          expect(pin.touches(q.right.g),beat+' fingers '+t).toBe(false);
          expect(pin.distance(q.right.g)).toBeLessThan(.0015);
          if(dates.includes(t))expect(q.left.distance(cloth.g)).toBeLessThan(.002);
        }
        if(frame.stitch&&t===dates[7]){
          if(earlier)expect(signature()).toEqual(earlier);
          earlier=signature();
        }
      }
      if(beat==='finish')expect(q.value('blink')).toBeGreaterThan(.81);
    }
  }finally{
    q.dispose();work.dispose();
    for(const tool of [needle,brush]){tool.geometry.dispose();tool.material.dispose()}
  }
});
