import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {courtProgram} from '../src/repertory/courtProgram';
import {fictionCue} from '../src/repertory/fictionCue';
import {siteShots,type SiteShot} from '../src/repertory/court';
import {actorMark,propState,stagePlan,type Performance} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {flowerLot} from '../src/repertory/movement';
import {prepareSetPose} from '../src/repertory/setPose';
import {variantLine} from '../src/repertory/variantDialogue';
import {festivalLanterns} from '../src/repertory/festivalCraft';
import {placementFor,siteFrame,tracksShot} from '../src/scene/sitePlacements';
import {trimGarden} from '../src/scene/trimGarden';
import {interiorSetting} from '../src/scene/interiorSets';
import {lodgeSetting} from '../src/scene/lodge';
import {pavilionWindow} from '../src/scene/pavilionJoinery';
import {bambooCourtProps} from '../src/scene/bambooCourtJoinery';
import {gateOrchard} from '../src/scene/gateOrchard';
import {doorJoinery} from '../src/scene/moonGate';
import {readSet} from './setFixture';
import {readActor,palm} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
book.fiction=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const programs=book.fiction!.variations.map(f=>{
  const original=siteShots.find(s=>s.sceneId===f.sceneId&&s.beatId===f.after)!;
  const cuts=f.options.flatMap(option=>{
    const run=courtProgram(book,fictionCue(f,option)!);
    return run.scores.map((score,i)=>({score,shot:run.shots[i]}));
  });
  const place=manifest.places.find(m=>m.id===original.placeId) as unknown as ScenePlace;
  return {id:f.sceneId,place,original,cuts};
});
type Program=typeof programs[number];
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function matrix(shot:SiteShot){
  const {base,yaw}=placementFor(shot);
  return new T.Matrix4().makeRotationY(yaw).setPosition(...base);
}

// Use both shipped garden LODs, and add the same location-specific
// dressing as CourtCast. A shutter stays fixed even when the actor steps
// back from it. Every ray below runs in the building's local coordinates.
async function gallery({place,original,cuts}:Program,compact:boolean){
  const score=cuts[0].score;
  const {indoor,night}=placementFor(original);
  const root=new T.Group(),walls=new T.Group(),windows=new T.Group(),cast=new T.Group();
  root.add(walls,cast,windows);
  windows.matrixAutoUpdate=cast.matrixAutoUpdate=false;
  windows.matrix.copy(matrix(original));
  const doc=await io.read('public/'+(compact?place.mobileModel!:place.model));
  const surface=new T.MeshBasicMaterial({side:T.DoubleSide});
  const dispose:Array<()=>void>=[()=>surface.dispose()];
  const add=(name:string,g:T.BufferGeometry,parent=cast)=>{
    const m=new T.Mesh(g,surface);
    m.name=name;
    parent.add(m);dispose.push(()=>g.dispose());
    return m;
  };
  for(const node of doc.getRoot().listNodes())for(const primitive of node.getMesh()?.listPrimitives()??[]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(primitive.getAttribute('POSITION')!.getArray()!,3));
    if(primitive.getIndices())g.setIndex(new T.BufferAttribute(primitive.getIndices()!.getArray()!,1));
    const m=add(node.getName(),g,walls);
    m.matrixAutoUpdate=false;m.matrix.fromArray(node.getWorldMatrix());
  }
  trimGarden(walls,place.id);
  const interior=indoor?interiorSetting(place.id,night):null;
  for(const setting of [interior,lodgeSetting(place.id,compact)])if(setting){
    root.add(setting.root);dispose.push(setting.dispose);
  }
  const screen=score.set==='pavilion'?pavilionWindow():null;
  const bay=score.set==='bamboo'?bambooCourtProps({id:original.sceneId+'/'+original.beatId}):null;
  for(const panel of [screen,bay])if(panel){
    windows.add(panel.root);dispose.push(panel.dispose);
  }
  if(score.set==='gate'){
    const gate=doorJoinery(false);
    add('lattice',gate.wood);add('silk',gate.silk);add('orchard',gateOrchard(compact));
  }
  if(score.set==='threshold'){
    const lantern=festivalLanterns(true,true);
    add('lamp-poles',lantern.wood);add('lamp-lights',lantern.silk);
  }
  // These alternate winter shots have only the empty tabletop.
  if(score.set==='snow')add('table',new T.BoxGeometry(1.375,.054,.445)).position.set(0,.917,.457);
  const objects=new T.Group();
  cast.add(objects);
  if(score.set==='gate'||indoor&&score.set!=='snow'){
    const set=await readSet(score.set);
    const parts=score.set==='gate'?['gate_left','gate_right','bolt']:
      ['desk','brush_rest','paperwork','poetry','timer','supper','chest_lid','lockbox','folds','daybed','pillow'];
    for(const name of parts){
      const obj=set.root.getObjectByName(name);
      if(obj)objects.add(obj.clone(true));
    }
    dispose.push(set.dispose);
  }
  const update=prepareSetPose(objects);
  const indexed=new Set<T.Mesh>(),visible:T.Mesh[]=[];
  return {
    at(p:Performance,t:number,anchor:T.Matrix4){
      cast.matrix.copy(anchor);
      screen?.update(p,t);bay?.update(t);update(p,t);
      root.updateMatrixWorld(true);
      visible.length=0;
      root.traverseVisible(o=>{
        if(!(o instanceof T.Mesh))return;
        if(!indexed.has(o)){
          o.geometry.boundsTree=new MeshBVH(o.geometry);
          for(const mat of Array.isArray(o.material)?o.material:[o.material])mat.side=T.DoubleSide;
          o.raycast=acceleratedRaycast;
          indexed.add(o);
        }
        visible.push(o);
      });
      return visible;
    },
    dispose(){for(const free of dispose)free();},
  };
}

