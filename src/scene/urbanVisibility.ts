import {waterLevel} from './waterGeometry';
import {Camera,DirectionalLight,DynamicDrawUsage,Frustum,InstancedMesh,Matrix4,Object3D,Sphere} from 'three';

type Part={mesh:InstancedMesh;basis:Matrix4};
type Row=readonly number[];

// One bounds test per complete building rather than per material. Its paper,
// doors, ridge, tiles and woodwork must enter and leave the picture together.
export function urbanBlock(parts:Part[],rows:readonly Row[]){
  const first=parts[0].mesh;
  const original=Array.from(new Set(parts.map(({mesh})=>mesh.instanceMatrix)),attr=>{
    attr.setUsage(DynamicDrawUsage);
    return {attr,source:attr.array.slice()};
  });
  const local=new Sphere(),part=new Sphere(),matrix=new Matrix4();
  for(const {mesh,basis} of parts){
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    local.union(part.copy(mesh.geometry.boundingSphere!).applyMatrix4(basis));
  }
  // Bounds are in world metres. UrbanContext has no parent transformation.
  const inverse=parts[0].basis.clone().invert();
  const bounds=rows.map((_,i)=>{
    // Undo the prototype matrix once. The component may be the tree crown,
    // whose scale and height differ from the trunk.
    first.getMatrixAt(i,matrix);
    return local.clone().applyMatrix4(matrix.multiply(inverse));
  });
  let lastCount=rows.length;
  const previous=new Int32Array(rows.length).map((_,i)=>i);
  const current=new Int32Array(rows.length);
  const casters=new Int32Array(rows.length);

  function cull(frustum:Frustum,shadow?:Frustum,mirror?:Frustum){
    let n=0,count=0;
    for(let i=0;i<bounds.length;i++){
      const volume=bounds[i];
      if(frustum.intersectsSphere(volume)||mirror?.intersectsSphere(volume))current[n++]=i;
      else if(shadow?.intersectsSphere(volume))casters[count++]=i;
    }
    // Three caches an instance upload in the shadow pass until the next
    // main projection. Never interleave shadow-only casters with visible
    // rows. When the shadow refresh ends, shortening count must be enough.
    current.set(casters.subarray(0,count),n);
    n+=count;
    let changed=n!==lastCount;
    for(let i=0;i<n&&!changed;i++)changed=current[i]!==previous[i];
    if(!changed)return;
    lastCount=n;
    for(const {mesh} of parts)mesh.count=n;
    if(!n)return;
    for(const {attr,source} of original){
      const a=attr.array;
      for(let k=0;k<n;k++){
        if(current[k]===previous[k])continue;
        const j=current[k]*16;
        for(let s=0;s<16;s++)a[16*k+s]=source[j+s];
      }
      // Upload the entire active prefix. Three can defer uploads while an
      // instance batch is outside both frusta, so earlier ranges might be stale.
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*16);
      attr.needsUpdate=true;
    }
    previous.set(current.subarray(0,n));
  }
  return {bounds,cull};
}

export function cityCulling(blocks:ReturnType<typeof urbanBlock>[]){
  const frustum=new Frustum(),view=new Matrix4(),last=new Matrix4();
  const mirror=new Frustum(),reverse=new Matrix4().makeScale(1,-1,1).setPosition(0,2*waterLevel,0);
  let priorShadow=false,ready=false;
  return (camera:Camera,sun?:Object3D)=>{
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(ready&&!sun&&!priorShadow&&view.equals(last))return;
    ready=true;last.copy(view);
    frustum.setFromProjectionMatrix(view);
    // The garden sky closes the horizon just beyond the fog's opaque limit.
    // Shorten only the far plane. Preserve large buildings crossing the limit.
    const far=frustum.planes[4];
    const depth=Math.max(128,camera.position.length()+35)+258;
    far.constant+=Math.min(0,depth-far.distanceToPoint(camera.position));
    // Reflect the six clipped planes in the pond. A roof can be visible in
    // the water even when it lies entirely above the top of the main frame.
    for(let i=0;i<6;i++)mirror.planes[i].copy(frustum.planes[i]).applyMatrix4(reverse);
    let shadow:Frustum|undefined;
    if(sun instanceof DirectionalLight&&sun.castShadow){
      sun.updateWorldMatrix(true,false);
      sun.target.updateWorldMatrix(true,false);
      sun.shadow.updateMatrices(sun);
      shadow=sun.shadow.getFrustum();
    }
    priorShadow=!!shadow;
    for(const block of blocks)block.cull(frustum,shadow,mirror);
  };
}
