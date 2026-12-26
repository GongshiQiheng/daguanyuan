import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BoxGeometry,BufferGeometry,DataTexture,Float32BufferAttribute,Group,LinearMipmapLinearFilter,Matrix4,Mesh,MeshBasicMaterial,ShaderLib,Texture,Vector3,
  MeshStandardMaterial,type WebGLRenderer} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {GLTFLoader} from 'three-stdlib';
import {expect,it,vi} from 'vitest';
import manifest from '../assets/demo-cast/manifest.json';
import {foldedSilk} from '../src/demo/props/foldedSilk';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {boltAt} from '../src/repertory/alternateDoor';
import type {Repertory,RepertoryActor,RepertoryCue,Variation} from '../src/repertory/data';
import {idleClock} from '../src/repertory/demoActing';
import {fitBrocade} from '../src/repertory/demoBrocade';
import {demoActorDetail} from '../src/repertory/demoCast';
import {fallFold,fallHands,prepareFallFolds} from '../src/repertory/demoFall';
import {fitDemoPortrait} from '../src/repertory/demoPortrait';
import {fitDemoSleeves} from '../src/repertory/demoTailoring';
import {stagePlan,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor,sharedContacts} from '../src/repertory/poseActor';
import {rigOf} from '../src/repertory/rig';
import {forward} from '../src/repertory/staging';
import {viewResources} from '../src/repertory/viewResources';
import {fromSide,windowCloth} from '../src/repertory/viewpoint';

const cast=['daiyu','baoyu','baochai','qingwen','xiaohong','zhuier'];
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const canon:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const gate=canon.scenes.find(s=>s.id==='original80.026.closed-door')!;
const score=stagePlan(gate,gate.beats[0],new Set(cast),false)!;
const basis=new Matrix4();

it('selects the six full outfits and pins the extra three meshes, maps, licences and sources',()=>{
  expect(cast.map(demoActorDetail)).toEqual(cast.map(()=>true));
  expect(['daiyu-early','baoyu-snow','xiangyun','constructor'].some(demoActorDetail)).toBe(false);
  expect(manifest.models.map(m=>m.id)).toEqual(cast.slice(3));
  for(const file of [...manifest.sources,...manifest.inputs,...manifest.models,...manifest.models.flatMap(m=>m.maps)]){
    const raw=readFileSync(file.path);
    expect(raw.length,file.path).toBe(file.bytes);
    expect(createHash('sha256').update(raw).digest('hex'),file.path).toBe(file.sha256);
  }
});

it('uses the pause-aware idle clock only after a shot, resetting on seek and still mode',()=>{
  const clock=idleClock();
  expect(clock(.55,.128,false)).toBe(0);
  expect(clock(1,.64,false)).toBe(0);
  expect(clock(1,.896,false)).toBeCloseTo(2);
  expect(clock(1,.896,false)).toBeCloseTo(2);
  expect(clock(.71,.896,false)).toBe(0);
  expect(clock(1,1.2,false)).toBe(0);
  expect(clock(1,4,true)).toBe(0);
  expect(clock(1,5,false)).toBe(0);
  expect(clock(1,undefined,false)).toBe(0);
});

// Decode the actual Dracos and run Three's rig, morph and material parser.
// Texture names and UV transforms stay in place. No browser or image decode.
async function sourceActor(id:string){
  const path=manifest.models.find(model=>model.id===id)?.path??'public/models/characters-stream/'+id+'.glb';
  const bytes=readFileSync(path),size=bytes.readUInt32LE(12);
  const json=JSON.parse(bytes.subarray(20,20+size).toString());
  const resources:Record<string,Uint8Array>={'@glb.bin':new Uint8Array(bytes.subarray(28+size))};
  for(const {uri} of json.images){
    expect(uri).toMatch(/^\.\.\/\.\.\/textures\/characters-shared\/[a-f0-9]{64}\.(png|webp)$/);
    resources[uri]=new Uint8Array(readFileSync('public/'+uri.slice(6)));
  }
  const doc=await io.readJSON({json,resources});
  for(const ext of doc.getRoot().listExtensionsUsed()){
    if(['KHR_draco_mesh_compression','EXT_texture_webp'].includes(ext.extensionName))ext.dispose();
  }
  const unpacked=await io.writeBinary(doc);
  const loader=new GLTFLoader();
  loader.register(()=>({name:'PoseFixture',loadTexture:async()=>new Texture()}));
  return (await loader.parseAsync(new Uint8Array(unpacked).buffer,'')).scene;
}

