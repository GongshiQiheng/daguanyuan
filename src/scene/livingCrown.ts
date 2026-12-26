import {DoubleSide,type BufferGeometry,type MeshStandardMaterial} from 'three';

// Centres of the leader joints, converted from sunwen_botany.py to Y-up.
// Keep the leader and all primary branches connected. Only the inner stem
// and the flare at its root change width; the blossom positions stay put.
const leader=[
 [[0,0,0],[.16,1.3,.05],[-.13,2.5,-.12],[.12,3.8,-.2]],
 [[0,0,0],[.13,1.1,-.05],[-.13,2.25,-.1],[.06,3.1,-.02],[.1,4,-.12]],
 [[0,0,0],[.18,1.3,.08],[-.18,2.4,-.08],[.08,3.45,-.2],[-.2,4.15,-.25]],
];
function smooth(n:number){
 const f=Math.min(Math.max(n,0),1);
 return f*f*(3-2*f);
}
const rounded=new WeakSet<BufferGeometry>();

function taperBark(g:BufferGeometry,species:number){
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 const points=leader[species===4?1:species>=5?2:0];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(x*x+z*z>.62||y>3.1)continue;
  let k=1;
  while(k<points.length-1&&y>points[k][1])k++;
  const a=points[k-1],b=points[k],t=(y-a[1])/(b[1]-a[1]);
  const cx=a[0]+t*(b[0]-a[0]),cz=a[2]+t*(b[2]-a[2]);
  const dx=x-cx,dz=z-cz,r=Math.hypot(dx,dz);
  const strength=(1-smooth((r-.168)/.327))*(1-smooth((y-1.83)/1.27));
  const width=1-strength*(.29-.235*(1-smooth(y/.39)));
  p.setX(i,cx+width*dx+.045*strength*Math.sin(4.1*y));
  p.setZ(i,cz+width*dz-.032*strength*Math.sin(3.4*y));
  if(!n||r<.004||r>.19)continue;
  const w=.54*strength*(1-smooth((Math.abs(n.getY(i))-.25)/.5));
  const nx=(1-w)*n.getX(i)+w*dx/r,ny=n.getY(i),nz=(1-w)*n.getZ(i)+w*dz/r;
  const length=Math.hypot(nx,ny,nz)||1;
  n.setXYZ(i,nx/length,ny/length,nz/length);
 }
 p.needsUpdate=true;
 if(n)n.needsUpdate=true;
 if(g.boundingBox)g.computeBoundingBox();
 if(g.boundingSphere)g.computeBoundingSphere();
}

// A leaf in the source is made of four folded quads. Its UV centre is
// the raised midrib. Narrow the broad outer margins towards that point
// without moving the stem or tip. No new triangles, texture or alpha card.
function narrowLeaves(g:BufferGeometry,species:number){
 const p=g.getAttribute('position'),uv=g.getAttribute('uv'),index=g.index;
 if(!uv||!index||!p||index.count%24!==0)return;
 const moved=new Uint8Array(p.count);
 const width=species===1?.72:species===2||species===4?.93:species>=5?.83:.64;
 for(let i=0;i<index.count;i+=3){
  let centre=-1,edge=-1;
  for(let j=0;j<3;j++){
   const k=index.getX(i+j);
   if(Math.abs(uv.getY(k)-.5)>.006)continue;
   if(Math.abs(uv.getX(k)-.5)<.006)centre=k;
   else edge=k;
  }
  if(centre<0||edge<0||moved[edge])continue;
  moved[edge]=1;
  const u=p.getX(centre),v=p.getY(centre),w=p.getZ(centre);
  p.setXYZ(edge,u+(p.getX(edge)-u)*width,v+(p.getY(edge)-v)*.87,w+(p.getZ(edge)-w)*width);
 }
 p.needsUpdate=true;
}

const timber=`
vec2 trunk=vCanopy.xz+vCanopy.y*vec2(.13,-.17);
float bend=sin(dot(vCanopy,vec3(3.7,3.1,5.3)));
float furrow=sin(dot(trunk,vec2(64.1,-49.7))+1.72*bend);
float dust=sin(dot(vCanopy,vec3(164.,9.,85.))+furrow*1.35);
float fine=1.-smoothstep(.015,.061,length(fwidth(vCanopy)));
float lowStem=1.-smoothstep(.06,.56,vCanopy.y+.07*bend);
float bark=.69+.18*bend+.23*furrow+fine*.18*dust;
diffuseColor.rgb*=mix(vec3(.52,.46,.38),vec3(.28,.35,.17),lowStem)*bark;
`;

const leaves=`
float side=abs(vBlade.x-.5)*2.;
float limb=vBlade.y;
float midrib=1.-smoothstep(.018,.095,side);
float fine=1.-smoothstep(.033,.19,length(fwidth(vBlade)));
float ribs=sin(limb*56.-side*9.+cos(limb*5.));
float falloff=smoothstep(.0,.78,limb);
float body=.48+.35*falloff+.11*leafTint+.26*midrib*fine+.07*ribs*fine;
diffuseColor.rgb*=body*mix(vec3(.62,.77,.59),vec3(1.18,.98,.67),growth);
`;

const petals=`
float bloom=.71+.23*growth+.13*leafTint;
diffuseColor.rgb*=mix(vec3(.87,.71,.68),vec3(1.02,1.01,.98),leafTint)*bloom;
`;

export function treeSurface(g:BufferGeometry,m:MeshStandardMaterial,species:number){
 const bark=m.name==='sunwen_bark',twig=m.name==='sunwen_twig';
 const blade=/^sunwen_(leaf|red)/.test(m.name)||species===1&&m.name==='sunwen_gold';
 const flower=/^sunwen_(white|pink|petal)/.test(m.name);
 if(!bark&&!twig&&!flower&&!blade)return;
 if(!rounded.has(g)){
  if(bark)taperBark(g,species);
  else if(blade)narrowLeaves(g,species);
  rounded.add(g);
 }
 m.side=DoubleSide;
 m.roughness=bark||twig?.93:.76;
 const type=blade?'blade':flower?'blossom':'stem';
 const uv=blade?'varying vec2 vBlade;\n':'';
 m.onBeforeCompile=shader=>{
  shader.vertexShader=uv+'varying vec3 vCanopy;\n'+shader.vertexShader.replace('#include <project_vertex>',
   'vCanopy=transformed;\n'+(blade?'vBlade=uv;\n':'')+'#include <project_vertex>');
  shader.fragmentShader=uv+'varying vec3 vCanopy;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
float leafTint=.5+.5*sin(dot(vCanopy,vec3(5.8,6.11,-4.1)));
float growth=clamp(.10+.68*smoothstep(1.,4.28,vCanopy.y)+.18*leafTint,0.,1.);
${blade?leaves:flower?petals:timber}
`);
  if(blade||flower){
   // Aerial light reaches both sides of a petal. Soften sharp changes
   // between the four original faces without hiding the physical folds.
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
#include <normal_fragment_maps>
vec3 outward=normalize(vec3(vCanopy.x,.71+vCanopy.y*.14,vCanopy.z));
vec3 lit=mat3(viewMatrix)*outward;
normal=normalize(mix(normal,lit,${flower?'.39':'.32'}));
`);
  }
 };
 m.customProgramCacheKey=()=>'living-tree-'+type;
}
