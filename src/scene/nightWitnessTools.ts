import {Color,DoubleSide} from 'three';
import {Contacts} from './teaVessels';
import {VisitBatch,type surface} from './visitRoomBatch';

export type Finish=keyof typeof surface;
export type Point=[number,number,number];
export const tau=Math.PI*2;
export const gold=0xe4b364,brass=0xbd8641,bronze=0x885331;
export const rose=0x672619,walnut=0x52281e,cedar=0x973f26;
export const blue=0x254e6b,jade=0x7eb1a1,cream=0xffedd0;

// Keep the contact shadows, soft reflection on the floor and reflected
// lamplight on the shade in one vertex-alpha batch with no texture.
export class WitnessShade extends Contacts{
  light(x:number,y:number,z:number,w:number,d:number,strength:number,vertical=false){
    const first=this.tones.length;
    this.add(x,y,z,w,d,strength);
    const tint=new Color(0xffa251);
    for(let i=first;i<this.tones.length;i+=4){
      tint.toArray(this.tones,i);
      if(vertical){
        const j=i*3/4;
        this.points[j+1]+=this.points[j+2]-z;
        this.points[j+2]=z;
      }
    }
  }
  mesh(){
    const m=super.mesh();
    m.material.side=DoubleSide;m.material.forceSinglePass=true;
    m.name='night-witness-soft-light';
    return m;
  }
}

export class WitnessBatch extends VisitBatch{
  jewel(c:number,x:number,y:number,z:number,w:number,h:number,d:number,kind:Finish='brick',n=6){
    this.grid(n,this.low?3:4,(u,v)=>{
      const a=u*tau,b=(v-.5)*Math.PI,k=Math.cos(b);
      this.point(kind,c,x+w*k*Math.sin(a),y+h*Math.sin(b),z+d*k*Math.cos(a),.7+.5*v);
    },true);
  }
  // The second coordinate on turned ware follows its profile; the first
  // wraps once around the vessel. Reserve a seam for the painted bands.
  vessel(kind:Finish,x:number,y:number,z:number,rings:number[][],n:number,lobes=0,outer=rings.length){
    this.grid(n,rings.length-1,(u,_v,_i,j)=>{
      const [radius,h,c]=rings[j],a=u*tau,r=radius*(1+lobes*Math.cos(a*8));
      this.point(kind,c,x+r*Math.sin(a),y+h,z+r*Math.cos(a),1,u,j<=outer?h:-h);
    });
  }
  // Slightly eased rims around the plinth, lacquer lid and tea board.
  board(c:number,x:number,y:number,z:number,w:number,h:number,d:number,lip:number,slope=0){
    const arc=this.low?3:5,s=Math.sin(slope),cs=Math.cos(slope);
    const profile=[[0,-h*.5,.51],[1,-h*.5,.72],[1,-h*.5+lip,.92],
      [1,h*.5-lip,.92],[.5,h*.5,1.22],[0,h*.5,1],[0,h*.5,1]];
    this.grid(4*arc,profile.length-1,(_u,_v,i,j)=>{
      const [t,py,k]=profile[j],corner=Math.floor(i/arc);
      const a=(corner+i%arc/(arc-1))*Math.PI*.5;
      const radius=lip*(.83+t),scale=j===profile.length-1?0:1;
      const dx=scale*((corner===0||corner===3?1:-1)*(w*.5-1.83*lip)+radius*Math.cos(a));
      const dz=scale*((corner<2?1:-1)*(d*.5-1.83*lip)+radius*Math.sin(a));
      this.point('wood',c,x+dx,y+cs*py+s*dz,z+cs*dz-s*py,k);
    },true);
    this.grid(1,1,(u,v)=>{
      const dz=(v-.5)*(d-2*lip);
      this.point('wood',c,x+(u-.5)*(w-2*lip),y-cs*h*.5+s*dz,z+cs*dz+s*h*.5,.49);
    });
  }
  ring(x:number,y:number,z:number,w:number,h:number,r:number,c=brass){
    this.grid(this.low?16:26,6,(u,v)=>{
      const a=u*tau,b=v*tau,bulge=Math.cos(b)*r;
      this.point('brick',c,x+Math.sin(a)*(w+bulge),y+Math.cos(a)*(h+bulge),z+Math.sin(b)*r);
    },true);
  }
}