function materialCheck(mesh:Mesh<BufferGeometry,MeshStandardMaterial>){
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  mesh.material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

// Three's getVertexPosition evaluates both the active expression and skin.
// Refit an independent index so BVH reordering never changes the player.
function probe(mesh:Mesh){
  const geometry=new BufferGeometry();
  const points=new Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count*3),3);
  geometry.setAttribute('position',points);
  geometry.setIndex(mesh.geometry.index!.clone());
  let tree:MeshBVH;
  const v=new Vector3();
  return {
    geometry,
    update(){
      for(let i=0;i<points.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
        points.setXYZ(i,v.x,v.y,v.z);
      }
      geometry.computeBoundingBox();
      if(tree)tree.refit();
      else{
        tree=new MeshBVH(geometry);
        geometry.boundsTree=tree;
      }
    },
    touches(other:BufferGeometry){return tree.intersectsGeometry(other,basis)},
    distance(point:Vector3){return tree.closestPointToPoint(point)!.distance},
  };
}

function rehearsal(id:string,cue:RepertoryCue):Performance{
  const a:RepertoryActor={id,cue,slot:'center'};
  return {...score,id:'demo.rehearsal/pose',set:'peach',scene:{...gate,id:'demo.rehearsal'},
    beat:{...score.beat,id:'pose',durationMs:5400,actors:[a]},visible:[a]};
}