function focused(p:Performance,index:number,t:number){
  const b=p.beat.id;
  // Xiaohong's hand, then the view back through the opened paper window.
  if(b==='if-peek')return index===0||index===1&&(t<.277||t>=.606);
  // The slit of light is the subject for the first instant outside the gate.
  if(b==='if-unbolt')return t<.642||t>.69;
  if(b==='if-face')return index===(t<.531?1:0);
  const line=variantLine(p.scene.id,b);
  return !index||!line||line[2]!=='reverse'&&line[2]!=='across';
}

const leaf=new T.CircleGeometry(.162,40).translate(0,.29,0);
function cast(p:Performance,anchor:T.Matrix4){
  const actors=p.visible.map(a=>{
    const {root,rig}=readActor(a.id,costume(p.scene,p.beat.id,a.id));
    const fan=a.id==='baochai'&&propState(p,0).fan?new T.Group():null;
    if(fan)root.add(fan);
    return {a,root,rig,fan};
  });
  return (t:number)=>actors.map(({a,root,rig,fan})=>{
    poseActor(rig,root,p,a,t,t===.55,actorPhase(a.id),null,fan);
    root.updateMatrixWorld(true);
    const head=rig.head.localToWorld(v(0,.057,.01)).applyMatrix4(anchor);
    const face=[head,head.clone().add(v(0,.184,0)),rig.leftEye.getWorldPosition(v()).applyMatrix4(anchor),
      rig.rightEye.getWorldPosition(v()).applyMatrix4(anchor)];
    const held:T.Vector3[]=[];
    if(a.id==='baoyu'&&p.scene.id.endsWith('flower-lots'))held.push(v(...flowerLot(p,t).point).applyMatrix4(anchor));
    const fanWorld=fan&&anchor.clone().multiply(fan.matrixWorld);
    if(fanWorld)for(let j=0;j<12;j++){
      const angle=Math.PI*j/6;
      held.push(v(.162*Math.sin(angle),.29+.162*Math.cos(angle),0).applyMatrix4(fanWorld));
    }
    // The hands themselves touch the bar and are behind the swinging
    // leaves in the exterior cut. A lowered arm may be behind a desk.
    if(p.set!=='gate')for(const side of ['left','right'] as const){
      const hand=palm(rig,side);
      if(hand.y>1.012)held.push(hand.applyMatrix4(anchor));
    }
    return {id:a.id,face,held,fanWorld,foot:root.position.clone().applyMatrix4(anchor)};
  });
}

