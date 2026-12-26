import {Box3,Group,Matrix4,Mesh,MeshStandardMaterial,Vector3,type Object3D} from 'three';
import {chamberSilkModel} from './chamberSilkModel';

// Local bounds of the generated silk boxes only. Some low-detail exports
// carry both the baked box and its coincident Sunwen counterpart.
const originals=new Map([
  ['yihongyuan',{count:72,box:new Box3(new Vector3(-7.35,1.24,-10.15),new Vector3(-2.65,4.05,-7.85))}],
  ['xiaoxiangguan',{count:24,box:new Box3(new Vector3(2.6,.97,-8.75),new Vector3(5.4,1.09,-7.25))}],
  ['nuanxiangwu',{count:48,box:new Box3(new Vector3(-4,1.11,-10.2),new Vector3(6.9,4.3,-2.72))}],
]);
const attached=new WeakMap<Object3D,{users:number;remove:()=>void}>();
const skip=()=>{};

// The two corridor roofs enter the room through its front corners. Their
// beams span both sides of the wall in single triangles, so dropping whole
// faces would open the exterior. Clip only the room-side overlap on copies
// of these five materials. Keep the existing season and shelter hooks.
function clearAlcoves(scene:Object3D){
  const restore:(()=>void)[]=[];
  const sourceName=/^(?:yihongyuan_|r15_yihongyuan_Sunwen_r18_crimson_)(roof|tile|tiledark|wood|darkwood)(?:\.?\d+)?$/;
  scene.traverse(node=>{
    if(!(node instanceof Mesh)||!(node.material instanceof MeshStandardMaterial))return;
    const role=sourceName.exec(node.name)?.[1];
    const source=node.material;
    if(!role||source.name!==role)return;
    const local=source.clone(),key=source.customProgramCacheKey();
    local.onBeforeCompile=function(shader,renderer){
      source.onBeforeCompile.call(this,shader,renderer);
      const varying='varying vec3 vChamberPoint;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',
        'vChamberPoint=position;\n#include <project_vertex>');
      shader.fragmentShader=varying+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        vec3 alcove=abs(vChamberPoint-vec3(0.,3.51,-5.783));
        if(alcove.x>8.30&&alcove.x<9.90&&alcove.y<.83&&alcove.z<.757)discard;
      `);
    };
    local.customProgramCacheKey=()=>key+'-chamber-corners';
    node.material=local;
    restore.push(()=>{node.material=source;local.dispose()});
  });
  return ()=>{for(const reset of restore)reset()};
}

function install(scene:Object3D,placeId:string,low:boolean){
  const spec=originals.get(placeId);
  if(!spec)return;
  const name=new RegExp('^(?:Mobile_|r15_)?'+placeId+'_(?:Sunwen_r18_\\w+_)?silk(?:\\.?\\d+)?$');
  const hide:Mesh[]=[];
  // Neither a cached geometry nor a material belongs to this dressing.
  // Work in the clone's own frame even when it has a translated ancestor.
  const p=new Vector3(),bounds=new Box3(),matrix=new Matrix4();
  scene.traverse(node=>{
    if(!(node instanceof Mesh)||!node.visible||!name.test(node.name))return;
    const a=node.geometry.attributes.position;
    if(a?.count!==spec.count)return;
    matrix.identity();
    for(let part:Object3D|null=node;part&&part!==scene;part=part.parent){
      if(part.matrixAutoUpdate)part.updateMatrix();
      matrix.premultiply(part.matrix);
    }
    bounds.makeEmpty();
    for(let i=0;i<a.count;i++)bounds.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(matrix));
    if(bounds.min.distanceTo(spec.box.min)<.018&&bounds.max.distanceTo(spec.box.max)<.018)hide.push(node);
  });
  if(!hide.length)return;
  const root=new Group();
  root.name='chamber-silk';
  const pieces=chamberSilkModel(placeId,low);
  root.add(...pieces);
  const reset=placeId==='yihongyuan'?clearAlcoves(scene):skip;
  for(const mesh of hide)mesh.visible=false;
  scene.add(root);
  return {users:0,remove(){
    root.removeFromParent();
    reset();
    for(const mesh of hide)mesh.visible=true;
    for(const mesh of pieces){
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }};
}

/** Mount a single reversible set on the Detail clone, including during React effect replay. */
export function arrangeSilks(scene:Object3D,placeId:string,low:boolean):()=>void{
  const set=attached.get(scene)??install(scene,placeId,low);
  if(!set)return skip;
  attached.set(scene,set);
  set.users++;
  let active=true;
  return ()=>{
    if(!active)return;
    active=false;
    if(--set.users===0){attached.delete(scene);set.remove()}
  };
}
