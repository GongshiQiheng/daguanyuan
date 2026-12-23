/**
 * Local sky visibility, baked into the far view only. Rasterize the original
 * courtyard massing from above and four pairs of oblique angles. This follows
 * real eaves, loggias and upper floors without depending on a shadow map or
 * introducing a fixed direction of sunlight into the night scene.
 */
import {Matrix4,Vector3} from 'three';

const resolution=384;
const solid=/^(?:plaster|roof|goldroof|darkwood|wood|floorwood|screen|stone|courtbase|cutstone|tile|goldtile)$/;
const receiver=/^(?:plaster|roof|goldroof|wood|darkwood|latticewood|screen|tile|goldtile|tilelight|goldtilelight|stone|cutstone|paving)$/;
const angles=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]];

function rasterize(zMap,points,indices){
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const x=points[a],y=points[a+1],u=points[b]-x,v=points[b+1]-y,s=points[c]-x,t=points[c+1]-y;
  const det=u*t-s*v;
  if(Math.abs(det)<1e-6)continue;
  const xmin=Math.max(0,Math.ceil(x+Math.min(0,u,s))),xmax=Math.min(resolution-1,Math.floor(x+Math.max(0,u,s)));
  const ymin=Math.max(0,Math.ceil(y+Math.min(0,v,t))),ymax=Math.min(resolution-1,Math.floor(y+Math.max(0,v,t)));
  for(let py=ymin;py<=ymax;py++)for(let px=xmin;px<=xmax;px++){
   const l=((px-x)*t-(py-y)*s)/det,r=((py-y)*u-(px-x)*v)/det;
   if(l<0||r<0||l+r>1)continue;
   const height=points[a+2]*(1-l-r)+l*points[b+2]+r*points[c+2];
   const index=py*resolution+px;
   if(height>zMap[index])zMap[index]=height;
  }
 }
}

export function bakeSky(doc){
 const stats={vertices:0,shaded:0};
 for(const place of doc.getRoot().listScenes()[0].listChildren()){
  if(!place.getExtras().placeId)continue;
  const surfaces=[];
  place.traverse(node=>{
   for(const p of node.getMesh()?.listPrimitives()??[]){
    const name=p.getMaterial().getName();
    if(!solid.test(name)&&!receiver.test(name))continue;
    const xyz=p.getAttribute('POSITION').getArray().slice(),matrix=new Matrix4().fromArray(node.getWorldMatrix()),v=new Vector3();
    for(let i=0;i<xyz.length;i+=3){
     v.fromArray(xyz,i).applyMatrix4(matrix).toArray(xyz,i);
    }
    surfaces.push({p,xyz,projected:new Float32Array(xyz.length),blocks:solid.test(name),shade:receiver.test(name)&&!p.getAttribute('COLOR_0')?new Float32Array(xyz.length/3):null});
   }
  });
  if(!surfaces.length)continue;
  const depth=new Float32Array(resolution*resolution);
  for(const [dx,dz] of angles){
   depth.fill(-Infinity);
   let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
   for(const {xyz,projected} of surfaces){
    for(let i=0;i<xyz.length;i+=3){
     const x=xyz[i]+dx*xyz[i+1],y=xyz[i+2]+dz*xyz[i+1];
     xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
     projected[i]=x;projected[i+1]=y;projected[i+2]=xyz[i+1];
    }
   }
   const scale=(resolution-3)/Math.max(.01,xmax-xmin,ymax-ymin);
   for(const {p,projected,blocks} of surfaces){
    for(let i=0;i<projected.length;i+=3){
     projected[i]=(projected[i]-xmin)*scale+1;
     projected[i+1]=(projected[i+1]-ymin)*scale+1;
    }
    if(blocks)rasterize(depth,projected,p.getIndices().getArray());
   }
   for(const {shade,projected} of surfaces){
    if(!shade)continue;
    for(let i=0;i<projected.length;i+=3){
     const index=Math.round(projected[i])+Math.round(projected[i+1])*resolution;
     const gap=depth[index]-projected[i+2];
     if(gap>Math.max(.12,1.1/scale))shade[i/3]+=Math.min(1,4/gap);
    }
   }
  }
  for(const {p,shade} of surfaces){
   if(!shade)continue;
   const rgb=new Uint8Array(shade.length*3);stats.vertices+=shade.length;
   for(let i=0;i<shade.length;i++){
    const level=Math.round(shade[i]*8/angles.length);
    if(level)stats.shaded++;
    rgb[i*3]=255-13*level;rgb[i*3+1]=255-12*level;rgb[i*3+2]=255-10*level;
   }
   const colors=doc.createAccessor().setType('VEC3').setNormalized(true).setArray(rgb).setBuffer(doc.getRoot().listBuffers()[0]);
   p.setAttribute('COLOR_0',colors);
  }
 }
 return stats;
}