it.each(cast)('fits only the private %s rig, keeps the wrists attached and reproduces an earlier cue',async id=>{
  const source=await sourceActor(id),views=viewResources();
  const player=cloneActorRig(source);
  views.prepare(player);
  const original=source.getObjectByName(id+'_left_continuousSleeve') as Mesh;
  const left=player.getObjectByName(original.name) as Mesh<BufferGeometry,MeshStandardMaterial>;
  const oldPosition=original.geometry.attributes.position;
  expect(left.geometry.attributes.position).toBe(oldPosition);
  const portrait=fitDemoPortrait(player,id),trim=fitDemoSleeves(player,id);
  const rig=rigOf(player,id,false),root=new Group();
  root.add(player);
  const face=rig.face as Mesh<BufferGeometry,MeshStandardMaterial>;
  const right=rig.rightHand as Mesh<BufferGeometry,MeshStandardMaterial>;
  const eye=rig.rightEye as Mesh<BufferGeometry,MeshStandardMaterial>;
  const other=rig.leftHand as Mesh;
  expect(face.geometry.attributes.position.count).toBeGreaterThan(17000);
  expect(right.geometry.attributes.position.count).toBeGreaterThan(1600);
  expect(left.geometry.attributes.position).not.toBe(oldPosition);
  expect(left.geometry.attributes.samplerBand.count).toBe(oldPosition.count);
  expect(original.geometry.attributes.samplerBand).toBeUndefined();
  expect((source.getObjectByName(right.name) as Mesh).geometry.attributes.color).not.toBe(right.geometry.attributes.color);
  const facePass=materialCheck(face);
  expect(facePass.uniforms).toHaveProperty('faceLandmarks');
  expect(facePass.uniforms).toHaveProperty('samplerFeeling');
  expect(facePass.uniforms).toHaveProperty('samplerLid');
  expect(facePass.vertexShader).toContain('float ridge=');
  expect(facePass.fragmentShader).toContain('float cool=');
  expect(materialCheck(eye).uniforms).toHaveProperty('samplerPupil');
  expect(materialCheck(left).fragmentShader).toContain('samplerThread');
  expect(materialCheck(left).vertexShader).toContain('vCostumeRest');
  expect(materialCheck(left).fragmentShader).toContain('float closeCloth=');
  for(const hand of [right,other]){
    const shapes=hand.geometry.morphAttributes;
    expect(shapes.normal?.length).toBe(shapes.position?.length);
    expect((source.getObjectByName(hand.name) as Mesh).geometry.morphAttributes.normal).toBeUndefined();
    for(const axis of shapes.normal!)expect(axis.array.every(Number.isFinite)).toBe(true);
  }
  const retire=vi.fn();
  left.material.addEventListener('dispose',retire);
  const drop=player.getObjectByName(id+'_cranium_Polished_jade_and_enamel') as Mesh<BufferGeometry,MeshStandardMaterial>;
  if(id!=='baoyu'){
    expect(drop.geometry.attributes.samplerLength.count).toBe(drop.geometry.attributes.position.count);
    expect(materialCheck(drop).uniforms).toHaveProperty('samplerPlumb');
    drop.material.addEventListener('dispose',retire);
  }
  const hands=[probe(other),probe(right)];
  const value=(key:string)=>face.morphTargetInfluences![face.morphTargetDictionary![key]];
  const play=(p:Performance,t:number,still=false,idle=0)=>{
    poseActor(rig,root,p,p.visible[0],t,still,actorPhase(id),null,null,undefined,true,idle);
    portrait.update(p,t,still,idle);
    root.updateMatrixWorld(true);
    return [rig.body,rig.head,eye,other,right].flatMap(o=>o.matrixWorld.toArray())
      .concat(face.morphTargetInfluences!,other.morphTargetInfluences!,right.morphTargetInfluences!);
  };
  const stand=rehearsal(id,'stand'),talk=rehearsal(id,'talk');
  const first=play(talk,.45);
  expect(value('speak')).toBeGreaterThan(0);
  expect(value('round')).toBeGreaterThan(0);
  expect((source.getObjectByName(face.name) as Mesh).morphTargetDictionary?.round).toBeUndefined();
  const hair=player.getObjectByName(id+'_cranium_Combed_dark_hair') as Mesh;
  const originalHair=source.getObjectByName(hair.name) as Mesh;
  expect(hair.geometry.attributes.position).not.toBe(originalHair.geometry.attributes.position);
  expect(Number.isFinite(hair.geometry.boundingSphere!.radius)).toBe(true);
  const brows=rig.brows as Mesh;
  const originalBrow=source.getObjectByName(brows.name) as Mesh;
  expect(originalBrow.morphTargetDictionary?.question).toBeUndefined();
  expect(brows.geometry.morphAttributes.position!.length).toBe(originalBrow.geometry.morphAttributes.position!.length+1);
  expect(brows.morphTargetInfluences![brows.morphTargetDictionary!.question]).toBeGreaterThan(0);
  expect(player.getObjectByName(id+'_innerCollar')!==undefined).toBe(id!=='baoyu');
  play({...talk,demoVoice:null},.45);
  expect(value('speak')).toBe(0);
  expect(value('round')).toBe(0);
  play({...talk,demoVoice:'narrator'},.45);
  expect(value('speak')).toBe(0);
  play({...stand,demoVoice:id},.45);
  expect(value('speak')).toBeGreaterThan(0);
  const final=play(talk,1);
  expect(play(talk,1,false,1.43)).not.toEqual(final);
  expect(value('speak')).toBe(0);
  expect(play(talk,1,true,1.43)).toEqual(play(talk,1,true,0));
  expect(play(talk,1)).toEqual(final);
  play(stand,.42);
  expect(value('speak')).toBe(0);
  play(talk,.45,true);
  expect(value('speak')).toBe(0);
  for(const cue of ['stand','walk','gesture','listen','turn','talk'] as const){
    const p=rehearsal(id,cue);
    for(const t of [.061,.196,.286,.493,.765,.947]){
      const state=play(p,t);
      expect(state.every(Number.isFinite)).toBe(true);
      for(const side of ['left','right']){
        const hand=rig[side+'Hand'],fore=rig[side+'Forearm'];
        const wrist=new Vector3(0,fore.userData.handAnchorY+.065,0);
        expect(hand.localToWorld(wrist.clone()).distanceTo(fore.localToWorld(wrist))).toBeLessThan(.00001);
        expect(rig['cloth_'+side+'Forearm'].quaternion.toArray()).toEqual(fore.quaternion.toArray());
      }
      hands.forEach(probe=>probe.update());
      expect(hands[0].touches(hands[1].geometry),cue+' '+t).toBe(false);
    }
  }
  if(id==='daiyu'){
    play({...talk,demoLine:'smile',demoVoice:id},.76);
    expect(value('smile')).toBeGreaterThan(.5);
    play({...talk,demoLine:'hurt',demoVoice:null},.76);
    expect(value('smile')).toBe(0);
    const head=probe(face);
    for(const beat of gate.beats.filter(beat=>beat.actors.some(a=>a.id===id))){
      const p=stagePlan(gate,beat,new Set(cast),false)!;
      for(const t of [.31,.44,.817,.862,.895,.938]){
        play(p,t);
        for(const contact of sharedContacts(p,p.visible[0],t)){
          if(contact.weight<.999)continue;
          const fore=rig[contact.side+'Forearm'];
          const grip=fore.localToWorld(new Vector3(0,fore.userData.handAnchorY,0));
          expect(grip.distanceTo(new Vector3(...contact.point))).toBeLessThan(.005);
        }
        if(beat.id==='laughter'){
          head.update();hands[0].update();
          expect(head.touches(hands[0].geometry)).toBe(false);
        }
      }
    }
    head.geometry.dispose();
  }
  expect(play(talk,.45)).toEqual(first);
  for(const {geometry} of hands)geometry.dispose();
  trim();portrait.dispose();views.dispose();disposeActorRig(player);
  expect(retire).toHaveBeenCalledTimes(id==='baoyu'?1:2);
  expect(original.geometry.attributes.position).toBe(oldPosition);
});

