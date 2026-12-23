// Split only static, Draco-backed garden meshes. Copy existing bufferViews
// instead of round-tripping decoded attributes through another GLB encoder.
export const finishRoles = {
 xiaoxiangguan:['botanical_bamboo','botanical_stem'],
 daguanlou:['botanical_bamboo','botanical_stem','goldtile','goldtiledark','goldtilelight'],
};
const draco='KHR_draco_mesh_compression';

export function splitCourt({json,views},id,layer){
 const roles=finishRoles[id],finish=layer==='finish';
 if(!roles||json.extensionsUsed?.join()!==draco||json.skins||json.animations||json.cameras||
    json.buffers.length!==1||json.buffers[0].uri||json.accessors.some(a=>a.bufferView!==undefined||a.sparse))
  throw Error('Expected static Draco courtyard: '+id);
 const include=json.meshes.map(mesh=>{
  // The material is the boundary, never the object name (which differs by LOD).
  const flags=mesh.primitives.map(p=>roles.includes(json.materials[p.material].name));
  if(new Set(flags).size!==1)throw Error('Mixed court mesh needs manual review: '+mesh.name);
  return flags[0]===finish;
 });
 const data={...json},remap={};
 for(const table of ['nodes','meshes','accessors','bufferViews','materials','textures','samplers','images']){
  data[table]=[];
  remap[table]=new Map();
 }
 // A table entry and its transitive dependencies are copied at most once per part.
 function take(table,i,edit){
  if(remap[table].has(i))return remap[table].get(i);
  if(!json[table][i])throw Error('Missing '+table+' entry '+i);
  const item=structuredClone(json[table][i]),index=data[table].push(item)-1;
  remap[table].set(i,index);
  edit?.(item);
  return index;
 }
 function texture(info){
  if(!info)return;
  info.index=take('textures',info.index,t=>{
   if(t.sampler!==undefined)t.sampler=take('samplers',t.sampler);
   t.source=take('images',t.source,image=>{
    if(image.uri)throw Error('External court image');
    image.bufferView=take('bufferViews',image.bufferView);
   });
  });
 }
 function material(m){
  const pbr=m.pbrMetallicRoughness;
  texture(pbr?.baseColorTexture);texture(pbr?.metallicRoughnessTexture);
  texture(m.normalTexture);texture(m.occlusionTexture);texture(m.emissiveTexture);
 }
 function mesh(m){
  for(const p of m.primitives){
   if(p.targets||!p.extensions?.[draco])throw Error('Unsupported court primitive '+m.name);
   p.indices=take('accessors',p.indices);
   for(const key of Object.keys(p.attributes))p.attributes[key]=take('accessors',p.attributes[key]);
   const compressed=p.extensions[draco];
   compressed.bufferView=take('bufferViews',compressed.bufferView);
   p.material=take('materials',p.material,material);
  }
 }
 // Keep the whole ancestor chain in each part. Non-mesh markers (e.g.
 // hotspots) are owned only by the base, never duplicated by the finish.
 const selected=new Set();
 function select(i){
  const n=json.nodes[i];
  for(const child of n.children??[])select(child);
  if((n.mesh===undefined?!finish:include[n.mesh])||n.children?.some(c=>selected.has(c)))selected.add(i);
 }
 function node(i){
  return take('nodes',i,n=>{
   if(include[n.mesh])n.mesh=take('meshes',n.mesh,mesh);
   else delete n.mesh;
   if(n.children){
    n.children=n.children.filter(c=>selected.has(c)).map(node);
    if(!n.children.length)delete n.children;
   }
  });
 }
 for(const s of json.scenes)s.nodes.forEach(select);
 data.scenes=json.scenes.map(s=>({...s,nodes:s.nodes.filter(c=>selected.has(c)).map(node)}));
 if(!data.meshes.length||data.scenes.some(s=>!s.nodes.length))throw Error('Empty layer '+id+'/'+layer);
 if(finish&&roles.some(role=>!data.materials.some(m=>m.name===role)))throw Error('Missing finish material at '+id);
 return {json:data,views:[...remap.bufferViews.keys()].map(i=>views[i])};
}

// Test the actual goldroof shell above the tower, excluding eaves, lower
// roofs and floors. Points are in the GLB root frame, in metres.
export function checkTowerRoof(root){
 const roof=root.listNodes().find(n=>n.getMesh()?.listPrimitives().some(p=>p.getMaterial().getName()==='goldroof'));
 if(!roof)throw Error('Missing independent goldroof shell');
 const p=roof.getMesh().listPrimitives().find(p=>p.getMaterial().getName()==='goldroof');
 const xyz=p.getAttribute('POSITION').getArray(),indices=p.getIndices().getArray(),m=roof.getWorldMatrix();
 function vertex(index){
  const i=index*3;
  return [0,1,2].map(k=>m[k]*xyz[i]+m[k+4]*xyz[i+1]+m[k+8]*xyz[i+2]+m[k+12]);
 }
 const faces=[];
 for(let i=0;i<indices.length;i+=3){
  const triangle=[vertex(indices[i]),vertex(indices[i+1]),vertex(indices[i+2])];
  if(triangle.every(v=>v[1]>15))faces.push(triangle);
 }
 const side=(a,b,x,z)=>(x-a[0])*(b[2]-a[2])-(z-a[2])*(b[0]-a[0]);
 let samples=0;
 for(let x=-12;x<=12;x+=.25)for(let z=-7;z<=3;z+=.25){
  const hit=faces.some(([a,b,c])=>{
   if(Math.abs(side(a,b,c[0],c[2]))<1e-10)return false;
   const u=side(a,b,x,z),v=side(b,c,x,z),w=side(c,a,x,z);
   return Math.max(u,v,w)<=0||Math.min(u,v,w)>=0;
  });
  if(!hit)throw Error('Missing upper roof at '+x+','+z);
  samples++;
 }
 return {material:'goldroof',triangles:indices.length/3,above15m:faces.length,x:[-12,12],z:[-7,3],spacing:.25,samples,hits:samples};
}
