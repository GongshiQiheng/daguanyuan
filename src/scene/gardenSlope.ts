import {type BufferGeometry,BufferAttribute} from 'three';

const terraced=new WeakMap<BufferGeometry,BufferGeometry>();

// The relief stops at the last complete 4 m cell. At a grazing angle one
// can see the sky between that cell and the underlying shore fill. Pair the
// boundary with its existing, coincident lower row. Do not move either row.
function joinBanks(g:BufferGeometry){
 const p=g.getAttribute('position'),idx=g.index!.array;
 const boundary=new Uint16Array(p.count);
 // On a closed vertex fan each neighbour occurs twice and cancels out.
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2];
  boundary[a]^=b^c;boundary[b]^=a^c;boundary[c]^=a^b;
 }
 const fill=new Map<number,number>(),twins=new Int16Array(p.count).fill(-1);
 const grid=(x:number,z:number)=>Math.round(x/4)*128+Math.round(z/4);
 for(let i=0;i<p.count;i++)if(p.getY(i)<.04){
  const x=p.getX(i),z=p.getZ(i);
  if(Math.abs(x-4*Math.round(x/4))<.02&&Math.abs(z-4*Math.round(z/4))<.02)fill.set(grid(x,z),i);
 }
 for(let i=0;i<p.count;i++){
  if(!boundary[i]||p.getY(i)<.045||p.getY(i)>.5)continue;
  const x=p.getX(i),z=p.getZ(i);
  if(Math.max(Math.abs(x),Math.abs(z))>142)continue;
  const low=fill.get(grid(x,z));
  if(low!==undefined&&Math.abs(x-p.getX(low))<.001&&Math.abs(z-p.getZ(low))<.001)twins[i]=low;
 }
 const rim=new Set<number>();
 for(let i=0;i<idx.length;i++){
  const a=idx[i];
  if(twins[a]<0)continue;
  const b=idx[i%3===2?i-2:i+1];
  if(twins[b]>=0&&!rim.delete(b*p.count+a))rim.add(a*p.count+b);
 }
 const closed=new Uint16Array(idx.length+6*rim.size);
 closed.set(idx);
 let cursor=idx.length;
 for(const key of rim){
  const a=Math.floor(key/p.count),b=key%p.count;
  closed.set([a,twins[a],b,b,twins[a],twins[b]],cursor);cursor+=6;
 }
 g.setIndex(new BufferAttribute(closed,1));
}

// The shared 4 m relief grid crosses the western rooms of Aojing. At x=45
// the hill used to be 3.6 m high inside a building with a 50 cm stone floor.
// Fold the grid at the outer sill, keeping the hill under the stair and the
// clipped lake outline, flat shore fill, floors and route geometry intact.
export function terraceHill(source:BufferGeometry){
 const cached=terraced.get(source);
 if(cached)return cached;
 const p=source.getAttribute('position'),n=source.getAttribute('normal');
 if(!n||!p||source.index?.count!==31863||(p.count!==5979&&p.count!==6011))return source;
 const g=source.clone(),v=g.getAttribute('position');
 const crest:number[]=[],toe:number[]=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  // The clipped relief also has a free edge, up to 7.7 m above the
  // shore. Pair its two rows with existing vertices of the dry fill.
  if(x>=-4.1&&x<28.1&&z> -108.1&&z< -99.9){
   const grid=Math.round(x/4);
   if(Math.abs(x-4*grid)<.1){
    const j=grid+(grid<2?1:2);
    if(y<.04&&(!Number.isInteger(toe[j])||z>p.getZ(toe[j])))toe[j]=i;
    if(y>.045&&grid<=2&&Math.abs(z+108)<.1)crest[grid+1]=i;
    if(y>.08&&grid>=2&&Math.abs(z+104)<.1)crest[j]=i;
    if(y>.08&&grid===7&&Math.abs(z+100)<.1)toe[j]=i;
   }else if(Math.abs(x-6.312)<.05&&y<.04)toe[3]=i;
  }
  if(y<.045||x>52.2||x<9.9||z< -112.2||z> -99.9)continue;
  if(z> -100.2){
   // End the slope just above the flat shore fill instead of leaving
   // an open edge between the two meshes.
   v.setY(i,.028);
  }else if(x>43.9){
   if(x<44.1)v.setX(i,42.62);
   if(z< -111.9)v.setZ(i,-114.86);
   v.setY(i,.079);
  }else if(x>39.9)v.setX(i,38.9);
 }
 if(crest.length===10&&toe.length===10&&[...crest,...toe].every(Number.isInteger)){
  const original=source.index.array,closed=new Uint16Array(original.length+54);
  closed.set(original);
  for(let i=0;i<9;i++)closed.set([crest[i],toe[i],crest[i+1],toe[i],toe[i+1],crest[i+1]],original.length+6*i);
  g.setIndex(new BufferAttribute(closed,1));
 }
 g.computeVertexNormals();
 // Keep the authored normals on all unrelated terrain and on the fill.
 const normal=g.getAttribute('normal');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  if(p.getY(i)<.045||x>56.2||x< -4.1||z< -116.2||z> -99.9||(x<35.9&&z< -108.1))
   normal.setXYZ(i,n.getX(i),n.getY(i),n.getZ(i));
 }
 joinBanks(g);
 terraced.set(source,g);terraced.set(g,g);
 return g;
}

// The fast mesh has isolated triangles instead of the two stair flights.
// Restore the exact moonsteps-1..3 stations and pitch of spatial_world.py.
// Share the mitred corner and expose only the visible part of each riser.
export function hillSteps(p:Pick<BufferAttribute,'getX'|'getY'|'getZ'|'count'>,index:BufferAttribute,xyz:number[],faces:number[]){
 const retained=new Uint16Array(index.count-293*3);
 let cursor=0;
 const inside=(i:number)=>p.getX(i)>33.5&&p.getX(i)<57.6&&p.getY(i)<8.38&&p.getZ(i)> -120&&p.getZ(i)< -109;
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  if(inside(a)&&inside(b)&&inside(c))continue;
  retained[cursor++]=a;retained[cursor++]=b;retained[cursor++]=c;
 }
 if(cursor!==retained.length)return index.array;
 const path=[[35,-111,8.22],[46,-117,4.82],[57,-118,.22]];
 const quad=(a:number,b:number,c:number,d:number)=>faces.push(a,b,c,a,c,d);
 for(let k=0;k<2;k++){
  const [x,z,h]=path[k],[u,w,low]=path[k+1];
  const count=Math.ceil((h-low)/.19),r=1.4/Math.hypot(u-x,w-z);
  const station=(j:number,y:number)=>{
   const t=j/count;
   const corner=k===0?j===count:j===0;
   const dx=corner?.416:r*(z-w),dz=corner?1.368:r*(u-x);
   const px=x+t*(u-x),pz=z+t*(w-z);
   xyz.push(px-dx,y,pz-dz,px+dx,y,pz+dz);
   return p.count+xyz.length/3-2;
  };
  for(let i=0;i<count;i++){
   const y=h+(low-h)*i/count;
   const a=station(i,y),b=station(i+1,y),c=station(i,.033),d=station(i+1,.033);
   const e=i+1===count&&k===1?d:station(i+1,h+(low-h)*(i+1)/count);
   quad(a,a+1,b+1,b);
   quad(a,b,d,c);quad(a+1,c+1,d+1,b+1);
   quad(b,b+1,e+1,e);
   if(!i&&!k)quad(a,c,c+1,a+1);
  }
 }
 return retained;
}
