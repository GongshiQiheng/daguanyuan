import {Box3,BufferGeometry,Matrix4,Mesh,Vector3,type Object3D} from 'three';

// The original model has a nine metre slab. The new dimensions and vase
// stand are a staging choice, not measurements given by the novel.
export const writingSurface={top:1.44,xScale:.61,yScale:(1.44-.587)/(1.861-.587),zScale:.67};
const fitted=new WeakSet<BufferGeometry>();
const generated=/^(?:Mobile_|r15_)?qiushuangzhai_(?:Sunwen_r18_study_|focal_)?(bookcloth|bookcover|ceramic|darkwood|bamboo|creamflower|leafdark|plants|furniture|gold|ink|ivory|marble|paper|wood)(?:\.?\d+)?$/;

function part(kind:string,{x,y,z}:Vector3){
  if((kind==='ceramic'||kind==='creamflower'||kind==='leafdark'||kind==='plants')&&
    Math.abs(x+8)<1.2&&Math.abs(z+7)<1.2&&y>.51&&y<3.5)return 'flowers';
  if(y<.49||y>3||Math.abs(x)>4.57||z> -4.64)return;
  if(z< -7.35)return Math.abs(x)<.45&&z> -8.26&&y<1.91?'chair':undefined;
  if(kind==='wood'){
    if(y<1.835||z> -6.145)return;
    if(z< -6.49)return 'pots';
  }
  // Keep the diagonal braces of the front screen in place.
  if(kind==='furniture'&&y>.64&&y<1.12)return;
  if(kind==='darkwood'&&y>1.955)return 'inkstones';
  return 'desk';
}

// Work in courtyard coordinates even after React reattaches a cached scene
// under a translated parent. Only the known generated study is eligible.
// Edit once, before its first upload, so the LRU owns every attribute.
export function fitStudy(scene:Object3D){
  scene.updateWorldMatrix(true,true);
  const rootInverse=scene.matrixWorld.clone().invert();
  const pieces:{mesh:Mesh<BufferGeometry>;kind:string;matrix:Matrix4}[]=[];
  let matched=false;
  scene.traverse(mesh=>{
    if(!(mesh instanceof Mesh))return;
    const kind=generated.exec(mesh.name)?.[1];
    if(!kind)return;
    const g:BufferGeometry=mesh.geometry;
    if(!g.index||g.groups.length)return;
    const matrix=new Matrix4().multiplyMatrices(rootInverse,mesh.matrixWorld);
    if(kind==='marble'){
      if(!g.boundingBox)g.computeBoundingBox();
      const slab=(g.boundingBox?.clone()??new Box3()).applyMatrix4(matrix);
      matched=fitted.has(g)||Math.abs(slab.max.y-1.861)<.015&&Math.abs(slab.max.x-4.425)<.025&&Math.abs(slab.min.z+7.125)<.025;
    }
    pieces.push({mesh,kind,matrix});
  });
  if(!matched)return false;
  const v=new Vector3();
  for(const {mesh,kind,matrix} of pieces){
    const g=mesh.geometry;
    if(fitted.has(g))continue;
    const inv=matrix.clone().invert(),p=g.attributes.position,ix=g.index!;
    let omit:Uint8Array|undefined,changed=false;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(matrix);
      const name=part(kind,v);
      if(!name)continue;
      if(name==='flowers'||name==='pots'){
        (omit??=new Uint8Array(p.count))[i]=1;
        continue;
      }
      if(name==='chair')v.z+=.4;
      else{
        v.x*=writingSurface.xScale;
        v.z=-6+(v.z+6)*writingSurface.zScale;
        if(name==='inkstones'){
          v.y-=.109;
          v.z+=.074;
        }
        v.y=.587+(v.y-.587)*writingSurface.yScale;
      }
      v.applyMatrix4(inv);
      p.setXYZ(i,v.x,v.y,v.z);
      changed=true;
    }
    if(omit){
      const keep:number[]=[];
      for(let j=0;j<ix.count;j+=3){
        const a=ix.getX(j),b=ix.getX(j+1),c=ix.getX(j+2);
        if(!omit[a]&&!omit[b]&&!omit[c])keep.push(a,b,c);
      }
      g.setIndex(keep);
    }
    if(changed){
      p.needsUpdate=true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
    fitted.add(g);
  }
  return true;
}

// Only the floor vase, not the ceramics on the workbench. The decoded
// mesh groups both, so reject an unrecognised shape or a shared triangle
// before swapping the coarse six-ring silhouette for the scroll holder.
export function fitStudio(scene:Object3D){
  scene.updateWorldMatrix(true,true);
  const inv=scene.matrixWorld.clone().invert();
  let selected=false;
  scene.traverse(node=>{
    if(!(node instanceof Mesh)||!/^(?:r15_)?nuanxiangwu_ceramic$/.test(node.name))return;
    const g:BufferGeometry=node.geometry;
    if(fitted.has(g)){selected=true;return}
    const indices=g.index,attr=g.attributes.position;
    if(!indices||g.groups.length)return;
    const transform=inv.clone().multiply(node.matrixWorld);
    const point=new Vector3(),vase=new Uint8Array(attr.count),box=new Box3();
    for(let i=0;i<attr.count;i++){
      point.fromBufferAttribute(attr,i).applyMatrix4(transform);
      if(Math.abs(point.x+5)>.45||Math.abs(point.z+7)>.45||point.y<.54||point.y>1.39)continue;
      vase[i]=1;
      box.expandByPoint(point);
    }
    if(Math.abs(box.max.y-1.376)>.008||Math.abs(box.min.y-.55)>.008||Math.abs(box.min.x+5.42)>.013)return;
    const keep:number[]=[];
    for(let j=0;j<indices.count;j+=3){
      const a=indices.getX(j),b=indices.getX(j+1),c=indices.getX(j+2);
      if(vase[a]!==vase[b]||vase[b]!==vase[c])return;
      if(!vase[a])keep.push(a,b,c);
    }
    g.setIndex(keep);
    fitted.add(g);
    selected=true;
  });
  return selected;
}
