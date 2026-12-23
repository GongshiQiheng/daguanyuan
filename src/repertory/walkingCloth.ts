import {Float32BufferAttribute,Mesh,Vector3,type BufferGeometry,type Object3D} from 'three';
import {ease} from './staging';

const bindings=new WeakMap<Object3D,number[]>();

// The leg mesh combines several disconnected pieces of silk. The gaiter
// overlaps the height of the shoe and vamp, so flood from above the shoe
// along triangle edges instead of bending the entire top of the shoe.
function clothMask(g:BufferGeometry,height:number) {
  const position=g.getAttribute('position'),index=g.getIndex()!;
  const edges:number[][]=Array.from({length:position.count},()=>[]);
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    edges[a].push(b);edges[b].push(c);edges[c].push(a);
  }
  const cloth=new Uint8Array(position.count);
  const queue:number[]=[];
  for(let i=0;i<position.count;i++){
    if(position.getY(i)+height>.074*height/.66){queue.push(i);cloth[i]=1}
  }
  for(let i=0;i<queue.length;i++)for(const next of edges[queue[i]]){
    if(!cloth[next]){queue.push(next);cloth[next]=1}
  }
  return cloth;
}

/** Only the actor copy gets the two relative shape keys. Restore the
 * unmodified geometry and channels on both a cut and a StrictMode remount. */
export function attachGaiter(leg:Object3D,height:number){
  const mesh=leg.children.find(child=>child instanceof Mesh);
  if(!(mesh instanceof Mesh)||mesh.morphTargetInfluences||!mesh.geometry.index)return ()=>{};
  const original=mesh.geometry,dict=mesh.morphTargetDictionary,previous=mesh.morphTargetInfluences;
  const geometry:BufferGeometry=original.clone();
  const pos=geometry.getAttribute('position'),mask=clothMask(geometry,height);
  const side=new Float32BufferAttribute(new Float32Array(pos.count*3),3);
  const forward=new Float32BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++)if(mask[i]){
    const y=(pos.getY(i)+height)*.66/height;
    const amount=.2*(.79*ease(y,.029,.095)+.09*ease(y,.095,.18));
    side.setX(i,amount);forward.setZ(i,amount);
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[side,forward];
  geometry.computeBoundingSphere();
  mesh.geometry=geometry;
  mesh.updateMorphTargets();
  const weights=mesh.morphTargetInfluences!;
  bindings.set(leg,weights);
  return ()=>{
    bindings.delete(leg);
    mesh.geometry=original;
    mesh.morphTargetDictionary=dict;
    mesh.morphTargetInfluences=previous;
    geometry.dispose();
  };
}

export function bendGaiter(leg:Object3D,base:Vector3){
  const weights=bindings.get(leg);
  if(!weights)return;
  const sy=base.y/.66;
  const delta=new Vector3(0,-base.y+.108*sy,.013*sy).applyQuaternion(leg.quaternion).add(leg.position);
  delta.set(base.x-delta.x,0,.013*sy-delta.z).applyQuaternion(leg.quaternion.clone().invert());
  weights[0]=delta.x/.2;
  weights[1]=delta.z/.2;
}
