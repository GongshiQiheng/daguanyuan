import type {BufferGeometry} from 'three';

// r8_architecture.hall places open flower lattices at ±.37 bay, tilted
// .52 radians. Later masonry (qing_enclosures.rectangle) cuts through them.
// Rotate the four complete leaves back against the inside of the two jambs.
// This adjustment preserves the mortises, glazing and 3.3 m passage.
const fitted=new WeakSet<BufferGeometry>();
function complete(g:BufferGeometry,panel:Uint8Array){
 if(!g.index)return false;
 // Never split a face on a later re-export if the panel layout changes.
 for(let i=0;i<g.index.count;i+=3){
  const n=panel[g.index.getX(i)]+panel[g.index.getX(i+1)]+panel[g.index.getX(i+2)];
  if(n!==0&&n!==3)return false;
 }
 return true;
}
function finish(g:BufferGeometry){
 fitted.add(g);
 g.attributes.position.needsUpdate=true;
 if(g.attributes.normal)g.attributes.normal.needsUpdate=true;
 if(g.boundingBox)g.computeBoundingBox();
 if(g.boundingSphere)g.computeBoundingSphere();
}
export function fitGateScreens(g:BufferGeometry,lattice:boolean){
 const position=g.getAttribute('position'),normal=g.getAttribute('normal');
 if(!position||!g.index||fitted.has(g))return;
 const c=Math.cos(.52),s=Math.sin(.52);
 const panel=new Uint8Array(position.count);
 let count=0;
 for(let i=0;i<position.count;i++){
  const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i);
  if(x<.99||x>2.23||Math.abs(z)<1.878||Math.abs(z)>2.64||y<.91||y>5.39)continue;
  const dz=z-Math.sign(z)*2.25,u=(x-1.702)*c-dz*s,w=(x-1.702)*s+dz*c;
  if(Math.abs(w)>.123||!lattice&&Math.abs(u)<.38&&y>=1.18&&y<=5)continue;
  panel[i]=1;count++;
 }
 if(!count||!complete(g,panel))return;
 for(let i=0;i<position.count;i++){
  if(!panel[i])continue;
  const x=position.getX(i),z=position.getZ(i),side=Math.sign(x),face=Math.sign(z);
  const dx=Math.abs(x)-1.702,dz=z-face*2.25;
  position.setX(i,side*(2.337-face*(dx*c-dz*s)));
  position.setZ(i,face*(1.981-(dx*s+dz*c)));
  if(normal){
   const u=normal.getX(i)*side,w=normal.getZ(i);
   normal.setX(i,-face*side*(u*c-w*s));normal.setZ(i,-face*(u*s+w*c));
  }
 }
 finish(g);
}

// In the enclosed halls the earlier open leaves pass through the plaster
// and extend above the later lintel. Keep both stiles and all the original
// carved bars together, turning them on the actual outer jambs.
const fronts:Record<string,[number,number]>={
 longcuian:[6,-4],yihongyuan:[4,-5],xiaoxiangguan:[4.4,-3.8],hengwuyuan:[4.6,-7.25],
};
export function courtOpening(id:string){
 if(!Object.hasOwn(fronts,id))return;
 const [bay,front]=fronts[id];
 // The approach from Yihong's banana leaves crosses obliquely at the
 // foot of the steps. Open this pair further to clear that sightline.
 return {bay,front,half:bay*.14,jamb:Math.min(.38*bay,1.65)-.037,angle:id==='yihongyuan'?1.535:1.29,hinge:front+.253};
}
export function fitCourtJoinery(g:BufferGeometry,name:string,role:string){
 if(fitted.has(g)||!g.index||!g.attributes.position)return;
 const p=g.attributes.position,normal=g.attributes.normal;
 if(name.includes('dicuiting')){
  // The lanterns were hung on the centre lines of the wooden pillars.
  // Keep their ribs, shade, wire and both end plates together. The square
  // roof is higher over the diagonal hangers than the four side ones.
  if(!['lantern','darkwood','gold'].includes(role))return;
  const lamp=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++){
   if(Math.abs(Math.hypot(p.getX(i),p.getZ(i))-4)<.25&&p.getY(i)<4.78)lamp[i]=1;
  }
  if(!complete(g,lamp))return;
  for(let i=0;i<p.count;i++)if(lamp[i]){
   const x=p.getX(i),z=p.getZ(i),a=Math.round(Math.atan2(z,x)*4/Math.PI),angle=a*Math.PI/4;
   p.setX(i,x+.68*Math.cos(angle));p.setZ(i,z+.68*Math.sin(angle));
   if(p.getY(i)>4.73)p.setY(i,p.getY(i)+(a%2?1:.482));
  }
  finish(g);
  return;
 }
 if((role!=='wood'&&role!=='latticewood')||name.includes('enclosure'))return;
 const id=name.match(/(longcuian|yihongyuan|xiaoxiangguan|hengwuyuan)_/)?.[1];
 if(!id)return;
 const {bay,front,half,jamb,angle,hinge}=courtOpening(id)!;
 const c=Math.cos(.62),s=Math.sin(.62);
 const panel=new Uint8Array(p.count);
 let count=0;
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i)-front,y=p.getY(i);
  if(Math.abs(z)>.67||y<.545||y>4.017)continue;
  const x=Math.abs(p.getX(i))-.34*bay,u=x*c-z*s,w=x*s+z*c;
  if(Math.abs(u)>half+.044||Math.abs(w)>(role==='wood'?.081:.113))continue;
  if(role==='wood'&&Math.abs(u)<half-.045&&y>.68&&y<3.9)continue;
  panel[i]=1;count++;
 }
 if(!count||!complete(g,panel))return;
 const ca=Math.cos(angle),sa=Math.sin(angle);
 for(let i=0;i<p.count;i++)if(panel[i]){
  const sign=Math.sign(p.getX(i)),x=Math.abs(p.getX(i))-.34*bay,z=p.getZ(i)-front;
  const u=x*c-z*s-half,w=x*s+z*c;
  p.setXYZ(i,sign*(jamb+u*ca+w*sa),.718+(p.getY(i)-.555)*.77,hinge-u*sa+w*ca);
  if(normal){
   const a=normal.getX(i)*sign,b=normal.getZ(i),h=normal.getY(i)/.77;
   const dx=a*c-b*s,dz=a*s+b*c,k=1/Math.max(.0001,Math.hypot(a,b,h));
   normal.setXYZ(i,sign*(dx*ca+dz*sa)*k,h*k,(dz*ca-dx*sa)*k);
  }
 }
 finish(g);
}
