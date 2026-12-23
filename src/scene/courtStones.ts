import * as THREE from 'three';

/** Each flower bed uses two-ring, five-sided stones. Each distinct pole
 * column occurs exactly 30 times in the indexed source, including seams.
 * Keep the master placement and height, smoothing only the silhouette. */
export function wornStones(source:THREE.BufferGeometry){
 const position=source.getAttribute('position'),index=source.getIndex();
 if(!index||index.count%60||index.count>30000)return null;
 const columns=new Map<string,{x:number;z:number;min:number;max:number;n:number}>();
 for(let j=0;j<index.count;j++){
  const i=index.getX(j),x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  const key=x+','+z;
  const pole=columns.get(key);
  if(!pole)columns.set(key,{x,z,min:y,max:y,n:1});
  else{pole.min=Math.min(y,pole.min);pole.max=Math.max(y,pole.max);pole.n++;}
 }
 const stones=[...columns.values()].filter(v=>v.n===30&&v.max-v.min>.18&&v.max-v.min<.26);
 if(!stones.length||stones.length*60!==index.count)return null;
 const unit=new THREE.SphereGeometry(1,8,5);
 const points=unit.getAttribute('position'),faces=unit.getIndex()!;
 const coords=new Float32Array(stones.length*points.count*3),colors=new Float32Array(coords.length);
 const indices=new Uint16Array(stones.length*faces.count);
 for(const [k,s] of stones.entries()){
  const phase=7*s.x+41*s.z;
  const tint=.61+.18*Math.sin(phase);
  const lean=Math.sin(phase*3)*.2;
  const offset=k*points.count;
  for(let i=0;i<points.count;i++){
   const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
   const delta=Math.sin(phase+3*x+6*z+y)*.11;
   const v=(offset+i)*3;
   coords[v]=s.x+.22*(x*(1+delta)+lean*z);
   coords[v+1]=(s.max+s.min)*.5+(s.max-s.min)*.49*(y+delta*.6+x*lean);
   coords[v+2]=s.z+.18*(z*(1-delta)-lean*x);
   const value=tint*(.77+.23*y+delta);
   colors[v]=value*1.11;colors[v+1]=value*.95;colors[v+2]=value*(.8+.24*y);
  }
  for(let i=0;i<faces.count;i++)indices[k*faces.count+i]=offset+faces.getX(i);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(coords,3));
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 g.setIndex(new THREE.BufferAttribute(indices,1));g.computeVertexNormals();g.computeBoundingSphere();
 g.userData={...source.userData,wornStones:stones.length};
 return g;
}
