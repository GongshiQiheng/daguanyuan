import {BufferGeometry, Color, Float32BufferAttribute, Vector3} from 'three';

export type Side='front'|'bend'|'back';
export type V=Vector3;
export type Paint=Color;
export const vec=(x:number,y:number,z:number)=>new Vector3(x,y,z);
export const tau=Math.PI*2;
export const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function smooth(a:number,b:number,x:number){
  const t=clamp((x-a)/(b-a));return t*t*(3-2*t);
}
export function seeds(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const dyes=new Map<number,Color>();
export function paint(hex:number){
  let c=dyes.get(hex);
  if(!c){c=new Color(hex);dyes.set(hex,c);}
  return c.clone();
}
export const wash=(a:number,b:number,t:number)=>paint(a).lerp(paint(b),clamp(t));

/** A batch is one indexed, vertex-tinted surface. No actor or camera state
 * goes into its geometry. A metre is the unit used by the existing rigs. */
export class Surface {
  private vertices:number[]=[];
  private colors:number[]=[];
  private coords:number[]=[];
  private indices:number[]=[];
  private wind:number[]=[];
  attr(p:V,c:Paint,u=p.x+.36*p.y,v=p.z+.78*p.y,w=0){
    this.vertices.push(p.x,p.y,p.z);
    this.colors.push(c.r,c.g,c.b);
    this.coords.push(u,v);
    this.wind.push(w);
    return this.vertices.length/3-1;
  }
  tri(a:number,b:number,c:number){this.indices.push(a,b,c);}
  quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,d,b,c,d);}
  /** Join adjacent sample rings, also useful for ribbons and ruled patches. */
  band(at:number,count:number,reverse=false){
    for(let i=0;i<count-1;i++){
      const a=at+i-count,b=at+i;
      if(reverse)this.quad(a,b,b+1,a+1);
      else this.quad(a,a+1,b+1,b);
    }
  }
  geometry(name:string,sways=false){
    const mesh=new BufferGeometry();
    mesh.name=name;
    mesh.setAttribute('position',new Float32BufferAttribute(this.vertices,3));
    mesh.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    mesh.setAttribute('uv',new Float32BufferAttribute(this.coords,2));
    if(sways)mesh.setAttribute('flex',new Float32BufferAttribute(this.wind,1));
    mesh.setIndex(this.indices);
    mesh.computeVertexNormals();
    mesh.computeBoundingSphere();
    return mesh;
  }
}

export type Knot=[V,number];
/** Sweep a tapered branch along a bent centre line. Parallel transport
 * keeps the bark ridges continuous when a bough bends back on itself. */
export function stem(dst:Surface,path:Knot[],tone:Paint,around=7,flute=0,close=false){
  let u:V|undefined,s=0,ring=0;
  for(let i=0;i<path.length;i++){
    const [p,r]=path[i];
    if(i)s+=path[i-1][0].distanceTo(p);
    const direction=path[Math.min(i+1,path.length-1)][0].clone().sub(path[Math.max(i-1,0)][0]).normalize();
    if(!u)u=Math.abs(direction.z)<.95?vec(0,0,1):vec(1,0,0);
    u.addScaledVector(direction,-u.dot(direction)).normalize();
    const v=direction.clone().cross(u);
    for(let j=0;j<=around;j++){
      const a=tau*j/around;
      const ridge=Math.sin(a*5+s*.67)+.43*Math.sin(a*3+s*2.08);
      const radius=r*(1+flute*ridge);
      const col=tone.clone().multiplyScalar((.89+.095*Math.cos(a*4))*(1+flute*2.18*ridge));
      const n=dst.attr(p.clone().addScaledVector(u,radius*Math.cos(a)).addScaledVector(v,radius*Math.sin(a)),col,j/around*2.7,s*.34);
      if(j===0)ring=n;
    }
    if(i)dst.band(ring,around+1);
    if(close&&(i===0||i===path.length-1)){
      const center=dst.attr(p,tone);
      for(let j=0;j<around;j++){
        if(i)dst.tri(center,ring+j,ring+j+1);
        else dst.tri(center,ring+j+1,ring+j);
      }
    }
  }
}
export function line(dst:Surface,start:V,end:V,r:number,c:number,n=7,to=r,close=false){
  stem(dst,[[start,r],[end,to]],paint(c),n,0,close);
}

/** Irregular rounded stones, beads and flower centres. */
export function pebble(dst:Surface,p:V,rx:number,ry:number,rz:number,c:Paint,rough=.17,n=7,h=4){
  for(let j=0;j<=h;j++){
    const b=Math.PI*(j/h-.5),s=Math.sin(b),r=Math.max(.012,Math.cos(b));
    let row=0;
    for(let i=0;i<=n;i++){
      const a=i/n*tau,m=rough*r*(Math.sin(a*3+p.x+2*b)+.53*Math.cos(a*4-5*p.z+b));
      const k=r*(1+m);
      const color=c.clone().multiplyScalar(.8+s*.28+m*.41);
      const point=vec(p.x+rx*(k*Math.cos(a)+rough*s),p.y+ry*s*(1+m*.33),p.z+rz*k*Math.sin(a));
      const v=dst.attr(point,color);
      if(i===0)row=v;
    }
    if(j)dst.band(row,n+1,true);
  }
}
