import {BufferGeometry,Color,Float32BufferAttribute,Vector3} from 'three';

// Thin leaves are folded down their midrib. A blade has a weighted base,
// a bend in space and a swept tip. No camera-facing cards or image maps.
const up=new Vector3(0,1,0);
export function gardenInk(seed:number){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const between=(a:number,b:number)=>a+rand()*(b-a);
  const ink=new Color();
  const vertex=(x:number,y:number,z:number,k:number)=>{
    xyz.push(x,y,z);rgb.push(ink.r*k,ink.g*k,ink.b*k);
    return xyz.length/3-1;
  };
  const link=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,b,d,c);

  function blade(c:string,a:Vector3,tip:Vector3,width:number,lift:number,twist=0,shade=.6,steps=4){
    ink.set(c);
    const axis=tip.clone().sub(a).normalize();
    const side=axis.clone().cross(up);
    if(side.lengthSq()<.00001)side.set(1,0,0);
    side.normalize().applyAxisAngle(axis,twist);
    const x=side.x*width,y=side.y*width,z=side.z*width;
    const first=xyz.length/3;
    for(let j=0;j<=steps;j++){
      const t=j/steps,h=4*t*(1-t),b=.155*width*h;
      const w=j===steps?.015:(.07+.93*Math.sqrt(h))*(1.1-.3*t);
      const k=shade+(1.12-shade)*Math.sqrt(t);
      const px=a.x*(1-t)+tip.x*t,py=a.y*(1-t)+tip.y*t+lift*h,pz=a.z*(1-t)+tip.z*t;
      const i=vertex(px-x*w,py-y*w-b,pz-z*w,k*.82);
      vertex(px,py+b,pz,k*1.13);
      vertex(px+x*w,py+y*w-b,pz+z*w,k*.93);
      if(i>first){link(i-3,i,i-2,i+1);link(i-2,i+1,i-1,i+2)}
    }
  }

  // A cupped, round-ended petal (or a pointed leaf) in an arbitrary
  // flower plane. Four triangles keep dense sprays light enough for phones.
  function petal(c:string,a:Vector3,tip:Vector3,normal:Vector3,width:number,bow:number,round=.72,shade=.48){
    ink.set(c);
    const across=normal.clone().cross(tip.clone().sub(a)).normalize().multiplyScalar(width);
    const middle=a.clone().lerp(tip,.49).addScaledVector(normal,bow);
    const end=a.clone().lerp(tip,round===0?.68:.82).addScaledVector(normal,.67*bow);
    const i=vertex(a.x,a.y,a.z,shade);
    const pair=(p:Vector3,w:number,k:number)=>{
      vertex(p.x-w*across.x,p.y-w*across.y,p.z-w*across.z,k*.86);
      vertex(p.x+w*across.x,p.y+w*across.y,p.z+w*across.z,k);
    };
    pair(middle,1,.82);pair(end,round||.52,1.06);
    vertex(tip.x,tip.y,tip.z,1.14);
    indices.push(i,i+1,i+2);
    link(i+1,i+3,i+2,i+4);
    indices.push(i+3,i+5,i+4);
  }

  function stalk(c:string,a:Vector3,b:Vector3,r:number,top:number,n=6,base=.68){
    ink.set(c);
    const forward=b.clone().sub(a).normalize(),x=forward.clone().cross(up);
    if(x.lengthSq()<.00001)x.set(1,0,0);
    x.normalize();
    const z=x.clone().cross(forward);
    const start=xyz.length/3;
    for(let i=0;i<n;i++){
      const angle=2*Math.PI*i/n,cs=Math.cos(angle),sn=Math.sin(angle);
      const dx=x.x*cs+z.x*sn,dy=x.y*cs+z.y*sn,dz=x.z*cs+z.z*sn;
      const k=.91+.076*cs+.084*Math.cos(angle*3);
      const p=vertex(a.x+r*dx,a.y+r*dy,a.z+r*dz,k*base);
      vertex(b.x+top*dx,b.y+top*dy,b.z+top*dz,k);
      const q=i===n-1?start:p+2;
      link(p,p+1,q,q+1);
    }
  }

  // Two tinted pyramids sharing their equator. Buds only cover a few
  // pixels, even in the close-ups, so a sphere wastes hundreds of faces.
  function bud(c:string,centre:Vector3,direction:Vector3,r:number,depth:number){
    ink.set(c);
    const a=direction.clone().cross(up);
    if(a.lengthSq()<1e-6)a.set(1,0,0);
    a.normalize();
    const b=direction.clone().cross(a);
    const at=(d:Vector3,t:number,k:number)=>vertex(
      centre.x+d.x*t,centre.y+d.y*t,centre.z+d.z*t,k);
    const root=at(direction,-depth,.51),tip=at(direction,depth,1.3);
    const ring=[at(a,r,.78),at(b,r,1.01),at(a,-r,.97),at(b,-r,.89)];
    for(let i=0;i<4;i++){
      const u=ring[i],v=ring[(i+1)%4];
      indices.push(root,v,u,tip,u,v);
    }
  }

  // Carry one bark ring from joint to joint. Shared normals prevent
  // seams and open ends at the bends of a tree trunk.
  function limb(nodes:Vector3[],radii:number[],c:string,sides=12){
    ink.set(c);
    const start=xyz.length/3;
    for(let j=0;j<nodes.length;j++){
      const tangent=nodes[Math.min(nodes.length-1,j+1)].clone().sub(nodes[Math.max(0,j-1)]).normalize();
      const axis=new Vector3(1,0,0).cross(tangent).normalize();
      const across=tangent.clone().cross(axis);
      const middle=nodes[j];
      for(let k=0;k<sides;k++){
        const t=2*Math.PI*k/sides+.072*j;
        const r=radii[j]*(1+.067*Math.cos(5*t)+.051*Math.sin(3*t-.39*j));
        const v=middle.clone().addScaledVector(axis,r*Math.cos(t)).addScaledVector(across,r*Math.sin(t));
        const i=vertex(v.x,v.y,v.z,.72+.195*(1+Math.cos(5*t))+.201*Math.sin(11*t+.85*j));
        if(j){const next=k===sides-1?start+j*sides:i+1;link(i-sides,next-sides,i,next)}
      }
    }
  }

  function stone(c:string,x:number,y:number,z:number,rx:number,ry:number,rz:number,turn:number,n=8){
    ink.set(c);
    const sn=Math.sin(turn),cs=Math.cos(turn),lean=between(-.27,.27),style=rand();
    const offset=xyz.length/3;
    const levels=n<7?[-.74,.11,.68,1]:[-.95,-.21,.28,.68,.87,1];
    for(const [j,t] of levels.entries())for(let i=0;i<n;i++){
      const angle=2*Math.PI*i/n;
      const bulge=Math.pow(1-t*t,.24+style*.23);
      const r=bulge*(1+.123*Math.sin(3*angle+turn)+.063*Math.cos(4*angle+t*4.6)+between(-.071,.074));
      const u=rx*(r*Math.cos(angle)+lean*t),v=rz*r*Math.sin(angle);
      const k=(.28+.72*(t+1)*.5)*between(.82,1.08);
      const p=vertex(x+cs*u+sn*v,y+ry*(t+.114*bulge*Math.sin(2*angle+turn)),z-sn*u+cs*v,k);
      if(j){const q=i<n-1?p+1:offset+j*n;link(p-n,p,q-n,q)}
    }
  }

  function bake(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setIndex(indices);
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {rand,between,blade,petal,bud,limb,stone,stalk,bake};
}
export type GardenInk=ReturnType<typeof gardenInk>;
