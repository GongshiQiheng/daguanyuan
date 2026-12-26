import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import type {RootState} from '@react-three/fiber';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,DoubleSide,Matrix4,Mesh,MeshStandardMaterial,PerspectiveCamera,Ray,Scene,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import source from '../public/scene-manifest.json';
import library from '../data/canon/repertory.json';
import life from '../data/canon/garden-life.json';
import type {CanonData,Manifest,Vec3} from '../src/data/types';
import {useGarden} from '../src/state/store';
import {useThread} from '../src/fate/entry';
import type {LifeHistory} from '../src/fate/history';
import {useVisit} from '../src/journey/visit';
import {lifeEncounter} from '../src/journey/life/encounters';
import {beginLife,endLife,lifeAvailable,respondLife,useLife} from '../src/journey/life/visit';
import {detailModel} from '../src/loading/assetDelivery';
import {useCourt} from '../src/repertory/court';
import {lensFov} from '../src/scene/cameraFraming';
import {dailyPose,dailyStop,lifeFrame,lifeMarks} from '../src/scene/dailySchedule';
import {labelWalls} from '../src/scene/GardenDaily';
import {silkSurface} from '../src/scene/life/WritingTable';

const manifest=source as unknown as Manifest;
const ids=['yihongyuan','dicuiting','xiaoxiangguan'] as const;
const times=['day','night'] as const;
const ways:LifeHistory[]=[{},{door:'shut',wind:'pretend',delivery:'silent'},
  {door:'open',wind:'back',delivery:'ask'},{door:'ask',wind:'hail',delivery:'message'}];
