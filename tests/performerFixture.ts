import {readFileSync} from 'node:fs';
import {Group,Vector3} from 'three';
import {rigOf,type Rig} from '../src/repertory/rig';

// The transform hierarchy and anchors live in the GLB JSON chunk. Avoid
// decoding vertex buffers for tests that only exercise rigid joints.
type Node={
  name?:string; extras?:Record<string,unknown>;children?:number[];
  translation?:number[];rotation?:number[];scale?:number[];
};
type Header={scene?:number;nodes:Node[];scenes:{nodes:number[]}[]};
export function readActor(id:string,look=id,high=false){
  const file=readFileSync('public/models/characters-stream/'+look+(high?'.glb':'-low.glb'));
  const json:Header=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
  const nodes=json.nodes.map(n=>{
    const o=new Group();
    o.name=n.name??'';o.userData=n.extras??{};
    if(n.translation)o.position.fromArray(n.translation);
    if(n.rotation)o.quaternion.fromArray(n.rotation);
    if(n.scale)o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
  const root=new Group();
  for(const j of json.scenes[json.scene??0].nodes)root.add(nodes[j]);
  return {root,rig:rigOf(root,id)};
}
export function palm(rig:Rig,side:'left'|'right'){
  const arm=rig[side+'Forearm'];
  if(!Number.isFinite(arm.userData.handAnchorY))throw Error('Missing anchor '+arm.name);
  return arm.localToWorld(new Vector3(0,arm.userData.handAnchorY,0));
}
