import {Mesh,MeshStandardMaterial,PerspectiveCamera,Raycaster,ShaderLib,Vector3,type WebGLRenderer} from 'three';
import {expect,it,vi} from 'vitest';
import life from '../data/canon/garden-life.json';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import {silkBrush,silkCharacters,silkGrid} from '../src/repertory/actorInscription';
import {inscriptionPen} from '../src/repertory/actorPen';
import {siteShots} from '../src/repertory/court';
import {oldKerchiefs} from '../src/repertory/KerchiefPair';
import {brushHold,brushTip} from '../src/repertory/movement';
import {cell} from '../src/repertory/silkInk';
import {stageCues} from '../src/repertory/sound';
import {inscriptionFrame,sitePoint} from '../src/scene/sitePlacements';
import {actor,shot} from './actorActionFixture';
import {surface} from './siteActorFixture';

const score=shot('inscribe','034.revisit');
const moments=silkCharacters.flatMap(c=>[c.pick,c.down,c.lift]);

it('retains the reviewed characters and orders both columns from right to left on the seven sound cues',()=>{
  expect(life.anchors.ink.sceneId+'/'+life.anchors.ink.beatId).toBe(score.id);
  expect(silkCharacters.map(c=>c.char).join('')).toBe(life.inscription.slice(0,2).join(''));
  expect(silkCharacters).toHaveLength(14);
  const cues=stageCues(score).filter(c=>c.sound==='brush');
  expect(cues).toHaveLength(7);
  for(const [j,i] of [0,2,4,6,7,10,13].entries())expect(cues[j].at).toBeCloseTo(silkCharacters[i].down,7);
  for(const [i,c] of silkCharacters.entries()){
    expect(c.cx).toBe(silkCharacters[c.line*7].cx);
    if(c.row)expect(c.cz).toBeGreaterThan(silkCharacters[i-1].cz);
    else if(i)expect(c.cx).toBeLessThan(silkCharacters[i-1].cx);
    if(i)expect(c.pick).toBeGreaterThan(silkCharacters[i-1].lift);
    expect(c.path.every(p=>p.to>p.from)).toBe(true);
    const hover=silkBrush(c.pick),down=silkBrush(c.down);
    expect(hover.index).toBe(i);
    expect(hover.progress).toBe(0);
    expect(hover.tip[1]-c.point[1]).toBeGreaterThan(.005);
    expect(down.tip).toEqual(c.point);
    expect(silkBrush(c.lift).progress).toBeCloseTo(1,7);
  }
});

it('loads one small field of whole glyphs and rewinds on the same silk with no second draw or upload',()=>{
  const text:string[]=[];
  const sheet={width:0,height:0,getContext:()=>({
    measureText:()=>({actualBoundingBoxLeft:0,actualBoundingBoxRight:59,actualBoundingBoxAscent:48,actualBoundingBoxDescent:9}),
    fillText:(char:string)=>text.push(char),
    getImageData:()=>({data:new Uint8ClampedArray(4*sheet.width*sheet.height).fill(255)}),
  })};
  vi.stubGlobal('document',{createElement:()=>sheet});
  try{
    const work=oldKerchiefs(score);
    const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
    work.mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
    const texture=shader.uniforms.silkInk.value,version=texture.version;
    const disposed=vi.fn();
    texture.addEventListener('dispose',disposed);
    try{
      expect(texture.image.data.byteLength).toBeLessThan(120*1024);
      expect(text).toEqual(silkCharacters.map(c=>c.char));
      const w=2*cell;
      for(const c of silkCharacters){
        const x=c.line*cell+Math.floor(c.path[0].x*cell);
        const z=c.row*cell+Math.floor(c.path[0].z*cell);
        expect(texture.image.data[(z*w+x)*2+1]).toBeLessThan(48);
      }
      const {pick,down,lift}=silkCharacters[7];
      for(const [t,value] of [[1,14],[pick,7],[lift,8],[(down+lift)/2,7.5],[0,0]]){
        work.update(t);
        expect(shader.uniforms.silkWritten.value).toBeCloseTo(value);
      }
      expect(texture.version).toBe(version);
      expect(text).toHaveLength(14);
    }finally{work.dispose()}
    expect(disposed).toHaveBeenCalledOnce();
  }finally{vi.unstubAllGlobals()}
});

