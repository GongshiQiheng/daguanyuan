import type {BufferGeometry} from 'three';

// r8_architecture.hall places open flower lattices at ±.37 bay, tilted
// .52 radians. Later masonry (qing_enclosures.rectangle) cuts through them.
// Rotate the four complete leaves back against the inside of the two jambs.
// This adjustment preserves the mortises, glazing and 3.3 m passage.
const fitted=new WeakSet<BufferGeometry>();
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
 if(!count)return;
 // Never split a face on a later re-export if the panel layout changes.
 for(let i=0;i<g.index.count;i+=3){
  const n=panel[g.index.getX(i)]+panel[g.index.getX(i+1)]+panel[g.index.getX(i+2)];
  if(n!==0&&n!==3)return;
 }
 fitted.add(g);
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
 position.needsUpdate=true;
 if(normal)normal.needsUpdate=true;
 if(g.boundingBox)g.computeBoundingBox();
 if(g.boundingSphere)g.computeBoundingSphere();
}