afterEach(()=>{
  endLife();
  useVisit.setState({clean:false,opened:undefined});
  useThread.setState({open:false});
  useGarden.setState(useGarden.getInitialState(),true);
  useCourt.setState(useCourt.getInitialState(),true);
});
describe('garden revisits',()=>{
  it('shares one wall traversal between both labels and drops invisible walls on the next frame',()=>{
    const scene=new Scene(),query=vi.spyOn(scene,'traverseVisible'),render={frame:99};
    const wall=new Mesh(new BufferGeometry(),new MeshStandardMaterial());
    wall.material.name='plaster';
    wall.material.userData.referenceFinished=true;
    scene.add(wall);
    const state={scene,gl:{info:{render}}} as RootState;
    const candidates=labelWalls();
    expect(candidates(state)).toContain(wall);
    expect(candidates(state)).toContain(wall);
    expect(query).toHaveBeenCalledOnce();
    wall.visible=false;render.frame++;
    expect(candidates(state)).toHaveLength(0);
    wall.geometry.dispose();wall.material.dispose();query.mockRestore();
  });
  it('keeps staged lines separate from the reviewed passages, including the actual writing on the silk',()=>{
    const corpus=JSON.parse(readFileSync('data/canon/corpus/manifest.json','utf8'));
    expect(life.kind).toBe('fiction');
    expect(life.reviewStatus).toBe('staging_checked');
    for(const a of Object.values(life.anchors)){
      const scene=library.scenes.find(s=>s.id===a.sceneId)!;
      expect(scene.chapter).toBe(a.chapter);
      expect(scene.chapterSha256).toBe(a.chapterSha256);
      expect(corpus.chapters[a.chapter-1].sha256).toBe(a.chapterSha256);
      const beat=scene.beats.find(b=>b.id===a.beatId)!;
      expect(beat.paragraphIds).toContain(a.paragraphId);
      expect(beat.highlight).toEqual({paragraphId:a.paragraphId,start:a.start,end:a.end});
      const paragraph=corpus.chapters[a.chapter-1].paragraphs.find((p:{id:string})=>p.id===a.paragraphId);
      expect(paragraph.text.slice(a.start,a.end)).toBe(a.quote);
    }
    const poems=corpus.chapters[33].paragraphs;
    const ink=library.scenes.find(s=>s.id===life.anchors.ink.sceneId)!.beats.find(b=>b.id==='inscribe')!;
    life.inscription.forEach((line,i)=>{
      const p=poems[9+2*Math.floor(i/2)];
      expect(ink.paragraphIds).toContain(p.id);
      expect(p.text).toContain(line);
    });
  });
  it('uses only observed branches and never reveals an outcome beyond the reading limit',()=>{
    for(const time of times){
      expect(lifeEncounter(ids[2],time,{},22)).toBeNull();
      expect(lifeEncounter(ids[0],time,{},25)).toBeNull();
      expect(lifeEncounter(ids[1],time,{},26)).toBeNull();
      for(const h of ways.slice(1)){
        const ink={...h,inscribed:true};
        expect(lifeEncounter(ids[2],time,ink,23)).toEqual(lifeEncounter(ids[2],time,{},23));
        expect(lifeEncounter(ids[0],time,h,26)?.door).toBe(h.door);
        expect(lifeEncounter(ids[1],time,h,27)?.wind).toBe(h.wind);
        expect(lifeEncounter(ids[2],time,ink,33)).toEqual(lifeEncounter(ids[2],time,{door:h.door},33));
        expect(lifeEncounter(ids[2],time,h,34)?.station?.objects[0]).toBe('fold');
        expect(lifeEncounter(ids[2],time,ink,34)?.station?.objects[0]).toBe('inked');
        expect(lifeEncounter(ids[2],time,ink,34)?.gift).toBe(h.delivery);
        expect(lifeEncounter(ids[2],time,{inscribed:true},34)?.table).toBe('idle');
      }
      const inscriptions=ways.slice(1).map(h=>lifeEncounter(ids[2],time,{...h,inscribed:true},34)?.inspection);
      expect(new Set(inscriptions).size).toBe(3);
      for(const id of ids){
        const variants=ways.map(h=>lifeEncounter(id,time,h,null)!);
        expect(new Set(variants.map(v=>v.line)).size).toBe(4);
        expect(new Set(variants.map(v=>v.inspection)).size).toBe(4);
        for(const v of variants){
          expect(v.mode).toContain('创作');
          if(id==='dicuiting'&&time==='night'){expect(v.station).toBeUndefined();continue;}
          const stop=v.station!;
          expect(stop.start).toEqual(dailyStop(id,'day')?.start);
          expect(stop.end).toEqual(dailyStop(id,'day')?.end);
          expect(stop.objects).toHaveLength(stop.people.length);
          expect(stop.people).toHaveLength(stop.companion?2:1);
          for(const actor of stop.people){
            const card=library.characters.find(c=>c.id===actor)!;
            expect(card.chapter).toBeLessThanOrEqual(v.source.chapter);
            const b=readFileSync('public/models/characters-stream/'+actor+'-low.glb');
            const gltf=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
            const names=new Set(gltf.nodes.map((node:{name:string})=>node.name));
            for(const key of ['body','head','face','skirt','leftLeg','rightLeg','leftHand','rightHand'])
              expect(names.has(actor+'_'+key)).toBe(true);
          }
          const guest=dailyPose(stop,.68,0,true,1);
          expect(guest.position).toEqual(dailyPose(stop,.68,0,true).position);
          expect(guest.speed+guest.lift).toBe(0);
          expect(guest.voice).toBe(1);
          expect(dailyPose(stop,.68,1,true,1).voice).toBe(0);
          expect(dailyPose(stop,.68,0,false,1).voice).toBe(0);
        }
      }
    }
    expect(lifeAvailable('constructor',null)).toBe(false);
    expect(lifeFrame(manifest,'daguanlou',100,100,35,true)).toBeNull();
  });
  it('releases the borrowed camera on selection, a new story, simulation, and spoiler changes',async()=>{
    useGarden.setState({data:{manifest} as CanonData,spoilerLimit:27,selectedPlaceId:ids[0],panelOpen:true});
    useCourt.setState({canvas:{status:'ready'}});
    expect(beginLife('daguanlou')).toBe(false);
    expect(beginLife(ids[0])).toBe(true);
    respondLife('listen');
    useGarden.setState({timeOfDay:'night'});
    expect(useLife.getState().response).toBeUndefined();
    respondLife('detail');
    expect(useLife.getState().response).toBe('detail');
    useVisit.setState({clean:true});
    expect(useLife.getState().response).toBe('detail');
    useVisit.setState({clean:false});
    useGarden.setState({spoilerLimit:25});
    expect(useLife.getState().visit).toBeUndefined();
    expect(useGarden.getState().panelOpen).toBe(true);
    expect(beginLife(ids[1])).toBe(false);
    expect(beginLife(ids[2])).toBe(true);
    useGarden.getState().choosePlace(ids[0]);
    expect(endLife()).toBe(false);
    expect(useGarden.getState().selectedPlaceId).toBe(ids[0]);
    useGarden.setState({spoilerLimit:null});
    expect(beginLife(ids[1])).toBe(true);
    useThread.setState({open:true});
    expect(endLife()).toBe(false);
    expect(beginLife(ids[0])).toBe(false);
    useThread.setState({open:false});
    expect(beginLife(ids[0])).toBe(true);
    const {useSimulation}=await import('../src/simulation/store');
    useSimulation.getState().toggle();
    expect(useLife.getState().visit).toBeUndefined();
    useSimulation.getState().toggle();
    expect(beginLife(ids[1])).toBe(true);
    expect(endLife()).toBe(true);
    expect(endLife()).toBe(false);
  });
  it('keeps folded silk above the desk and checks both GLB tiers for close sight lines',async()=>{
    const silk=silkSurface();silk.computeBoundingBox();
    expect(silk.boundingBox!.min.y).toBeGreaterThan(0);
    expect(silk.boundingBox!.max.y).toBeLessThan(.032);
    silk.dispose();
    const draco=createRequire(import.meta.url)('draco3dgltf');
    const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const obstructions=async(url:string,offset:Vec3)=>{
      const scene=(await io.read('public/'+url)).getRoot();
      return scene.listNodes().flatMap(node=>node.getMesh()?.listPrimitives().map(p=>{
        const geo=new BufferGeometry();
        geo.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
        geo.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
        geo.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
        geo.translate(...offset);
        return {name:node.getName(),bvh:new MeshBVH(geo)};
      })??[]);
    };
    for(const id of ids){
      const place=manifest.places.find(p=>p.id===id)!;
      const origin=new Vector3(...place.position).add(new Vector3(...lifeMarks[id]));
      const points=([-1,0,1] as const).flatMap(s=>id===ids[0]?[[s*.504,1.19,-.28],[s*.235,1.526,-.24]]:
        id===ids[1]?[[s*.137,1.044,-.05],[s*.508,1.526,0]]:
        [[s*.332,.84,-.137],[s*.332,.84,.18]]);
      const surrounds=await obstructions('models/sunwen-fast/'+id+'.glb',[0,0,0]);
      for(const url of [place.model,place.mobileModel!].map(detailModel)){
        const blockers=[...surrounds,...await obstructions(url,place.position)];
        if(id===ids[2])for(const x of [-.561,.561])for(const z of [-.306,.306]){
          const foot=origin.clone().add(new Vector3(x,.026,z));
          const down=new Ray(foot,new Vector3(0,-1,0));
          expect(blockers.some(item=>item.bvh.raycastFirst(down,DoubleSide,0,.05)),url+' table foot').toBe(true);
          const up=new Ray(foot,new Vector3(0,1,0));
          expect(blockers.find(item=>item.bvh.raycastFirst(up,DoubleSide,0,.805))?.name,url+' table clearance').toBeUndefined();
        }
        for(const [w,h] of [[1280,720],[1600,550],[844,390],[390,844],[375,570],[320,568],[360,800],[430,932],[768,1024]]){
          const fov=lensFov(w,h),frame=lifeFrame(manifest,id,w,h,fov,true)!;
          const camera=new PerspectiveCamera(fov,w/h,.08,2400);
          camera.position.fromArray(frame.position);
          camera.lookAt(...frame.target);camera.updateMatrixWorld();
          for(const p of points){
            const v=origin.clone().add(new Vector3(...p));
            const ray=new Ray(camera.position,v.clone().sub(camera.position).normalize());
            const hit=blockers.find(item=>item.bvh.raycastFirst(ray,DoubleSide,0,v.distanceTo(camera.position)-.026));
            expect(hit?.name,[id,url,w,h,p,'obstruction'].join(' ')).toBeUndefined();
            const {x,y}=v.project(camera);
            expect(Math.max(Math.abs(x),Math.abs(y)),[id,w,h,p,'projection'].join(' ')).toBeLessThan(.966);
          }
          const walk=lifeFrame(manifest,id,w,h,fov,false)!,lane=dailyStop(id,'day')!;
          camera.position.fromArray(walk.position);camera.lookAt(...walk.target);camera.updateMatrixWorld();
          for(const anchor of [lane.start,lane.end,lane.companion!])for(const [lean,y] of [[-.216,1.45],[.216,1.45],[0,1.88],[0,.16]]){
            const v=new Vector3(...place.position).add(new Vector3(...anchor)).add(new Vector3(lean,y,0));
            const ray=new Ray(camera.position,v.clone().sub(camera.position).normalize());
            const hit=blockers.find(item=>item.bvh.raycastFirst(ray,DoubleSide,0,v.distanceTo(camera.position)-.026));
            expect(hit?.name,[id,url,w,h,anchor,lean,'person'].join(' ')).toBeUndefined();
            expect(Math.abs(v.project(camera).x),[id,w,h,anchor,lean,'shoulders'].join(' ')).toBeLessThan(.979);
          }
        }
      }
    }
  },15000);
});