it('steadies the silk with the left hand and pivots a single tapered shaft between the right fingertips',async()=>{
  const d=await actor('daiyu',false),pen=inscriptionPen(),work=oldKerchiefs(score);
  const shaft=surface(pen.mesh),cloth=surface(work.mesh);
  const hand=d.rig.rightHand as Mesh,rest=hand.geometry.attributes.position;
  const wrist=d.rig.rightForearm.userData.handAnchorY+.065;
  // Separate the opposing pads in the uncurled hand. A close ring finger
  // alone cannot hold a pen.
  const thumb=surface(hand,a=>rest.getX(a)<-.025&&rest.getZ(a)<-.018);
  const index=surface(hand,a=>rest.getX(a)<-.019&&rest.getY(a)<wrist-.113);
  try{
    const ray=new Raycaster(),axis=new Vector3();
    work.mesh.updateMatrixWorld(true);cloth.pose();
    for(const t of [...Array.from({length:127},(_,i)=>i/126),...[...moments].reverse()]){
      const frame=silkBrush(t);
      d.sample(score,t,true);
      pen.update(t);pen.mesh.updateMatrixWorld(true);shaft.pose();
      expect(pen.mesh.position.toArray()).toEqual(brushTip(score,t));
      axis.set(0,1,0).applyQuaternion(pen.mesh.quaternion);
      expect(axis.angleTo(new Vector3(...brushHold(score,t)).sub(pen.mesh.position))).toBeLessThan(.0001);
      expect(shaft.touches(d.right.g),'grip '+t).toBe(false);
      for(const hand of d.hands)expect(hand.touches(cloth.g),'silk '+t).toBe(false);
      if(!moments.includes(t))continue;
      expect(shaft.distance(d.right.g)).toBeLessThan(.001);
      for(const pad of [thumb,index]){
        pad.pose();
        expect(shaft.distance(pad.g)).toBeLessThan(.0011);
      }
      ray.set(pen.mesh.position,new Vector3(0,-1,0));
      const [touch]=ray.intersectObject(work.mesh,false);
      expect(touch.distance).toBeLessThan(.008);
      if(t===silkCharacters[frame.index].down)expect(touch.distance).toBeLessThan(.0001);
    }
    expect(pen.mesh.geometry.index!.count/3).toBeLessThan(680);
  }finally{d.dispose();work.dispose();pen.dispose()}
},10000);

it('keeps all fourteen cells clear of the controls on narrow, tablet and desktop inserts',()=>{
  const cut=siteShots.find(s=>s.sceneId===score.scene.id&&s.beatId==='inscribe')!;
  const place=manifest.places.find(s=>s.id===cut.placeId)! as unknown as ScenePlace;
  for(const [w,h] of [[320,746],[390,844],[768,1024],[1024,768],[1440,846],[870,390]]){
    const camera=new PerspectiveCamera(34,w/h,.04,140);
    for(const t of [...moments,1]){
      const frame=inscriptionFrame(place,cut,w,h,t);
      camera.position.fromArray(frame.position);camera.lookAt(...frame.target);
      camera.fov=frame.vertical;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      for(const c of silkCharacters){
        const project=(r:number)=>new Vector3(...sitePoint(place,cut,[c.cx+r,silkGrid.y,c.cz+r])).project(camera);
        const a=project(-.015),b=project(.015);
        expect(a.x).toBeGreaterThan(-.91);
        expect(b.x).toBeLessThan(.91);
        expect(a.y).toBeLessThan(.73);
        expect(b.y).toBeGreaterThan(-.37);
        expect(.5*h*(a.y-b.y)).toBeGreaterThan(Math.min(h*.045,31));
      }
    }
  }
});
