// Split only static, Draco-backed garden meshes. Copy existing bufferViews
// instead of round-tripping decoded attributes through another GLB encoder.
export const finishRoles = {
 xiaoxiangguan:['botanical_bamboo','botanical_stem'],
 daguanlou:['botanical_bamboo','botanical_stem','goldtile','goldtiledark','goldtilelight'],
 yihongyuan:['botanical_bamboo','botanical_stem','botanical_banana','botanical_litter','botanical_petal'],
};
// The smaller model bakes these four surfaces into a mixed mesh with
// architectural details. Never move that mesh out of the first layer.
export const highFoliage=['bark','leaf','leafdark','moss'];
const draco='KHR_draco_mesh_compression';

const pad=(size,value=0)=>Buffer.alloc((4-size%4)%4,value);
export function readGlb(bytes){
 const size=bytes.readUInt32LE(12), json=JSON.parse(bytes.subarray(20,20+size));
 const binary=bytes.subarray(size+28);
 return {json,views:json.bufferViews.map(v=>binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength))};
}
export function writeGlb({json,views}){
 let offset=0;
 const chunks=[];
 json.bufferViews=views.map((bytes,i)=>{
  const view={...json.bufferViews[i],buffer:0,byteOffset:offset,byteLength:bytes.length};
  const tail=pad(bytes.length);
  chunks.push(bytes,tail);
  offset+=bytes.length+tail.length;
  return view;
 });
 json.buffers=[{byteLength:offset}];
 const text=Buffer.from(JSON.stringify(json)),padding=pad(text.length,32);
 const header=Buffer.alloc(20),bin=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+text.length+padding.length+offset,8);
 header.writeUInt32LE(text.length+padding.length,12);header.write('JSON',16);
 bin.writeUInt32LE(offset);bin.write('BIN',4);
 return Buffer.concat([header,text,padding,bin,...chunks]);
}

export function splitCourt(packed,id,layer,tier){
 const materials=id==='yihongyuan'&&tier==='places'?[...finishRoles[id],...highFoliage]:finishRoles[id];
 return selectMeshes(packed,id,layer,materials);
}

// Only these three root hierarchies are used in the physical courtyard.
// Keep transforms, metadata, door pivots and the exact compressed buffers.
export function courtyardDoor({json,views}){
 const expected=['gate_left','gate_right','bolt'];
 if(json.scenes.length!==1)throw Error('Expected one gate scene');
 const scene=json.scenes[0],roots=scene.nodes.filter(i=>expected.includes(json.nodes[i].name));
 if(roots.length!==expected.length||expected.some(name=>!roots.some(i=>json.nodes[i].name===name)))
  throw Error('Check the gate hierarchy before publishing');
 const filtered={...json,scenes:[{...scene,nodes:roots}]};
 const part=selectMeshes({json:filtered,views},'gate','base',[]);
 for(const table of ['textures','samplers','images'])if(!part.json[table].length)delete part.json[table];
 return part;
}

function selectMeshes({json,views},id,layer,roles){
 const finish=layer==='finish';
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
