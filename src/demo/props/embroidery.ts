import {DataTexture,LinearFilter,LinearMipmapLinearFilter,SRGBColorSpace} from 'three';

// The sprig and chevrons belong to the stage design. Nothing on this silk
// identifies the first owner of the handkerchief.
const w=384,h=448,pi=Math.PI;
type Point=[number,number];
type Dye=[number,number,number];
const red:Dye=[164,58,60],rose:Dye=[216,99,90],blush:Dye=[251,169,139],cream:Dye=[255,238,198];
const dark:Dye=[29,84,86],jade:Dye=[67,137,129],mist:Dye=[162,202,175];
const ochre:Dye=[152,98,45],gold:Dye=[237,188,103];
export function silkMap(){
  const data=new Uint8Array(w*h*4);
  // A satin ground with a small bias-woven diaper pattern. Gaps between
  // the threads transmit more of the background than the padded stitches.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    const bias=Math.abs(((x+y)%48)-24),cross=Math.abs(((x-y+h*6)%48)-24);
    const damask=bias<2||cross<2?-5:bias<5&&cross<5?-8:0;
    const thread=((x+y)%3===0?4:-1)+((2*x-y)%4===0?-4:1);
    const lift=thread+damask+Math.round(3*Math.sin(.094*y+.041*x));
    data[i]=220+lift;data[i+1]=239+lift;data[i+2]=234+lift;
    data[i+3]=damask?246:235+thread;
  }
  const set=(x:number,y:number,c:Dye,a:number)=>{
    const i=4*(y*w+x);
    for(let k=0;k<3;k++)data[i+k]+=Math.round(a*(c[k]-data[i+k]));
    data[i+3]+=Math.round(a*(255-data[i+3]));
  };
  // Elliptical stitches taper at the extremities, including on bent stems.
  function dab(x:number,y:number,l:number,r:number,turn:number,c:Dye){
    const t=Math.cos(turn),b=Math.sin(turn);
    const dx=Math.abs(t)*l+Math.abs(b)*r,dy=Math.abs(b)*l+Math.abs(t)*r;
    for(let j=Math.max(0,Math.floor(y-dy));j<=Math.min(h-1,y+dy);j++)
      for(let i=Math.max(0,Math.floor(x-dx));i<=Math.min(w-1,x+dx);i++){
        const p=i-x,q=j-y;
        const d=((t*p+b*q)/l)**2+((t*q-b*p)/r)**2;
        if(d<1)set(i,j,c,Math.min(1,(1-d)*3));
      }
  }
  function stem(a:Point,b:Point,c:Point,r:number,dye:Dye){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(b[0]-c[0],b[1]-c[1]));
    for(let i=0;i<=n;i++){
      const u=i/n,v=1-u,radius=r*(1-.64*u);
      dab(a[0]*v*v+2*b[0]*v*u+c[0]*u*u,a[1]*v*v+2*b[1]*v*u+c[1]*u*u,radius,radius,0,dye);
    }
  }
  function leaf(x:number,y:number,r:number,turn:number){
    const l=r*Math.cos(turn),b=r*Math.sin(turn);
    dab(x+l,y+b,1.12*r,.367*r,turn,dark);
    dab(x+1.08*l-b*.06,y+1.08*b+l*.06,r,.265*r,turn+.06,jade);
    dab(x+l*.945-b*.029,y+b*.945+l*.029,r*.89,1.64,turn+.05,mist);
  }
  function bloom(x:number,y:number,r:number,turn:number){
    for(let i=0;i<5;i++){
      const a=i*pi*.4+turn,l=Math.cos(a),b=Math.sin(a);
      dab(x+r*.59*l,y+r*.59*b,r*.514,r*.424,a,red);
      dab(x+r*.608*l,y+r*.608*b,r*.459,r*.37,a,rose);
      for(const s of [-1,1]){
        dab(x+r*(.692*l+.12*s*b),y+r*(.692*b-.12*s*l),r*.344,r*.203,a-.22*s,blush);
        dab(x+r*(.811*l+.137*s*b),y+r*(.811*b-.137*s*l),r*.161,r*.084,a-.3*s,cream);
      }
    }
    dab(x,y,r*.316,r*.316,0,red);
    for(let i=0;i<10;i++){
      const a=i*pi*.2+turn;
      const l=Math.cos(a),b=Math.sin(a);
      dab(x+r*.242*l,y+r*.242*b,.219*r,1.19,a,cream);
      dab(x+r*.405*l,y+r*.405*b,.082*r,.082*r,0,gold);
    }
    dab(x,y,r*.157,r*.157,0,gold);
    dab(x+.018*r,y-.052*r,r*.083,r*.083,0,cream);
  }
  // Two flowering branches, with split highlights along the laid silk.
  stem([36,377],[167,341],[247,203],5.4,dark);
  stem([36,374],[167,338],[247,202],2.5,ochre);
  stem([127,330],[142,247],[86,209],3.7,dark);
  stem([182,290],[237,278],[264,301],3.2,dark);
  stem([226,239],[224,161],[191,133],3.4,dark);
  stem([217,252],[263,233],[301,248],2.5,ochre);
  leaf(82,355,26.5,-1.567);leaf(86,352,28,.053);leaf(123,322,23,-2.45);
  leaf(128,288,17,-.983);leaf(112,242,15,-1.51);leaf(110,237,21,-2.918);
  leaf(227,227,19,-2.457);leaf(221,192,21,-1.266);leaf(215,166,15,-2.762);
  leaf(229,243,21,.174);leaf(244,292,17,.81);leaf(247,292,21,-.325);
  bloom(154,277,43,.354);bloom(253,204,30.5,-.9);
  bloom(87,205,17,.2);bloom(196,133,13,-.75);
  dab(307,249,11,6,.414,red);dab(311,249,8,3,.402,blush);
  // Fine selvedge, double gold couching and a small chain of leaf pairs.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const edge=Math.min(x,w-1-x,h-1-y);
    if(edge<4||edge>=8&&edge<11)set(x,y,dark,1);
    else if(edge<8||edge>=14&&edge<16)set(x,y,gold,1);
    else if(edge>=16&&edge<19)set(x,y,jade,.82);
    if(y>=h-48&&y<h-25&&x>18&&x<w-19){
      const d=y-(h-37);
      set(x,y,Math.abs(d)>9?ochre:Math.abs(d)>7?gold:Math.abs(d)>5?red:rose,1);
    }
  }
  for(let x=24;x<w-24;x+=16){
    dab(x,h-37,6.5,2.1,.61,cream);
    dab(x+7,h-37,5.8,1.83,-.61,gold);
  }
  const map=new DataTexture(data,w,h);
  map.colorSpace=SRGBColorSpace;
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  map.name='folded-silk-sprig';
  return map;
}
