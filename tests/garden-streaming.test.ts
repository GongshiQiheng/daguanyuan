import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {batchOverview,eventPlaceId} from '../src/scene/batchOverview';
import {finishMaterials} from '../src/scene/materials';
import {installAssetDelivery,onModelInterrupted,prioritizeAsset,PublicAssetCache} from '../src/loading/assetDelivery';
import manifest from '../public/scene-manifest.json';
import report from '../reports/acceptance/garden-streaming/fast-models.json';
import urban from '../config/urban-instances-fast.json';

const sha=(file:string)=>createHash('sha256').update(readFileSync(file)).digest('hex');
function glb(file:string){
 const b=readFileSync(file);
 return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
}
function triangles(d:any){
 return d.meshes.flatMap((m:any)=>m.primitives).reduce((n:number,p:any)=>n+d.accessors[p.indices].count/3,0);
}
afterEach(()=>{vi.unstubAllGlobals();});
describe('courtyard delivery',()=>{
 it('traces the tower name to reviewed text and distinguishes the designed plaque from evidence',()=>{
  const tower=report.models.find(m=>m.towerInterpretation)!;
  const title=tower.towerInterpretation!;
  const sources=JSON.parse(readFileSync('data/canon/sources.json','utf8'));
  const places=JSON.parse(readFileSync('data/canon/places.json','utf8'));
  const text=sources.find((v:{id:string})=>v.id===title.sourceRef);
  expect(text).toMatchObject({chapter:18,reviewStatus:'source_checked'});
  expect(text.evidenceExcerpt).toContain('正樓曰“大觀樓”');
  const hall=places.find((v:{id:string})=>v.id==='daguanlou');
  expect(title.name).toBe(hall.name);
  expect(hall.sourceRefs).toContain(title.sourceRef);
  expect(title.design).toContain('未引用字库');
  for(const source of tower.towerSources!)expect(sha(source.file)).toBe(source.sha256);
 });
 it('reuses one compact copy of every urban transform without changing tree order',()=>{
  const source=JSON.parse(readFileSync(urban.source,'utf8'));
  expect(sha(urban.source)).toBe(urban.sourceSha256);
  expect([urban.revision,urban.model]).toEqual([source.revision,source.model]);
  const expected:Record<string,number[][]>={};
  for(const row of source.instances){
   (expected[row.kind]??=[]).push([...row.position,row.rotation,...row.scale]);
  }
  // JSON serialization canonicalizes the source's -0.0 coordinates as 0.
  expect(JSON.stringify(urban.placements)).toBe(JSON.stringify(expected));
 });
 it('ships every full-resolution ornament and planting sector once with a continuous root surface',()=>{
  const all=[...manifest.places,...manifest.architecturalScenes];
  let total=0;
  for(const p of all){
   const file='public/models/sunwen-fast/'+p.id+'.glb';
   const d=glb(file);
   for(const i of d.scenes[0].nodes){
    expect(d.nodes[i].extras.placeId).toBe(p.id);
    expect(['architecture','landscape']).toContain(d.nodes[i].extras.deliveryLayer);
   }
   expect((d.images??[]).every((im:any)=>im.bufferView!==undefined)).toBe(true);
   const row=report.models.find(m=>m.target===file)!;
   expect(row.sha256).toBe(sha(file));
   expect(triangles(d)).toBe(row.fullDetailTriangles);
   total+=triangles(d);
  }
  const full=glb('public/models/sunwen-landscape.glb');
  const ground=full.nodes.find((n:any)=>n.extras?.groundingSurface);
  const fixed=full.meshes[ground.mesh].primitives.reduce((n:number,p:any)=>n+full.accessors[p.indices].count/3,0);
  expect(total+fixed).toBe(triangles(full)+triangles(glb('public/models/sunwen-architecture.glb')));
 });
 it('retains semantic place IDs, shaded vertices, ground and compact first-view geometry',()=>{
  const views=report.models.filter(m=>m.target.endsWith('-fast.glb'));
  expect(views).toHaveLength(3);
  for(const row of views){
   const d=glb(row.target);
   expect(d.images??[]).toHaveLength(0);
   expect(row.sha256).toBe(sha(row.target));
  }
  const overview=glb('public/models/overview-fast.glb');
  for(const place of manifest.places)expect(overview.nodes.some((n:any)=>n.extras?.placeId===place.id)).toBe(true);
  expect(overview.meshes.some((m:any)=>m.primitives.some((p:any)=>overview.materials[p.material].name==='plaster'&&p.attributes.COLOR_0!==undefined))).toBe(true);
  expect(report.initial).toBeLessThan(1400000);
 });
 it('keeps individual pigments, visibility, picking and GPU disposal in shared batches',()=>{
  const group=new THREE.Group(),materials=['#b84435','#41886b'].map(color=>new THREE.MeshStandardMaterial({name:'roof',color}));
  for(const [i,m] of materials.entries()){
   m.userData.deliveryPigment=true;
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(),m);
   mesh.userData.placeId='place'+i;group.add(mesh);
  }
  finishMaterials(group);
  const result=batchOverview(group);
  expect(result.children).toHaveLength(1);
  const batch=result.children[0] as THREE.BatchedMesh;
  for(const [i,m] of materials.entries()){
   const color=new THREE.Color();batch.getColorAt(i,color);expect(color.getHex()).toBe(m.color.getHex());
   expect(eventPlaceId({object:batch,batchId:i})).toBe('place'+i);
  }
  batch.setVisibleAt(0,false);expect(batch.getVisibleAt(1)).toBe(true);
  const dispose=vi.spyOn(batch.material as THREE.Material,'dispose');
  batch.dispose();
  expect(dispose).toHaveBeenCalledOnce();
 });
 it('reads the requested item without scanning other disk entries on warm startup',async()=>{
  const cache={keys:vi.fn(),match:vi.fn(async()=>new Response('hot',{headers:{'x-garden-bytes':'3'}}))};
  const store={open:async()=>cache,keys:async()=>[]};
  const disk=new PublicAssetCache(50,store as unknown as CacheStorage);
  expect(await (await disk.get('https://garden.test/a'))?.text()).toBe('hot');
  expect(cache.keys).not.toHaveBeenCalled();
  expect(cache.match).toHaveBeenCalledOnce();
 });
 it('aborts stale transfers, drops the suspended loader key and permits an immediate revisit',async()=>{
  const path='models/places/xiaoxiangguan.glb';
  const payload=readFileSync('public/'+path);
  const raw=vi.fn((r:Request)=>new Promise<Response>((_,reject)=>r.signal.addEventListener('abort',()=>reject(r.signal.reason))));
  vi.stubGlobal('window',{fetch:raw});
  vi.stubGlobal('location',{href:'https://garden.test/'});
  vi.stubGlobal('navigator',{});
  const clear=vi.fn();
  onModelInterrupted(clear);installAssetDelivery();
  prioritizeAsset(path);
  const transfer=window.fetch('/'+path);
  await vi.waitFor(()=>expect(raw).toHaveBeenCalledOnce());
  prioritizeAsset('models/places/yihongyuan.glb');
  await expect(transfer).rejects.toMatchObject({name:'AbortError'});
  expect(clear).toHaveBeenCalledWith(path);
  raw.mockResolvedValueOnce(new Response(payload));
  prioritizeAsset(path);
  const retry=await window.fetch('/'+path);
  expect((await retry.arrayBuffer()).byteLength).toBe(payload.length);
  expect(raw).toHaveBeenCalledTimes(2);
  prioritizeAsset();onModelInterrupted(()=>{});
 });
});