it.each(cast)('keeps %s embroidery local, sparse, mip-filtered and confined to the fitted clothing',async id=>{
  const source=await sourceActor(id),player=cloneActorRig(source),views=viewResources();
  const get=(name:string)=>player.getObjectByName(id+'_'+name) as Mesh<BufferGeometry,MeshStandardMaterial>;
  const shirt=get('body_Woven_silk'),sleeves=[get('left_continuousSleeve'),get('right_continuousSleeve')];
  const original=(source.getObjectByName(shirt.name) as Mesh).geometry,index=original.index!;
  views.prepare(player);
  const trim=fitDemoSleeves(player,id);
  const stitched=['daiyu','qingwen','baoyu'].includes(id);
  const info=materialCheck(shirt),map=info.uniforms.samplerPlum?.value;
  const retire=vi.fn();
  if(stitched){
    expect(map).toBeInstanceOf(DataTexture);
    expect(map.generateMipmaps).toBe(true);
    expect(map.minFilter).toBe(LinearMipmapLinearFilter);
    expect(map.image.data.byteLength).toBeLessThanOrEqual(512*192*4);
    const pixels=map.image.data as Uint8Array;
    let cover=0;
    for(let i=3;i<pixels.length;i+=4)cover+=pixels[i];
    const density=cover/(pixels.length/4*255);
    expect(density).toBeGreaterThan(.04);
    expect(density).toBeLessThan(.19);
    expect(shirt.geometry.index!.count).toBeLessThan(index.count);
    const uv=shirt.geometry.attributes.samplerSprig;
    expect(uv.count).toBe(shirt.geometry.attributes.position.count);
    expect(uv.array.every(Number.isFinite)).toBe(true);
    let flowers=0,binding=0;
    for(let i=0;i<uv.count;i++){
      if(uv.getZ(i)>0)flowers++;
      if(uv.getZ(i)<0)binding++;
    }
    expect(flowers).toBeGreaterThan(200);
    expect(binding).toBeGreaterThan(60);
    for(const mesh of sleeves){
      const pass=materialCheck(mesh);
      expect(pass.uniforms.samplerPlum.value).toBe(map);
      expect(pass.fragmentShader).toContain('fwidth(vSprig.xy)');
      expect(mesh.geometry.attributes.samplerSprig.count).toBe(mesh.geometry.attributes.position.count);
    }
    map.addEventListener('dispose',retire);
  }else{
    expect(map).toBeUndefined();
    expect(shirt.geometry.index).toBe(index);
    expect(sleeves[0].geometry.attributes.samplerSprig).toBeUndefined();
  }
  trim();views.dispose();disposeActorRig(player);
  expect(retire).toHaveBeenCalledTimes(stitched?1:0);
  expect(original.index).toBe(index);
  expect(original.attributes.samplerSprig).toBeUndefined();
});

