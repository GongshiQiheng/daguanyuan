import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {NodeIO,type Node} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,DoubleSide,Matrix4,PerspectiveCamera,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {dailyFrame,dailyGuestName,dailyNotice,dailyPose,dailyStep,dailyStop} from '../src/scene/dailySchedule';
import {detailModel} from '../src/loading/assetDelivery';
import {lensFov} from '../src/scene/cameraFraming';
import type {Manifest,Vec3} from '../src/data/types';
import source from '../public/scene-manifest.json';
import events from '../data/canon/events.json';
import sources from '../data/canon/sources.json';
import people from '../data/canon/characters.json';
import library from '../data/canon/repertory.json';

const manifest = source as unknown as Manifest;
const times = ['day','night'] as const;
const schedules = times.flatMap(time=>manifest.places.flatMap(place=>{
  const stop = dailyStop(place.id,time);
  return stop ? [{place,time,stop}] : [];
}));
const active = (time: typeof times[number])=>schedules.filter(s=>s.time===time);

describe('opt-in garden life',()=>{
  it('uses reviewed cast and residence evidence without assigning two locations at once',()=>{
    for (const time of times) {
      const roster = active(time).flatMap(s=>s.stop.people);
      expect(new Set(roster).size).toBe(roster.length);
      expect(dailyStop(null,time)).toBeNull();
      expect(dailyStop('daguanlou',time)).toBeNull();
      expect(dailyFrame(manifest,'daguanlou',980,610,38,time)).toBeNull();
    }
    expect(active('day')).toHaveLength(8);
    expect(active('day').flatMap(s=>s.stop.people)).toHaveLength(16);
    expect(active('night').flatMap(s=>s.stop.people)).toHaveLength(8);
    expect(new Set(schedules.flatMap(s=>s.stop.people)).size).toBe(18);
    expect(active('night').map(s=>s.place.id).sort()).toEqual(['daoxiangcun','hengwuyuan','qiushuangzhai','xiaoxiangguan','yihongyuan']);
    expect(dailyStop('hengwuyuan','night')?.people).toEqual(['baochai','xiangyun']);
    expect(dailyStop('ouxiangxie','night')).toBeNull();
    expect(dailyNotice).toContain('来客不作入住依据');
    // These guests and attendants use contextual evidence (checked below).
    // The s23-1 anchor describes the principal resident, never the second actor.
    const visits = new Set(['xiaoxiangguan/day/xueyan','hengwuyuan/day/yinger','daoxiangcun/day/jialan',
      'qiushuangzhai/day/yingchun','qiushuangzhai/night/daishu','yihongyuan/night/qingwen']);
    for (const {place,stop,time} of schedules) {
      expect(stop.people).toHaveLength(stop.companion?2:1);
      expect(stop.objects).toHaveLength(stop.people.length);
      expect(manifest.pathNodes.some(n=>n.id===place.id)).toBe(true);
      expect(manifest.pathEdges.some(e=>e.from===place.id||e.to===place.id)).toBe(true);
      for (const id of stop.people) {
        const person = people.find(c=>c.id===id);
        const card=library.characters.find(c=>c.id===id)!;
        expect(card.name).toBe(person?.name??dailyGuestName(id));
        expect(card.modelId).toBe(id);
        expect(card.chapter).toBeLessThanOrEqual(38);
        expect(library.scenes.some(s=>s.chapter<=38&&[...s.characterIds,...s.mentionedIds].includes(id))).toBe(true);
        const residence = person?.residencies.some(r=>r.placeId===place.id&&r.fromChapter<=37&&r.sourceRefs.includes(stop.source));
        const event = events.some(e=>e.reviewStatus==='source_checked'&&[37,38].includes(e.chapter)&&e.canonicalPlaceId===place.id&&e.sourceRefs.includes(stop.source)&&e.characterIds.includes(id));
        if(place.id==='daguanyuan_gate'||place.id==='dicuiting'){
          // A daytime visit cannot establish a residence at a gate or pavilion.
          expect(time).toBe('day');
          expect(stop.staging).toContain('编排');
          expect(sources.some(s=>s.id===stop.source&&s.chapter<=38&&s.reviewStatus==='source_checked')).toBe(true);
        }
        else if(visits.delete([place.id,time,id].join('/'))) expect(stop.people.indexOf(id)).toBe(1);
        else expect(residence||event,id).toBe(true);
      }
    }
    expect(visits.size).toBe(0);
  });

  it('anchors guests and the single handoff in the reviewed text and preserves the staging boundary',()=>{
    const corpus=JSON.parse(readFileSync('data/canon/corpus/manifest.json','utf8'));
    expect(corpus.reviewStatus).toBe('source_checked');
    const paragraph=(chapter:number,p:number)=>corpus.chapters[chapter-1].paragraphs[p-1].text;
    expect(paragraph(29,4)).toContain('林黛玉的丫頭紫鵑，雪雁，春纖，寶釵的丫頭鶯兒');
    expect(paragraph(25,11)).toContain('同紫鵑雪雁做了一回針線');
    expect(paragraph(4,4)).toMatch(/李氏即賈珠之妻.*取名賈蘭.*已入學攻書/);
    expect(paragraph(26,11)).toContain('只見賈蘭在後面拿著一張小弓');
    expect(paragraph(37,6)).toContain('秋爽齋來，只見寶釵，黛玉，迎春');
    expect(paragraph(37,11)).toMatch(/待書一樣預備下四份紙筆.*探春便先有了.*遞與迎春/);
    expect(paragraph(37,26)).toContain('晴雯，秋紋，麝月等都在一處做針黹');
    expect(paragraph(37,34)).toContain('寶釵將湘雲邀往蘅蕪苑安歇去。湘雲燈下計議');
    expect(paragraph(37,26)).toMatch(/園里桂花.*親自灌水插好了.*送一瓶進老太太.*一瓶與太太/);
    expect(paragraph(38,1)).toMatch(/賞桂花.*至午，果然賈母帶了王夫人鳳姐兼請薛姨媽等進園來/);
    expect(dailyStop('daguanyuan_gate','day')).toMatchObject({
      people:['wangfuren','jiamu'],source:'s38-17',objects:['fan','sprig'],staging:expect.stringContaining('未指明哪道门'),
    });
    expect(paragraph(27,4)).toContain('池中滴翠亭');
    expect(paragraph(29,4)).toContain('鳳姐兒的丫頭平兒、丰兒、小紅');
    expect(paragraph(38,5)).toContain('平兒忙赶過來替他擦了，親自去端水');
    expect(dailyStop('dicuiting','day')).toMatchObject({
      people:['pinger','xiaohong'],source:'s27-5',objects:['basin','none'],staging:expect.stringContaining('相候为编排'),
    });
    expect(dailyStop('yihongyuan','night')).toMatchObject({people:['xiren','qingwen'],objects:['lantern','hoop']});
    const passing=schedules.filter(s=>s.stop.objects.includes('leaf'));
    expect(passing).toHaveLength(1);
    expect(passing[0].stop).toMatchObject({people:['tanchun','yingchun'],objects:['leaf','leaf'],source:'s37-14'});
  });

  it('can pose and articulate every scheduled local model',()=>{
    const parts = ['body','head','face','lashes','skirt',...['left','right'].flatMap(side=>['Arm','Forearm','Hand','Leg'].map(part=>side+part))];
    for (const id of new Set(schedules.flatMap(s=>s.stop.people))) {
      const b = readFileSync('public/models/characters-stream/'+id+'-low.glb');
      const gltf = JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
      const names = new Set(gltf.nodes.map((node:{name:string})=>node.name));
      expect(parts.every(p=>names.has(id+'_'+p))).toBe(true);
    }
  });

  it('keeps feet, turns, paired conversation and reduced motion continuous',()=>{
    for (const {stop} of schedules) for (const season of ['spring','summer','autumn','winter'] as const) {
      const still = dailyPose(stop,0,0,false);
      expect(still).toEqual(dailyPose(stop,99,0,false));
      expect(Math.abs(still.stride)+still.voice+still.lift).toBe(0);
      let previous = dailyPose(stop,0,0,true);
      let speed = 0,rotation = 0,separation = Infinity,overlap = 0;
      const voices = new Set<number>();
      for (let i=1;i<=660;i++) {
        const t = i*dailyStep(.05,season), p = dailyPose(stop,t,0,true);
        const point = new Vector3(...p.position);
        speed = Math.max(speed,20*point.distanceTo(new Vector3(...previous.position)));
        const turn = p.yaw-previous.yaw;
        rotation = Math.max(rotation,Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))));
        previous = p;
        if (stop.companion) {
          const other = dailyPose(stop,t,1,true);
          separation = Math.min(separation,point.distanceTo(new Vector3(...other.position)));
          overlap = Math.max(overlap,p.voice*other.voice);
          if (p.voice>0) voices.add(0);
          if (other.voice>0) voices.add(1);
        }
      }
      expect(speed).toBeGreaterThan(.1);
      expect(speed).toBeLessThan(.85);
      expect(rotation).toBeLessThan(.24);
      expect(separation).toBeGreaterThan(1.2);
      expect(overlap).toBe(0);
      expect(voices.size).toBe(stop.companion?2:0);
    }
  });

  it('checks the two delivered GLB tiers, planted surfaces and close camera rays',async()=>{
    const draco = createRequire(import.meta.url)('draco3dgltf');
    const io = new NodeIO().registerExtensions([KHRDracoMeshCompression])
      .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
    const meshes = async (url:string,offset:Vec3=[0,0,0],overview=false) => {
      const root = (await io.read('public/'+url)).getRoot(), result:MeshBVH[] = [];
      function collect(node: Node) {
        if (overview && node.getExtras().placeId) return; // hidden where the detail replaces it
        for (const p of node.getMesh()?.listPrimitives()??[]) {
          const geometry = new BufferGeometry();
          geometry.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
          geometry.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
          geometry.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()));
          geometry.translate(...offset);
          result.push(new MeshBVH(geometry));
        }
        node.listChildren().forEach(collect);
      }
      root.listScenes()[0].listChildren().forEach(collect);
      return result;
    };
    const ground = [...await meshes('models/overview-fast.glb',undefined,true),...await meshes('models/sunwen-landscape-fast.glb',undefined,true)];
    for (const {place,time,stop} of schedules) {
      const offset = new Vector3(...place.position);
      const arrivals=place.id==='daguanyuan_gate'||place.id==='dicuiting';
      const zone = await meshes('models/sunwen-fast/'+place.id+'.glb');
      const points = Array.from({length:21},(_,i)=>new Vector3(...stop.start).lerp(new Vector3(...stop.end),i/20).add(offset));
      if (stop.companion) points.push(new Vector3(...stop.companion).add(offset));
      for (const url of [place.model,place.mobileModel!].map(detailModel)) {
        const scene = [...ground,...zone,...await meshes(url,place.position)];
        const hit = (ray:Ray,limit:number)=>scene.some(bvh=>bvh.raycastFirst(ray,DoubleSide,0,limit));
        for (const point of points) {
          // Fine paving gaps are narrower than a shoe. Require actual support
          // beneath it and clear standing space over the full width of the body.
          const floor = [[0,0],[.05,.065],[-.05,-.065]].some(([x,z])=>
            hit(new Ray(point.clone().add(new Vector3(x,.025,z)),new Vector3(0,-1,0)),.05));
          expect(floor,url+' floor '+point.toArray()).toBe(true);
          const margin=arrivals?.4:.21;
          for (const [x,z] of [[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin]]) {
            const headroom = new Ray(point.clone().add(new Vector3(x,.06,z)),new Vector3(0,1,0));
            expect(hit(headroom,1.76),url+' clearance '+point.toArray()).toBe(false);
          }
        }
        for (const [w,h] of [[1024,620],[390,300],[380,580],[1600,550],...(arrivals?[[360,680],[1280,720]]:[])]) {
          const fov = lensFov(w,h), frame = dailyFrame(manifest,place.id,w,h,fov,time)!;
          const camera = new PerspectiveCamera(fov,w/h,.08,2400);
          camera.position.fromArray(frame.position);
          camera.lookAt(...frame.target);
          camera.updateMatrixWorld();
          for (const point of points) for (const height of [.06,.8,1.42,1.91]) for(const edge of arrivals?[-.26,0,.26]:[0]) {
            const target = point.clone();
            target.x+=Math.cos(stop.angle)*edge;
            target.z-=Math.sin(stop.angle)*edge;
            target.y += height;
            const ray = new Ray(camera.position,target.clone().sub(camera.position).normalize());
            expect(hit(ray,camera.position.distanceTo(target)-.03),url+' line of sight '+target.toArray()).toBe(false);
            const {x,y,z} = target.project(camera);
            expect(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))).toBeLessThan(1);
          }
        }
      }
    }
  },30000);
});
