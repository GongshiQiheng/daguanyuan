import * as THREE from 'three';
import {checkGarden,readGardenPacket,type GardenShape} from '../arrival/geometry.ts';

type Vec3=[number,number,number];
type Extras=Record<string,unknown>&{placeId?:string};
export type GardenFinish={
  scene:{name:string;nodes:number[];extras?:Extras};
  nodes:{name:string;mesh?:number;children?:number[];translation?:Vec3;extras?:Extras}[];
  materials:{
    name:string;doubleSided:boolean;extras?:Extras;
    pbrMetallicRoughness:{baseColorFactor?:[number,number,number,number];roughnessFactor?:number;metallicFactor?:number};
  }[];
  meshes:{name:string;parts:[material:number,normal:boolean,colorType:number][]}[];
};

// Reverse the authored octahedral coordinates with the same float32
// rounding as the original decoder. These are only the smooth surfaces
// (terrain, rocks and leaves). All hard edges retain flat face shading.
function restoreNormals(bytes:Uint8Array){
  const f=Math.fround,scale=f(1/127),values=new Float32Array(bytes.length/2*3);
  for(let i=0,j=0;i<bytes.length;i+=2){
    checkGarden(bytes[i]<255&&bytes[i+1]<255);
    let y=f(f(bytes[i]*scale)-1),z=f(f(bytes[i+1]*scale)-1);
    const x=f(f(1-Math.abs(y))-Math.abs(z));
    if(x<0){y=f(y+Math.sign(y)*x);z=f(z+Math.sign(z)*x)}
    const len2=f(f(f(x*x)+f(y*y))+f(z*z));
    const inv=f(1/f(Math.sqrt(len2)));
    values[j++]=x*inv;values[j++]=y*inv;values[j++]=z*inv;
  }
  return new THREE.BufferAttribute(values,3);
}

export function restoreOverview(decoded:GardenShape,finish:Uint8Array):THREE.Group{
  const {meta,body,source}=readGardenPacket<GardenFinish>(finish,'DGF1');
  checkGarden(source===decoded.source);
  const {scene,nodes,materials,meshes}=meta;
  checkGarden(Array.isArray(nodes)&&nodes.length<=4096&&Array.isArray(scene.nodes));
  checkGarden(Array.isArray(meshes)&&meshes.length<=decoded.parts.length&&Array.isArray(materials));
  let offset=0,partIndex=0;
  function read(count:number){
    checkGarden(offset+count<=body.length);
    const slice=body.subarray(offset,offset+count);
    offset+=count;
    return slice;
  }
  const cache=new Map<string,THREE.MeshStandardMaterial>();
  const objects=meshes.map(({name,parts})=>{
    checkGarden(Array.isArray(parts)&&parts.length>0);
    const group=parts.map(([id,normal,colorType],index)=>{
      const part=decoded.parts[partIndex++],spec=materials[id];
      checkGarden(part&&spec?.name===part.material&&spec.doubleSided);
      checkGarden(typeof normal==='boolean'&&[0,5121,5126].includes(colorType));
      const key=[id,normal,colorType].join('/');
      let material=cache.get(key);
      if(!material){
        const pbr=spec.pbrMetallicRoughness;
        material=new THREE.MeshStandardMaterial({
          color:new THREE.Color(...part.color),side:THREE.DoubleSide,
          roughness:pbr.roughnessFactor??1,metalness:pbr.metallicFactor??1,
          vertexColors:!!colorType,flatShading:!normal,
        });
        material.name=spec.name;
        material.normalScale.y=-1;
        material.userData={...spec.extras};
        cache.set(key,material);
      }
      const geometry=new THREE.BufferGeometry(),count=part.position.length;
      // fitRusticWindows adjusts the two rural window heights in place.
      // Keep the guide immutable across retries and a WebGL context reset.
      const windows=(part.material==='screen'||part.material==='rusticwood')&&
        (part.placeId==='luxuean'||part.placeId==='daoxiangcun');
      geometry.setAttribute('position',new THREE.BufferAttribute(windows?part.position.slice():part.position,3));
      geometry.setIndex(new THREE.BufferAttribute(part.index,1));
      if(normal)geometry.setAttribute('normal',restoreNormals(read(count/3*2)));
      if(colorType===5121)geometry.setAttribute('color',new THREE.BufferAttribute(read(count),3,true));
      if(colorType===5126){
        const colors=read(count*4);
        const array=new Float32Array(colors.buffer.slice(colors.byteOffset,colors.byteOffset+colors.byteLength));
        checkGarden(array.every(Number.isFinite));
        geometry.setAttribute('color',new THREE.BufferAttribute(array,3));
      }
      const mesh=new THREE.Mesh(geometry,material);
      mesh.name=THREE.PropertyBinding.sanitizeNodeName(name)+'_'+(index+1);
      return mesh;
    });
    return group.length===1?group[0]:new THREE.Group().add(...group);
  });
  checkGarden(offset===body.length&&partIndex===decoded.parts.length);

  // Retain empty ancestors and the single multi-material bridge node. Place
  // picking, detail replacement, regional shading and shelter use this tree.
  const visited=new Set<number>(),used=new Set<number>();
  function makeNode(id:number,depth:number):THREE.Object3D{
    const node=nodes[id];
    checkGarden(node&&Number.isInteger(id)&&!visited.has(id)&&depth<64);
    visited.add(id);
    const object=node.mesh===undefined?new THREE.Object3D():objects[node.mesh];
    if(node.mesh!==undefined){
      checkGarden(object&&Number.isInteger(node.mesh)&&!used.has(node.mesh));
      used.add(node.mesh);
    }
    object.name=THREE.PropertyBinding.sanitizeNodeName(node.name);
    object.userData={name:node.name,...node.extras};
    if(node.translation){
      checkGarden(node.translation.length===3&&node.translation.every(Number.isFinite));
      object.position.fromArray(node.translation);
    }
    for(const child of node.children??[])object.add(makeNode(child,depth+1));
    return object;
  }
  const group=new THREE.Group();
  group.name=THREE.PropertyBinding.sanitizeNodeName(scene.name);
  group.userData={...scene.extras};
  for(const id of scene.nodes)group.add(makeNode(id,0));
  checkGarden(visited.size===nodes.length&&used.size===objects.length);
  group.updateMatrixWorld(true);
  return group;
}