describe('fiction in the courtyards',()=>{
  it('keeps source placements intact and shortens only the garden walk on the top step',()=>{
    const all=programs.flatMap(p=>p.cuts);
    expect(all).toHaveLength(66);
    for(const {original,cuts} of programs){
      const source=placementFor(original);
      for(const {shot,score} of cuts){
        const alt=placementFor(shot);
        expect(alt).not.toBe(source);
        expect(alt.base).not.toBe(source.base);
        expect([alt.season,alt.night,alt.indoor]).toEqual([source.season,source.night,source.indoor]);
        expect(tracksShot(shot)).toBe(true);
        expect(score.beat.id).toBe(shot.beatId);
      }
    }
    const {score}=all.find(c=>c.shot.beatId==='if-search')!;
    const scene=book.scenes.find(s=>s.id===score.scene.id)!;
    const play=stagePlan(scene,score.beat,new Set(['xiangling']),false)!;
    const actor=score.visible[0];
    expect(actorMark(play,actor,.49).x).toBeCloseTo(-1.15,3);
    expect(actorMark(score,actor,.49).x).toBeCloseTo(-.602,3);
    const next=all.find(c=>c.shot.beatId==='if-verse')!.score;
    const end=actorMark(score,actor,1),begin=actorMark(next,actor,0);
    expect(Math.hypot(begin.x-end.x,begin.z-end.z,begin.yaw-end.yaw)).toBeLessThan(.002);
  });

  it.each(programs)('clears the two delivered buildings, windows and props in $id',async program=>{
    const {place,cuts}=program,offset=v(...place.position);
    const camera=new T.PerspectiveCamera(36,1,.08,180),ray=new T.Raycaster();
    ray.firstHitOnly=true;
    for(const compact of [true,false]){
      const set=await gallery(program,compact);
      try{
        for(const {score,shot} of cuts){
          const anchor=matrix(shot),pose=cast(score,anchor);
          for(const t of [0,.074,.177,.272,.283,.344,.417,.46,.55,.609,.627,.705,.774,.831,.911,1]){
            const actors=pose(t),surfaces=set.at(score,t,anchor);
            const where=score.id+' '+(compact?'compact ':'full ')+t;
            for(const {foot,fanWorld,id} of actors){
              // The stones outside the gate are separated by real seams.
              const grounded=[v(),v(.045,0,.043),v(-.045,0,-.043)].some(d=>{
                ray.set(foot.clone().add(d).add(v(0,.139,0)),v(0,-1,0));
                ray.near=.025;ray.far=.21;
                const floor=ray.intersectObjects(surfaces,false)[0];
                return floor&&Math.abs(floor.point.y-foot.y)<.034;
              });
              if(!grounded)throw Error('Unsupported '+id+' '+where);
              if(fanWorld)for(const m of surfaces){
                const local=m.matrixWorld.clone().invert().multiply(fanWorld);
                if(m.geometry.boundsTree!.intersectsGeometry(leaf,local))throw Error('Fan intersects '+m.name+' '+where);
              }
            }
            for(const [width,height] of [[360,972],[390,844],[825,750],[1440,810]]){
              const view=siteFrame(place,shot,width,height,t);
              camera.position.fromArray(view.position).sub(offset);camera.lookAt(v(...view.target).sub(offset));
              camera.fov=view.vertical;camera.aspect=width/height;
              camera.updateProjectionMatrix();camera.updateMatrixWorld();
              for(const [index,a] of actors.entries()){
                if(!focused(score,index,t))continue;
                const key=[where,width,a.id].join(' ');
                for(const pt of [...a.face,...a.held]){
                  const point=pt.clone().project(camera);
                  const margin=pt===a.face[0]?.825:.994;
                  if(Math.max(Math.abs(point.x),Math.abs(point.y))>margin||Math.abs(point.z)>1)
                    throw Error('Out of frame '+key+' '+point.toArray());
                  ray.set(camera.position,pt.clone().sub(camera.position).normalize());
                  ray.near=.042;ray.far=pt.distanceTo(camera.position)-.019;
                  const hit=ray.intersectObjects(surfaces,false)[0];
                  if(hit)throw Error('Blocked by '+hit.object.name+' '+key);
                }
                const face=a.face[0],line=new T.Ray(camera.position,face.clone().sub(camera.position).normalize());
                for(const other of actors)if(other!==a&&other.face[0].distanceTo(camera.position)<face.distanceTo(camera.position)&&
                  line.distanceToPoint(other.face[0])<.206)throw Error('The other actor blocks '+key);
              }
            }
          }
        }
      }finally{set.dispose();}
    }
  },15000);
});
