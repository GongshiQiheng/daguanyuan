import {BufferGeometry,Color,Float32BufferAttribute} from 'three';
import type {XYZ} from './staging';

export type ViewSeason='warm'|'cold'|'moon';
// These receding washes are scenery. There are deliberately no buildings,
// names or traversable surfaces on the distant bank.
const palette={
  warm:['#f7e9cd','#b6d5df','#b2c1b6','#809d98','#779386','#506e67','#879878','#dbd6af'],
  cold:['#f8f6e8','#bbcfdf','#c4cfd0','#9aadb1','#87999d','#677d80','#b4bdb5','#f2f0e6'],
  moon:['#566779','#1a2c45','#3f5362','#2e434f','#2b4351','#1c323e','#344856','#92a49b'],
};
const tau=Math.PI*2;
const xyz=(r:number,a:number,h:number):XYZ=>[r*Math.sin(a),h,-r*Math.cos(a)];
const wash=(a:Color,b:Color,t:number)=>a.clone().lerp(b,t);
const ridge=(a:number,n:number)=>{
  const f=a+n*2.319;
  return .57*Math.sin(6*f)+.29*Math.sin(11*f+.43)+.151*Math.cos(27*f)+.075*Math.cos(51*f)+
    .024*Math.sin(117*f)+.013*Math.cos(323*f);
};

/** Concentric folds of painted mountains and a grove with volume. All
 * rings are modelled in world space to keep parallax in moving shots.
 * The near shore reaches below the platform even at the lowest angle. */
export function paintPanorama(season:ViewSeason){
  const [mist,blue,stone,green,grove,bark,leaf,sand]=palette[season].map(h=>new Color(h));
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  let seed=1637;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const mark=(v:XYZ,c:Color)=>{
    points.push(...v);colors.push(c.r,c.g,c.b);return points.length/3-1;
  };
  const strip=(columns:number,rows:number,make:(a:number,j:number)=>void)=>{
    const start=points.length/3;
    for(let i=0;i<columns;i++){
      const a=tau*i/columns;
      for(let j=0;j<rows;j++){
        make(a,j);
        const x=start+i*rows+j,y=start+(i+1)%columns*rows+j;
        if(j)indices.push(x-1,x,y,y,y-1,x-1);
      }
    }
  };
  // A sky gradient with a band of pearl cloud. No image or frame clock.
  strip(144,10,(a,j)=>{
    const t=j/9,base=wash(mist,blue,1-Math.exp(-4.72*t));
    const cloud=(.488+.292*Math.sin(7*a)+.136*Math.cos(11*a))*(j===2?.77:j===3?.35:0);
    const y=(j===0?-.56:t*t*1.14)+.028*ridge(a,j);
    mark(xyz(73,a,73*y),wash(base,mist,cloud));
  });
  // Keep the last ring and cap inside the far plane, even in wide shots.
  const top=mark([0,89,0],blue);
  for(let i=0;i<144;i++)indices.push(top,10*i+9,10*((i+1)%144)+9);
  for(let n=0;n<3;n++){
    const r=[60,42,29][n],tint=wash(stone,green,n/2);
    const base=wash(mist,tint,.29+.142*n);
    strip(694,5,(a,j)=>{
      const h=r*(.157-n*.037+(.081-.018*n)*ridge(a,n)+.003*Math.sin(239*a));
      const y=[-5,.066*h,.377*h,h-.063,h][j];
      const shade=wash(base,tint,[0,.086,.37,.88,1][j]);
      const ink=n===1?.93:.82;
      const broad=.044*Math.sin(a*47)*Math.sin(a*19);
      mark(xyz(r,a,y),wash(mist,shade,ink+broad+(random()-.54)*.019));
    });
  }
  const shore=(a:number)=>19+.92*Math.sin(a*9)+.55*Math.cos(a*17);
  strip(436,5,(a,j)=>{
    const r=shore(a),y=.332+ridge(a,8)*.264;
    mark(xyz(r+[.137,0,.113,.731,3][j],a,[-2,-.257,y*.38,y,0][j]),
      wash([bark,grove,sand,leaf,green][j],stone,random()*.216));
  });
  const crown=(x:number,y:number,z:number,w:number,h:number,c:Color)=>{
    // Small broken lobes share a flattened crown.
    const base=mark([x,y-.61*h,z],wash(bark,c,.53));
    const tip=mark([x+w*.163,y+h,z-h*.048],wash(c,leaf,.51));
    for(let k=0;k<10;k++){
      const a=k*tau/10,f=.729+.483*random();
      const v=mark([x+Math.cos(a)*w*f,y+h*(random()-.625)*.497,z+Math.sin(a)*w*f],
        wash(c,bark,random()*.378));
      const o=mark([x+Math.cos(a+.216)*w*f*.786,y+h*(.373+.461*random()),z+Math.sin(a+.216)*w*f*.762],wash(c,leaf,.226));
      const n=k===9?base+2:v+2;
      indices.push(base,v,n,tip,n+1,o,v,n,o,o,n,n+1);
    }
  };
  for(let i=0;i<150;i++){
    const a=tau*(i+2.034*random())/150;
    if(Math.cos(7*a)+.31*Math.sin(19*a)<-.858)continue;
    const r=shore(a)+.791+.839*random();
    const [x,,z]=xyz(r,a,0);
    const h=.707+1.465*random()+.911*(.634+.472*ridge(a,11));
    const lean=.397*(random()-.45),slim=i%7===0;
    const tint=wash(grove,leaf,.161+.68*random());
    const root=points.length/3;
    for(let k=0;k<3;k++){
      const theta=tau*k/3;
      mark([x+.055*Math.sin(theta),-.012,z+.055*Math.cos(theta)],bark);
    }
    const trunk=mark([x+lean,h,z-.188],bark);
    indices.push(root,root+1,trunk,root+1,root+2,trunk,root+2,root,trunk);
    const bare=season==='cold'&&i%3!==1;
    if(!bare&&i%3!==2)crown(x-.21,.414,z-.598,.704,.535+.36*random(),grove);
    for(let k=0;k<6;k++){
      const s=k/6,angle=k*2.389+i;
      const radius=h*(slim?.157:.323)*(1-s*.661);
      const dx=Math.sin(angle)*radius,dz=Math.cos(angle)*radius;
      const bx=x+lean+dx,bz=z-.136+dz,by=h*(.467+.579*s);
      const o=mark([x,h*(.342+.489*s),z],bark);
      mark([x,h*(.391+.489*s),z],bark);mark([bx,by,bz],bark);indices.push(o,o+1,o+2);
      if(!bare){
        crown(bx,by,bz,radius*1.135,h*(slim?.247:.197),tint);
        if(season==='cold')crown(bx,by+.107,bz,radius,.121,sand);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeBoundingSphere();
  return geo;
}