it.each(['daiyu','qingwen','baoyu'])('leaves the shipped low-detail %s robe and shader untouched',async id=>{
  const model=await sourceActor(id+'-low');
  const shirt=model.getObjectByName(id+'_body_Woven_silk') as Mesh<BufferGeometry,MeshStandardMaterial>;
  const index=shirt.geometry.index,compile=shirt.material.onBeforeCompile;
  expect(fitBrocade(id,shirt,[])).toBeUndefined();
  expect(shirt.geometry.index).toBe(index);
  expect(shirt.geometry.attributes.samplerSprig).toBeUndefined();
  expect(shirt.material.onBeforeCompile).toBe(compile);
});

it('preserves the existing binding when an unfamiliar tailoring pattern is supplied',()=>{
  const shirt=new Mesh(new BoxGeometry(.3,.4,.2),new MeshStandardMaterial());
  const index=shirt.geometry.index;
  expect(fitBrocade('daiyu',shirt,[])).toBeUndefined();
  expect(shirt.geometry.index).toBe(index);
  expect(shirt.geometry.attributes.samplerSprig).toBeUndefined();
  shirt.geometry.dispose();shirt.material.dispose();
});

it('supports the actual cedar crossbar on two thumbs with four distinct fingers behind it throughout the lift',async()=>{
  const {variations}:{variations:Variation[]}=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
  const beat=variations.find(v=>v.sceneId===gate.id)!.options.flatMap(o=>o.beats).find(b=>b.id==='if-unbolt')!;
  const p=stagePlan(gate,beat,new Set(cast),false)!;
  const raw=readFileSync('public/models/playhouses/gate.glb');
  const glb=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString());
  const cedar=glb.nodes.find((node:{name:string})=>node.name==='bolt-cedar');
  const bounds=glb.accessors[glb.meshes[cedar.mesh].primitives[0].attributes.POSITION];
  const min=new Vector3().fromArray(bounds.min),max=new Vector3().fromArray(bounds.max);
  const size=max.clone().sub(min),center=min.clone().lerp(max,.5);
  const bar=new Mesh(new BoxGeometry(size.x,size.y,size.z),new MeshBasicMaterial()),beam=probe(bar);
  const id='qingwen',source=await sourceActor(id),player=cloneActorRig(source),views=viewResources();
  views.prepare(player);
  const trim=fitDemoSleeves(player,id),rig=rigOf(player,id,false),root=new Group();
  root.add(player);
  const tests=['leftHand','rightHand','left_continuousSleeve','right_continuousSleeve','body_Woven_silk','skirt_Woven_silk']
    .map(name=>probe(player.getObjectByName(id+'_'+name) as Mesh));
  for(const t of [0,.042,.089,.118,.158,.177,.224,.257,.279,.316,.37,.395,.42,.75,.118]){
    poseActor(rig,root,p,p.visible[0],t,false,actorPhase(id),null,null,undefined,true);
    root.updateMatrixWorld(true);
    const {y,z,visible}=boltAt(t);
    if(!visible)continue;
    bar.position.set(center.x,center.y+y,center.z+z);
    bar.updateMatrixWorld(true);
    beam.update();
    for(const [part,test] of tests.entries()){
      test.update();
      expect(test.touches(beam.geometry),'part '+part+' at '+t).toBe(false);
      if(part>1||t<.104)continue;
      const points=test.geometry.attributes.position,contacts=new Set<number>();
      for(let j=0;j<points.count;j++){
        const h=points.getY(j)-min.y-y,d=points.getZ(j)-min.z-z;
        const x=Math.abs(points.getX(j))-.236;
        if(d>.007&&Math.abs(h)<.0021)contacts.add(0);
        if(h>.042&&h<size.y&&Math.abs(d)<.0021)contacts.add(x<-.021?1:x<0?2:x<.024?3:4);
      }
      expect(contacts.size,'digits in contact at '+t).toBe(5);
    }
  }
  const stand=rehearsal(id,'stand');
  poseActor(rig,root,stand,stand.visible[0],.45,false,actorPhase(id),null,null,undefined,true);
  for(const hand of [rig.leftHand,rig.rightHand] as Mesh[]){
    expect(hand.morphTargetInfluences![hand.morphTargetDictionary!.lift]).toBe(0);
    expect((source.getObjectByName(hand.name) as Mesh).morphTargetDictionary?.lift).toBeUndefined();
  }
  for(const test of [...tests,beam])test.geometry.dispose();
  bar.geometry.dispose();bar.material.dispose();trim();views.dispose();disposeActorRig(player);
});