it('preserves the decoded terrain and water texels, including values under transparent pixels',async()=>{
 const {default:sharp}=await import('sharp');
 const paths=['garden-ground-zones-fast.webp','pond-normal-fast.webp','surface-zones-fast.png'];
 expect(report.textures.map(x=>x.target)).toEqual(paths.map(p=>'public/textures/ground/'+p));
 for(const t of report.textures){
  expect(t.sha256).toBe(sha(t.target));
  expect(t.sourceSha256).toBe(sha(t.source));
  expect(t.bytes).toBeLessThan(t.sourceBytes);
  for(const file of [t.source,t.target]){
   const {data,info}=await sharp(file).raw().toBuffer({resolveWithObject:true});
   expect([info.width,info.height,info.channels]).toEqual([t.width,t.height,t.channels]);
   expect(createHash('sha256').update(data).digest('hex')).toBe(t.rawPixelSha256);
  }
 }
});

it('partitions all three dense courts without orphan buffers, lost finishes or changed transforms',async()=>{
 const {join,dirname}=await import('node:path');
 const rows=JSON.parse(readFileSync('reports/acceptance/garden-streaming/close-courts.json','utf8')).courts;
 expect(rows).toHaveLength(6);
 for(const row of rows){
  const original=glb(row.file),[base,finish]=row.parts,tower=row.file.endsWith('/daguanlou.glb');
  const door=row.file.endsWith('/yihongyuan.glb');
  const deferred=['botanical_bamboo','botanical_stem',...(tower?['goldtile','goldtiledark','goldtilelight']:[])];
  if(door){
    deferred.push('botanical_banana','botanical_litter','botanical_petal');
    if(row.file.includes('/places/'))deferred.push('bark','leaf','leafdark','moss');
    expect(base.materials).toContain('floorwood');
    expect(base.materials).toContain('silk');
    expect(base.materials).toContain('roof');
    expect(finish.maps.some((m:any)=>base.maps.some((n:any)=>n.sha256===m.sha256))).toBe(false);
  }
  expect(row.parts.map((p:any)=>p.layer)).toEqual(['base','finish']);
  expect(base.target).toBe(row.file.replace(/\/([^/]+)$/, '/fast/$1'));
  expect(finish.target).toBe(base.target.replace('.glb','-finish.glb'));
  expect(sha(row.file)).toBe(row.sourceSha256);
  expect(base.sha256).toBe(row.sha256);
  expect(row.decodedSha256).toBe(row.unsplit.decodedSha256);
  expect(base.bytesBr+finish.bytesBr).toBe(row.bytesBr);
  expect(base.bytesBr).toBeLessThan(row.unsplit.bytesBr*.70);
  expect(row.bytesBr).toBeLessThan(row.unsplit.bytesBr*1.01);
  expect(triangles(original)).toBe(base.triangles+finish.triangles);
  if(tower)expect(base.roof).toMatchObject({material:'goldroof',samples:3977,hits:3977,above15m:158});
  // Resolve references independently of the packer, including the ancestor
  // chain of every leaf. Renumbering tables must not alter their meaning.
  function records(file:string,part?:any){
   const data=glb(file),bytes=readFileSync(file),offset=28+bytes.readUInt32LE(12);
   const reached:Record<string,Set<number>>={};
   function entry(key:string,i:number){
    (reached[key]??=new Set()).add(i);
    return data[key][i];
   }
   function hashView(i:number){
    const {byteOffset=0,byteLength}=entry('bufferViews',i);
    return createHash('sha256').update(bytes.subarray(offset+byteOffset,offset+byteOffset+byteLength)).digest('hex');
   }
   function resolveTexture(info:any){
    if(!info)return;
    const {source,sampler}=entry('textures',info.index);
    const {bufferView,uri,...image}=entry('images',source);
    const pixels=part?hashView(bufferView):sha(join(dirname(file),uri));
    info.index={image,pixels,sampler:entry('samplers',sampler)};
   }
   function primitive(p:any){
    const material=structuredClone(entry('materials',p.material));
    const pbr=material.pbrMetallicRoughness;
    [pbr?.baseColorTexture,pbr?.metallicRoughnessTexture,material.normalTexture,material.occlusionTexture,material.emissiveTexture].forEach(resolveTexture);
    const codec=p.extensions.KHR_draco_mesh_compression;
    const change=row.adjusted.find((item:any)=>item.role===material.name);
    const stream=hashView(codec.bufferView);
    const attributes=Object.fromEntries(Object.entries(p.attributes).map(([key,index])=>{
     const a=entry('accessors',Number(index));
     // The existing verified Draco pass may remap vertex counts and attribute IDs.
     return [key,change?{...a,count:undefined}:a];
    }));
    return {material,attributes,indices:entry('accessors',p.indices),mode:p.mode,
     draco:!part&&change?change.dracoSha256:stream,bindings:change?null:codec.attributes};
   }
   const result:string[]=[];
   function visit(i:number,parents:any[]){
    const {mesh,children=[],...n}=entry('nodes',i),path=[...parents,n];
    if(mesh!==undefined){
     const {primitives,...m}=entry('meshes',mesh);
     result.push(JSON.stringify([path,m,primitives.map(primitive)]));
    }else if(!children.length)result.push(JSON.stringify(path));
    for(const child of children)visit(child,path);
   }
   for(const scene of data.scenes)for(const i of scene.nodes)visit(i,[]);
   if(part){
    expect(bytes.length).toBe(part.bytes);
    expect(sha(file)).toBe(part.sha256);
    expect(data.buffers).toEqual([{byteLength:bytes.length-offset}]);
    let end=0;
    for(const view of data.bufferViews){
     expect([view.buffer,view.byteOffset]).toEqual([0,end]);
     end+=Math.ceil(view.byteLength/4)*4;
    }
    expect(offset+end).toBe(bytes.length);
    expect(triangles(data)).toBe(part.triangles);
    for(const key of ['nodes','meshes','materials','accessors','textures','samplers','images','bufferViews'])
     expect(reached[key].size,key).toBe(data[key].length);
    expect(data.images.every((i:any)=>i.bufferView!==undefined&&!i.uri)).toBe(true);
    expect(part.maps).toHaveLength(data.images.length);
    for(const map of part.maps){
     expect(hashView(map.view)).toBe(map.sha256);
     expect(map.sha256).toBe(sha(map.file));
    }
    const roles=data.materials.map((m:any)=>m.name);
    if(part===finish)expect(roles.sort()).toEqual(deferred.slice().sort());
    else expect(roles.filter((r:string)=>deferred.includes(r))).toEqual([]);
   }
   return result;
  }
  expect([...records(base.target,base),...records(finish.target,finish)].sort()).toEqual(records(row.file).sort());
  expect(row.bytesBr).toBeLessThan(row.sourceBytes);
  if(door)expect(row.adjusted).toEqual([]);
  else expect(row.adjusted.length).toBeGreaterThan(0);
  for(const item of row.adjusted){
   expect(item.maxPosition).toBe(0);
   expect(item.maxUV).toBe(0);
   expect(item.maxNormalDegrees).toBeLessThan(.5);
  }
 }
});
