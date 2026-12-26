import {BufferGeometry,Color,Float32BufferAttribute,Uint8BufferAttribute,Vector3} from 'three';

type Point=[number,number,number];
export const surface={
  clay:1,floor:2,brick:3,wood:4,post:5,table:6,paper:7,blind:8,reed:9,quilt:10,linen:11,plain:12,
} as const;
export const teaBoard={x:.3525,z:.46,width:.675,depth:.29,matX:.571,matZ:.452};
type Finish=keyof typeof surface;
const tau=2*Math.PI;

// Share the same local coordinates across the room, including the light
// falling on the bed. The textile UVs follow folds, not the camera.
export class VisitBatch{
  private positions:number[]=[];
  private colors:number[]=[];
  private finish:number[]=[];
  private uv:number[]=[];
  private indices:number[]=[];
  private ink=new Color();
  constructor(readonly low:boolean){}

  point(kind:Finish,tint:number,x:number,y:number,z:number,k=1,u=0,v=0){
    const c=this.ink.setHex(tint);
    this.positions.push(x,y,z);
    this.colors.push(Math.min(255,c.r*255*k),Math.min(255,c.g*255*k),Math.min(255,c.b*255*k));
    this.finish.push(surface[kind]);
    this.uv.push(u,v);
  }
  grid(nx:number,ny:number,at:(u:number,v:number,i:number,j:number)=>void,loop=false){
    const start=this.positions.length/3,stride=nx+(loop?0:1);
    for(let j=0;j<=ny;j++)for(let i=0;i<stride;i++){
      at(i/nx,j/ny,i,j);
      if(j===ny||i===nx)continue;
      const p=start+j*stride+i,q=start+j*stride+(i+1)%stride;
      this.indices.push(p,p+stride,q,q,p+stride,q+stride);
    }
  }
  block(kind:Finish,tint:number,x:number,y:number,z:number,w:number,h:number,d:number){
    for(const s of [-1,1]){
      this.grid(1,1,(u,v)=>this.point(kind,tint,x+(u-.5)*w,y+(v-.5)*h,z+s*d*.5,.69+.31*v));
      this.grid(1,1,(u,v)=>this.point(kind,tint,x+s*w*.5,y+(v-.5)*h,z+(u-.5)*d,.61+.29*v));
      this.grid(1,1,(u,v)=>this.point(kind,tint,x+(u-.5)*w,y+s*h*.5,z+(v-.5)*d,s===1?1.08:.54));
    }
  }
  rod(tint:number,from:Point,to:Point,r:number,end=r,sides=5){
    const a=new Vector3(...from),b=new Vector3(...to),axis=b.clone().sub(a).normalize();
    const right=new Vector3(0,1,0).cross(axis);
    if(right.lengthSq()<1e-7)right.set(1,0,0);
    right.normalize();
    const up=axis.cross(right);
    const first=this.positions.length/3;
    this.grid(sides,1,(u,v)=>{
      const c=Math.cos(tau*u),s=Math.sin(tau*u),at=v?b:a,size=v?end:r;
      this.point('plain',tint,at.x+size*(right.x*c+up.x*s),at.y+size*(right.y*c+up.y*s),
        at.z+size*(right.z*c+up.z*s),.914+.128*c);
    },true);
    if(r>.01)for(const start of [first,first+sides]){
      for(let j=1;j<sides-1;j++)this.indices.push(start,start+j,start+j+1);
    }
  }
  turn(x:number,y:number,z:number,rings:number[][],n=this.low?14:23){
    this.grid(n,rings.length-1,(u,_v,_i,j)=>{
      const [r,h,tint]=rings[j];
      this.point('plain',tint,x+r*Math.sin(tau*u),y+h,z+r*Math.cos(tau*u));
    },true);
  }
  bake(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new Uint8BufferAttribute(this.colors,3,true));
    g.setAttribute('visitKind',new Uint8BufferAttribute(this.finish,1));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}
