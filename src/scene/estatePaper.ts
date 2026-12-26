import {DataTexture,LinearFilter,LinearMipmapLinearFilter,SRGBColorSpace} from 'three';

type Colour=[number,number,number];

// A single continuous landscape crosses all six folded leaves. Coordinates
// in this small painted atlas start at the bottom of the silk.
export function* riverScreen(night:boolean){
 const w=576,h=256;
 const pixels=new Uint8Array(w*h*4);
 let seed=1785;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const ink:Colour=[35,55,55],gold:Colour=[222,181,94],carmine:Colour=[183,69,37];
 const dab=(x:number,y:number,c:Colour,a:number)=>{
   if(x<0||x>=w||y<0||y>=h)return;
   const offset=(x+w*y)*4;
   for(let i=0;i<3;i++)pixels[offset+i]+=(c[i]-pixels[offset+i])*a;
 };
 const stroke=(x:number,y:number,u:number,v:number,r:number,c:Colour,alpha=1)=>{
   const d=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
   for(let j=0;j<=d;j++){
     const fx=x+(u-x)*j/d,fy=y+(v-y)*j/d;
     for(let px=Math.floor(fx-r);px<=fx+r;px++)for(let py=Math.floor(fy-r);py<=fy+r;py++){
       const a=Math.min(1,r-Math.hypot(px-fx,py-fy));
       if(a>0)dab(px,py,c,alpha*a);
     }
   }
 };
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=(x+w*y)*4,age=Math.sin((x+y*.4)/18)+Math.cos(x/31);
   const wash=1-.13*(y/h)**2+.011*age+.043*(random()-.5);
   pixels[k]=236*wash;pixels[k+1]=209*wash;pixels[k+2]=155*wash;pixels[k+3]=255;
   if((x-366)**2+(y-199)**2<15**2)dab(x,y,carmine,.87);
 }
 yield;
 const pine=(x:number,y:number,size:number)=>{
   const bend=(random()-.5)*size*.33;
   stroke(x,y,x+bend,y+size,size*.031+1,ink,.86);
   for(let i=0;i<6;i++){
     const t=.25+i*.145,px=x+bend*t,py=y+size*t;
     const a=(i%2?-1:1)*size*(.53-.29*t);
     stroke(px,py,px+a,py+size*.08,1.06,ink);
     for(let j=0;j<5;j++){
       const q=px+a*(.55+random()*.71);
       stroke(q,py+size*.08,q+size*.081,py+(.04+random()*.16)*size,1+size*.03,ink,.69);
     }
   }
 };
 function* ridge(layer:number,at:number,bottom:number,col:Colour){
   for(let x=0;x<w;x++){
     if(x%128===0)yield;
     const u=x/49+layer*2.92;
     const l=at+Math.sin(u)*19+13*Math.sin(u*2.3)+9*Math.cos(u*3.8)+5*Math.sin(14*u)+random()*4;
     for(let y=bottom;y<=l;y++){
       const shade=.8+.2*Math.cos(.47*x-.22*y+1.8*Math.sin(u*6))+.07*random();
       const mist=Math.min(1,Math.max(0,(y-bottom)/46));
       dab(x,y,col,Math.min(.94,(.3+layer*.18)*mist*shade));
       if(y>l-1.42)dab(x,y,layer===2?gold:ink,.54);
     }
     if(layer>0&&random()<.085)pine(x,l-3,2.6+layer*3*random());
   }
 };
 yield* ridge(0,146,69,[104,128,124]);
 yield* ridge(1,120,59,[46,118,127]);
 yield* ridge(2,91,42,[26,84,89]);
 yield;
 for(let j=0;j<160;j++){
   const x=random()*w,y=random()*63;
   stroke(x,y,x+3+random()*49,y+.25,1,random()<.53?ink:gold,.36);
 }
 for(const [x,y] of [[250,187],[268,181],[266,195],[248,173],[230,178]]){
   stroke(x-6,y+2,x,y-1,1.15,ink,.83);
   stroke(x,y-1,x+5,y+3,1.1,ink,.86);
 }
 for(const side of [-1,1]){
   for(let x=0;x<202;x++){
     const m=side<0?x:w-1-x;
     const h=8+(1-x/202)*(67+16*Math.sin(x/24+side)+5*Math.sin(x/5));
     for(let y=0;y<h;y++)dab(m,y,ink,.81+random()*.15);
     if(x%13===1)pine(m,h-1,8+random()*44*(1-x/207));
   }
 }
 yield;
 // A low boat in the negative space, with its single raised oar.
 stroke(343,30,367,30,1.82,ink);stroke(339,33,343,30,1.45,ink);
 stroke(366,30,372,34,1.55,ink);stroke(350,32,350,38,1.59,carmine);
 stroke(343,36,355,36,1.04,ink);stroke(365,36,375,25,1,ink);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const edge=(1-.18*Math.pow(Math.abs(x%96-47.5)/48,6))*(1-.12*(1-y/h));
   for(let i=0;i<3;i++)pixels[(x+w*y)*4+i]*=edge*(night?[.85,.72,.6][i]:1);
 }
 const map=new DataTexture(pixels,w,h);
 map.colorSpace=SRGBColorSpace;map.generateMipmaps=true;
 map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;map.needsUpdate=true;
 return map;
}
