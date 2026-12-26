import * as THREE from 'three';

function surfaceKey(m:THREE.Material){
 if(!(m instanceof THREE.MeshStandardMaterial)||!m.userData.deliveryPigment||m.map||m.transparent)return m.uuid;
 // Texture-free LODs carry one pigment per courtyard. Identical shading can
 // use one draw batch, with each instance retaining its own linear colour.
 const role=m.userData.architecturalRole?'ornament-'+m.userData.architecturalRole:m.name;
 return [role,m.roughness,m.metalness,m.side,m.flatShading,m.vertexColors,m.alphaTest,m.opacity,
  m.emissive.getHex(),m.emissiveIntensity,m.customProgramCacheKey()].join('|');
}

// Keep each place independently visible/pickable while sharing draw submissions.
export function batchOverview(source:THREE.Object3D){
 source.updateMatrixWorld(true);
 const groups=new Map<string,THREE.Mesh[]>();
 source.traverse(o=>{
  if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;
  const format=Object.keys(o.geometry.attributes).map(name=>{
   const a=o.geometry.getAttribute(name);
   return [name,a.itemSize,a.normalized,a.array.constructor.name].join(':');
  }).sort().join(',');
  const key=surfaceKey(o.material)+'|'+format;
  const list=groups.get(key)??[];
  list.push(o);groups.set(key,list);
 });
 const result=new THREE.Group();result.name='Batched garden overview';
 for(const objects of groups.values()){
  const vertices=objects.reduce((sum,o)=>sum+o.geometry.attributes.position.count,0);
  const indices=objects.reduce((sum,o)=>sum+(o.geometry.index?.count??0),0);
  const first=objects[0].material as THREE.MeshStandardMaterial;
  const tinted=objects.some(o=>o.material!==first);
  const material=tinted?first.clone():first;
  const batch=new THREE.BatchedMesh(objects.length,vertices,indices,material);
  if(tinted){
   material.color.set(0xffffff);
   material.onBeforeCompile=first.onBeforeCompile;
   material.customProgramCacheKey=first.customProgramCacheKey;
   batch.geometry.addEventListener('dispose',()=>material.dispose());
  }
  batch.name='Overview '+material.name;batch.perObjectFrustumCulled=true;batch.sortObjects=false;
  const ids:(string|null)[]=[];
  for(const object of objects){
   const geometryId=batch.addGeometry(object.geometry),id=batch.addInstance(geometryId);
   batch.setMatrixAt(id,object.matrixWorld);
   if(tinted)batch.setColorAt(id,(object.material as THREE.MeshStandardMaterial).color);
   let node:THREE.Object3D|null=object;
   while(node&&!node.userData.placeId&&!node.userData.architecturalId)node=node.parent;
   ids[id]=node?.userData.placeId??node?.userData.architecturalId??null;
  }
  batch.userData.batchPlaceIds=ids;batch.castShadow=true;batch.receiveShadow=true;
  batch.computeBoundingBox();batch.computeBoundingSphere();result.add(batch);
 }
 return result;
}

/** Keep distant foliage and roof courses until their matching detailed surfaces
 * arrive. The wall and roof shell may already be in use at that point. */
export function distantSurfaceVisible(id:string|null,core:string|null,complete:boolean,material:string){
 if(!id||id!==core)return true;
 return !complete&&(/^(?:botanical_bamboo|botanical_stem)$/.test(material)
  ||id==='yihongyuan'&&/^(?:botanical_(?:banana|litter|petal)|bark|leaf|leafdark|moss)$/.test(material)
  ||id==='daguanlou'&&/^goldtile(?:dark|light)?$/.test(material));
}

export function eventPlaceId(event:{object:THREE.Object3D;batchId?:number}){
 if(event.batchId!==undefined)return event.object.userData.batchPlaceIds?.[event.batchId]??null;
 let object:THREE.Object3D|null=event.object;while(object){if(object.userData.placeId)return object.userData.placeId;object=object.parent}return null;
}
