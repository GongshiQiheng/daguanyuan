import * as THREE from 'three';

type Vertex = {p:THREE.Vector3;uv:THREE.Vector2;ring:Set<Vertex>;degree:number};

/** Resolve coincident split-normal corners in the authored four-face fans.
 * A fan has one shared stem, two shoulders, a raised midrib and a tip. Keep
 * the source untouched unless every triangle has a known botanical role. */
export function curvedPetals(source:THREE.BufferGeometry,foliage=false){
 const attr=source.getAttribute('position'),tex=source.getAttribute('uv'),index=source.getIndex();
 if(!index||!index.count||index.count%12||index.count>45000)return null;
 const map=new Map<number,Vertex>();
 const vertices:Vertex[]=[];
 // Draco positions occupy a 16-bit grid. A 17-bit column per axis fits
 // exactly in a JavaScript number. Decline to weld any distinct positions.
 const box=new THREE.Box3().setFromBufferAttribute(attr as THREE.BufferAttribute);
 const span=box.getSize(new THREE.Vector3());
 const scale=131071/Math.max(span.x,span.y,span.z);
 for(let i=0;i<attr.count;i++){
  const p=new THREE.Vector3().fromBufferAttribute(attr,i);
  const key=(Math.round((p.x-box.min.x)*scale)*131072+Math.round((p.y-box.min.y)*scale))*131072+Math.round((p.z-box.min.z)*scale);
  const vertex=map.get(key)??{p,uv:tex?new THREE.Vector2(tex.getX(i),tex.getY(i)):new THREE.Vector2(),ring:new Set<Vertex>(),degree:0};
  if(!vertex.p.equals(p))return null;
  map.set(key,vertex);vertices.push(vertex);
 }
 for(let i=0;i<index.count;i+=3){
  const triangle=[vertices[index.getX(i)],vertices[index.getX(i+1)],vertices[index.getX(i+2)]];
  for(const a of triangle){
   a.degree++;
   for(const b of triangle)if(a!==b)a.ring.add(b);
  }
 }
 const ribs=[...map.values()].filter(v=>v.degree===4&&v.ring.size===4);
 if(ribs.length*12!==index.count)return null;
 const segments=6,total=ribs.length*(3*segments-1);
 const positions=new Float32Array(total*3),colors=new Float32Array(total*3),uv=tex?new Float32Array(total*2):null;
 const faces=new Uint16Array(ribs.length*(segments-1)*12);
 let vertex=0,corner=0;
 const point=new THREE.Vector3(),sample=new THREE.Vector2();
 for(const rib of ribs){
  const rim=[...rib.ring];
  const base=rim.find(v=>v.degree>=4&&v.ring.size>=6);
  if(!base)return null;
  const tip=rim.find(v=>v!==base&&!base.ring.has(v));
  if(!tip)return null;
  const sides=rim.filter(v=>v!==base&&v!==tip);
  const along=tip.p.clone().sub(base.p),width=sides[0].p.clone().sub(sides[1].p).multiplyScalar(.5);
  const normal=new THREE.Vector3().crossVectors(along,width).normalize();
  const median=base.p.clone().lerp(tip.p,.5);
  if(normal.dot(rib.p.clone().sub(median))<0){normal.negate();width.negate();sides.reverse();}
  const spread=foliage?.72:.91,offset=vertex;
  const sideUV=sides[0].uv.clone().sub(sides[1].uv);
  const length=along.length();
  const jitter=Math.sin(113*base.p.x+67*base.p.z+rib.p.y*29);
  for(let row=0;row<=segments;row++){
   const f=row/segments,arch=Math.sin(f*Math.PI);
   const profile=foliage?arch**.82:arch**.56*(.79+.52*f);
   for(let strip=-1;strip<=1;strip++){
    if(strip!==0&&(row===0||row===segments))continue;
    const s=strip*spread*profile,edge=Math.abs(strip);
    const curve=foliage?(.129-.044*edge)*arch:(-.075+.165*edge)*arch+.17*f*f+.18*Math.sin(f*Math.PI*.72);
    point.copy(base.p).addScaledVector(along,f)
     .addScaledVector(width,s+.1*jitter*arch)
     .addScaledVector(normal,length*(curve+.031*jitter*f));
    if(uv)sample.copy(base.uv).lerp(tip.uv,f).addScaledVector(sideUV,s*.5).toArray(uv,2*vertex);
    const i=3*vertex;
    point.toArray(positions,i);vertex++;
    if(foliage){
     const tone=.46+f*.28+.11*jitter-.12*edge;
     colors[i]=tone*1.03;colors[i+1]=tone;colors[i+2]=tone*.70;
    }else{
     const tone=.82+.22*f+.11*edge+.07*jitter;
     colors[i]=tone;colors[i+1]=tone*(.65+.35*f);colors[i+2]=tone*(.31+.69*f);
    }
   }
  }
  for(let row=0;row<segments;row++)for(let strip=0;strip<2;strip++){
   const a=offset+row*3+strip-2,b=a+3;
   if(row<segments-1){
    faces[corner++]=row===0?offset:a;faces[corner++]=b;faces[corner++]=b+1;
   }
   if(row>0){
    faces[corner++]=a;faces[corner++]=row===segments-1?offset+3*segments-2:b+1;faces[corner++]=a+1;
   }
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(positions,3));
 if(uv)g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 g.setIndex(new THREE.BufferAttribute(faces,1));g.computeVertexNormals();g.computeBoundingSphere();
 g.userData={...source.userData,courtPetals:ribs.length};
 return g;
}