it('passes the folded handkerchief between two physical grips and turns both glances toward the speaker',async()=>{
  const scene=canon.scenes.find(s=>s.id==='original80.027.butterflies')!;
  const beat=scene.beats.find(b=>b.id==='hear')!;
  const available=new Set(cast);
  const p=fromSide(stagePlan(scene,beat,available,false),'inner',available)!;
  const prepare=async(id:string,part:string)=>{
    const player=cloneActorRig(await sourceActor(id)),views=viewResources(),root=new Group();
    views.prepare(player);
    const portrait=fitDemoPortrait(player,id),trim=fitDemoSleeves(player,id);
    const rig=rigOf(player,id,false),hand=probe(rig[part] as Mesh);
    root.add(player);
    return {id,rig,hand,pose(p:Performance,t:number){
      poseActor(rig,root,p,p.visible.find(a=>a.id===id)!,t,false,actorPhase(id),null,null,undefined,true);
      root.updateMatrixWorld(true);
      hand.update();
    },dispose(){
      hand.geometry.dispose();trim();portrait.dispose();views.dispose();disposeActorRig(player);
    }};
  };
  const silk=foldedSilk();
  const x=await prepare('xiaohong','leftHand'),z=await prepare('zhuier','rightHand');
  for(const t of [.22,.39,.43,.447,.46,.48,.5,.53,.55,.59,.78,.91]){
    x.pose(p,t);z.pose(p,t);
    expect(x.hand.touches(z.hand.geometry),'crossed fingers at '+t).toBe(false);
    const {position,giver,receiver}=windowCloth(t);
    const cloth=new Vector3(...position);
    // The two outer corners can touch the palms while the visible pleats
    // above them still float in the gap between finger and thumb.
    if(t>=.46&&t<=.55){
      silk.at(t);
      const edge=silk.leaves[1].geometry.attributes.position,point=new Vector3();
      for (const [actor,sign] of [[z,-1],[x,1]] as const) {
        let closest=Infinity,high=0;
        for(let i=0;i<edge.count;i++) {
          if(edge.getY(i)<.020||edge.getX(i)*sign<=0)continue;
          high=Math.max(high,edge.getY(i));
          closest=Math.min(closest,actor.hand.distance(point.fromBufferAttribute(edge,i).add(cloth)));
        }
        // The giver begins to lower the pleat at t=.53.
        expect(high,actor.id+' fold lift '+t).toBeGreaterThan(t<=.53?.040:.037);
        expect(closest,actor.id+' fingertip gap '+t).toBeLessThan(.0035);
      }
    }
    if(giver>.94)expect(z.hand.distance(cloth.clone().add(new Vector3(-.041,0,0)))).toBeLessThan(.009);
    if(receiver>.94)expect(x.hand.distance(cloth.clone().add(new Vector3(.043,0,0)))).toBeLessThan(.009);
  }
  const pair:Performance={...p,demoVoice:x.id,
    demoBlocking:a=>a.id===x.id?forward(.46,-.71,-1.27,0,-.17,.135):forward(-.513,-.91,1.22,0,.23,.12)};
  x.pose(pair,.52);z.pose(pair,.52);
  for(const [actor,other] of [[x,z],[z,x]]){
    const eye=actor.rig.leftEye,target=other.rig.rightEye.getWorldPosition(new Vector3());
    const gaze=eye.getWorldDirection(new Vector3());
    const expected=target.sub(eye.getWorldPosition(new Vector3())).normalize();
    expect(gaze.dot(expected),actor.id).toBeGreaterThan(.972);
  }
  silk.dispose();x.dispose();z.dispose();
});

