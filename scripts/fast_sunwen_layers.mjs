/**
 * Build an independently replaceable garden layer for each view. Source ground
 * receivers remain continuous. Keep connected leaves and their stems in one
 * spatial sector, even where a sector boundary crosses an underplanting bed.
 */
import {Document} from '@gltf-transform/core';
import {compactPrimitive,copyToDocument,joinPrimitives,prune,unpartition} from '@gltf-transform/functions';

const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const sector=node=>node.getExtras().placeId??node.getExtras().architecturalId;
const groupBy=(groups,id,value)=>{
 if(!groups.has(id))groups.set(id,[]);
 groups.get(id).push(value);
};

function splitRoots(primitive,places) {
 const positions=primitive.getAttribute('POSITION').getArray(),indices=primitive.getIndices().getArray();
 const parent=Int32Array.from({length:positions.length/3},(_,i)=>i);
 function find(i){
  while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
  return i;
 }
 for(let i=0;i<indices.length;i+=3){
  const a=find(indices[i]);
  parent[find(indices[i+1])]=a;
  parent[find(indices[i+2])]=a;
 }
 const nearest=new Map(),sectors=new Map();
 for(let i=0;i<indices.length;i+=3){
  const root=find(indices[i]);
  if(!nearest.has(root)){
   const distance=p=>(positions[3*root]-p.position[0])**2+(positions[3*root+2]-p.position[2])**2;
   const place=places.reduce((a,b)=>distance(a)<distance(b)?a:b);
   nearest.set(root,place.id);
  }
  const id=nearest.get(root);
  if(!sectors.has(id))sectors.set(id,[]);
  sectors.get(id).push(indices[i],indices[i+1],indices[i+2]);
 }
 return [...sectors].map(([id,index])=>{
  const copy=primitive.clone().setIndices(primitive.getIndices().clone().setArray(Uint32Array.from(index)));
  return [id,compactPrimitive(copy)];
 });
}

/** Collect the high-resolution beds before baking a separate far view. */
export function groupBeds(doc,places){
 const scene=doc.getRoot().listScenes()[0],groups=new Map();
 let input=0,output=0;
 for(const node of scene.listChildren()){
  if(node.getExtras().groundingSurface)continue;
  if(!node.getWorldMatrix().every((v,i)=>v===identity[i]))throw Error('Garden bed transform needs baking');
  const id=sector(node);
  for(const p of node.getMesh().listPrimitives()){
   input+=p.getIndices().getCount();
   if(id)groupBy(groups,id,p);
   else for(const [part,sub] of splitRoots(p,places))groupBy(groups,part,sub);
  }
  node.dispose();
 }
 for(const [id,primitives] of groups){
  const materials=new Map();
  for(const p of primitives)groupBy(materials,p.getMaterial(),p);
  const mesh=doc.createMesh(id+'-planting');
  for(const list of materials.values()){
   const p=list.length===1?list[0]:joinPrimitives(list);
   mesh.addPrimitive(p);output+=p.getIndices().getCount();
  }
  scene.addChild(doc.createNode(mesh.getName()).setMesh(mesh).setExtras({placeId:id,sunwenLandscape:true}));
 }
 if(output!==input)throw Error('Partition lost foliage');
}

export function triangles(doc){
 return doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+p.getIndices().getCount()/3,0);
}

/** Local placement, authored forms and original image bytes survive the split. */
export async function buildSectors({architecture,landscape,manifest,save}){
 const buildings=architecture.getRoot().listScenes()[0].listChildren();
 const beds=landscape.getRoot().listScenes()[0].listChildren();
 let total=0;
 const places=[...manifest.places,...manifest.architecturalScenes];
 for(const {id} of places){
  const doc=new Document(),scene=doc.createScene(id);
  doc.getRoot().setDefaultScene(scene);
  for(const [source,nodes,kind] of [[architecture,buildings,'architecture'],[landscape,beds,'landscape']]){
   const selection=nodes.filter(n=>sector(n)===id);
   if(!selection.length)continue;
   const copied=copyToDocument(doc,source,selection);
   for(const original of selection){
    const root=copied.get(original);
    root.setExtras({...root.getExtras(),placeId:id,deliveryLayer:kind});
    scene.addChild(root);
   }
  }
  if(!scene.listChildren().length)throw Error('Empty sector '+id);
  for(const t of doc.getRoot().listTextures())t.setURI('');
  await doc.transform(unpartition(),prune({keepLeaves:true,keepExtras:true}));
  total+=triangles(doc);
  await save(id,doc);
 }
 const receiver=triangles(landscape)-beds.filter(sector).flatMap(n=>n.getMesh().listPrimitives()).reduce((n,p)=>n+p.getIndices().getCount()/3,0);
 if(total+receiver!==triangles(architecture)+triangles(landscape))throw Error('Missing garden layers');
}