it('releases the flower fold, lands on one hand and keeps the shoes and hem on the stage',async()=>{
  const player=cloneActorRig(await sourceActor('baoyu'));
  const views=viewResources(),root=new Group();
  views.prepare(player);
  const portrait=fitDemoPortrait(player,'baoyu'),trim=fitDemoSleeves(player,'baoyu');
  const folds=prepareFallFolds(player),rig=rigOf(player,'baoyu',false);
  root.add(player);
  const base=rehearsal('baoyu','stand');
  const p:Performance={...base,id:'immersive/fall',demoLine:'fall',demoVoice:null,
    beat:{...base.beat,id:'stage-fall'},demoBlocking:()=>forward(-.48,.13,.65)};
  const items=['leftHand','rightHand','leftLeg_Woven_silk','rightLeg_Woven_silk',
    'skirt_Woven_silk','body_Woven_silk','left_continuousSleeve','right_continuousSleeve'];
  const parts=items.map(name=>probe(player.getObjectByName('baoyu_'+name) as Mesh));
  const [support,clutch,,,hem,coat,leftCuff,rightCuff]=parts;
  let release=0;
  for(const t of [0,.1,.17,.28,.341,.385,.42,.46,.498,.53,.57,.601,.626,.66,.69,.72,.77,.82,.936,1]){
    const state=fallHands(t);
    expect(state.release).toBeGreaterThanOrEqual(release);
    release=state.release;
    if(t<=.41)expect(release).toBe(0);
    if(t>=.57)expect(release).toBe(1);
    folds.update(p.beat.id,fallFold(t));
    poseActor(rig,root,p,p.visible[0],t,false,actorPhase('baoyu'),null,null,undefined,true);
    root.updateMatrixWorld(true);
    expect(root.position.y).toBeCloseTo(-state.drop,6);
    for(const side of ['left','right'] as const){
      const at=new Vector3(0,rig[side+'Forearm'].userData.handAnchorY,0);
      expect(rig[side+'Hand'].localToWorld(at).distanceTo(new Vector3(...state[side])),side+t).toBeLessThan(.001);
    }
    for(const [index,part] of parts.entries()){
      part.update();
      expect(part.geometry.boundingBox!.min.y,items[index]+' '+t).toBeGreaterThan(-.001);
    }
    for(const a of [support,clutch]){
      expect(a.touches(hem.geometry)).toBe(false);
      expect(a.touches(coat.geometry)).toBe(false);
    }
    expect(support.touches(clutch.geometry)).toBe(false);
    expect(leftCuff.touches(rightCuff.geometry)).toBe(false);
    if(t>.69){
      expect(rig.leftEye.getWorldPosition(new Vector3()).y).toBeLessThan(.6);
      expect(support.geometry.boundingBox!.min.y).toBeLessThan(.005);
      expect(hem.geometry.boundingBox!.min.y).toBeLessThan(.015);
    }
  }
  for(const part of parts)part.geometry.dispose();
  folds.dispose();trim();portrait.dispose();views.dispose();disposeActorRig(player);
});
