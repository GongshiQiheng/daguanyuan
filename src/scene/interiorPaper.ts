import * as T from 'three';

export type Motif='bamboo'|'blossom'|'autumn'|'pine';
type RGB=[number,number,number];
const height=256,pane=256;
export const atlasWidth=(motif:Motif)=>motif==='bamboo'?384:512;
const wash:Record<Motif,RGB>={
  bamboo:[226,220,191],blossom:[221,175,135],autumn:[234,216,178],pine:[192,192,169],
};

// One small sRGB atlas per room. Light through the silk stays diffuse even
// next to the point lights. Each narrow panel is an original ink wash.
export function paintedPaper(style:Motif,night:boolean,oldGauze=false,windowsOnly=false){
  // The side rooms of the reed lodge have windows but no hanging scrolls.
  const width=windowsOnly?pane:atlasWidth(style);
  let seed=801;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pixels=new Uint8Array(width*height*4);
  const ink:RGB=style==='blossom'?[83,35,38]:[30,57,49];
  const paper=style==='bamboo'&&oldGauze?[163,188,144]:style==='bamboo'&&night?[214,187,145]:wash[style];
  const silk:RGB=night?[184,153,110]:[222,206,165];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const art=x>=pane,u=art?(x-pane)%128/128:x/pane,v=y/height;
    const fade=(u-.5)**2+(v-.49)**2;
    const glow=art?1-.18*fade:1-.57*fade-.065*(1-v);
    const fibre=5*(rand()-.5)+(y%3===0?-1:1);
    const offset=4*(x+y*width);
    const color=art?silk:paper;
    for(let i=0;i<3;i++)pixels[offset+i]=color[i]*glow+fibre;
    pixels[offset+3]=255;
  }
  function blend(x:number,y:number,c:RGB,a:number){
    const p=(x+y*width)*4;
    for(let i=0;i<3;i++)pixels[p+i]+=(c[i]-pixels[p+i])*a;
  }
  // Work in pixels with feathered ends. Curved sprays use tapered strokes.
  let left=0,right=pane;
  function stroke(x:number,y:number,X:number,Y:number,r:number,c:RGB,alpha:number,leaf=false,blur=1.8){
    const dx=X-x,dy=Y-y,L=dx*dx+dy*dy||1,b=r+blur;
    const hi=Math.min(right,Math.ceil(Math.max(x,X)+b)),top=Math.min(height,Math.ceil(Math.max(y,Y)+b));
    for(let j=Math.max(0,Math.floor(Math.min(y,Y)-b));j<top;j++){
      for(let i=Math.max(left,Math.floor(Math.min(x,X)-b));i<hi;i++){
        const t=Math.min(1,Math.max(0,((i-x)*dx+(j-y)*dy)/L));
        const d=Math.sqrt((x+dx*t-i)**2+(y+dy*t-j)**2);
        const brush=leaf?r*Math.sin(Math.PI*t):r;
        if(d<brush+blur)blend(i,j,c,alpha*Math.min(1,(brush+blur-d)/(2*blur)));
      }
    }
  }

  if(style==='bamboo'){
    for(const [base,lean,opacity] of [[-12,44,.24],[226,20,.22],[57,-16,.39],[250,-60,.43]]){
      for(let n=0;n<6;n++){
        const y=48*n-9,x=base+lean*y/256,side=x<128?1:-1;
        stroke(x,y,x+lean*48/256,y+48,2.1,ink,opacity);
        stroke(x-3,y,x+3,y,1.4,ink,opacity);
        if(n<1||rand()<.2)continue;
        const tip=x+side*(22+rand()*46),top=y+rand()*28;
        stroke(x,y,tip,top,1,ink,opacity);
        for(let i=0;i<10;i++){
          const t=.23+.77*rand(),u=x+t*(tip-x),v=y+t*(top-y);
          const angle=rand()*2.8-1.66,len=17+rand()*22;
          stroke(u,v,u+side*len*Math.cos(angle),v+len*Math.sin(angle),2+rand()*2.4,ink,opacity*.9,true);
        }
      }
    }
  }else{
    const tree=(x:number,y:number,a:number,len:number,depth:number)=>{
      const X=x+Math.cos(a)*len,Y=y+Math.sin(a)*len;
      stroke(x,y,X,Y,.8+depth*.55,ink,.34);
      if(depth){
        tree(X,Y,a+rand()*.57-.25,len*.82,depth-1);
        tree(X,Y,a+(rand()<.5?-1:1)*(.55+rand()*.52),len*.62,depth-1);
      }else if(style==='blossom'){
        for(let i=0;i<5;i++){
          const t=i*2*Math.PI/5;
          stroke(X,Y,X+6*Math.cos(t),Y+5*Math.sin(t),2.5,ink,.28);
        }
        stroke(X,Y,X,Y,2,[252,204,153],.74);
      }else{
        const pine=style==='pine';
        for(let i=0;i<(pine?12:6);i++){
          const t=rand()*Math.PI+(pine?0:Math.PI);
          stroke(X,Y,X+23*Math.cos(t),Y+16*Math.sin(t),pine?.78:4.9,ink,pine?.19:.25,true);
        }
      }
    };
    stroke(263,20,249,50,3.6,ink,.34);
    tree(-8,18,.96,58,4);tree(249,50,1.99,67,4);tree(3,253,-.41,47,3);
  }

  const moss:RGB=[59,87,65],black:RGB=[29,37,38],rust:RGB=[153,52,35],ocher:RGB=[226,151,64],cream:RGB=[244,218,158];
  const brush=(x:number,y:number,X:number,Y:number,r:number,c:RGB,a=.8,leaf=false)=>
    stroke(x+left,y,X+left,Y,r,c,a,leaf,.7);
  function twig(points:number[][],r:number,c:RGB){
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[X,Y]=points[i];
      brush(x,y,X,Y,r*(1-.77*i/points.length),c,.87);
    }
  }
  function petals(x:number,y:number,r:number,c:RGB,lotus=false){
    const count=lotus?9:5;
    for(let i=0;i<count;i++){
      const angle=lotus?(i-4)*.32:i*2*Math.PI/count+.17;
      const X=x+Math.sin(angle)*r*(.87+.14*rand()),Y=y+Math.cos(angle)*r;
      if(lotus)brush(x,y,X,Y,r*.268,c,.96,true);
      else brush(x,y,x+.67*(X-x),y+.67*(Y-y),r*.355,c,.96);
      brush(x,y,x+.72*(X-x),y+.72*(Y-y),lotus?.94:.61,cream,lotus?.78:.47,true);
    }
    brush(x,y,x,y,r*.223,ocher,.93);
    brush(x,y,x,y,r*.09,rust,.9);
  }
  function bird(x:number,y:number,side:number){
    brush(x-6*side,y+6,x+10*side,y+19,9,black,.96);
    brush(x-1*side,y+5,x+19*side,y+24,7,[193,118,57],.97);
    brush(x+7*side,y+4,x+11*side,y+17,5,cream,.87);
    brush(x+15*side,y+23,x+15*side,y+23,8,black,.98);
    brush(x+15*side,y+24,x+15*side,y+24,1.5,cream,1);
    brush(x+22*side,y+23,x+28*side,y+21,1.7,black,1,true);
    for(let i=0;i<3;i++)brush(x+4*side,y+15,x-(39-i*3)*side,y-13-i*5,2,black,.9);
    brush(x-20*side,y,x+6*side,y+18,5.5,moss,.96,true);
    brush(x-17*side,y+1,x+4*side,y+16,1,cream,.8);
  }
  function mountains(lake:boolean){
    brush(lake?31:93,lake?175:209,lake?31:93,lake?175:209,style==='pine'?20:13,
      style==='autumn'&&!lake?rust:cream,.93);
    for(let n=0;n<(lake?2:4);n++)for(let x=0;x<128;x++){
      const u=x/128,phase=n*2.5+(lake?3:0);
      const ridge=(lake?141:184)-n*44+19*Math.sin(5*u+phase)+7*Math.sin(29*u+phase)+3*Math.cos(75*u+1)+rand()*4;
      for(let y=Math.floor(ridge);y>=Math.max(0,ridge-79);y--){
        const a=(1-(ridge-y)/80)**1.8;
        blend(x+left,y,n===3?ink:[51,83,77],(.36+n*.147)*a);
      }
      if(n===2&&x%5===0){
        const Y=ridge+8+rand()*18;
        brush(x,ridge,x,Y,.62,ink,.78);
        for(let j=0;j<4;j++)brush(x-2-j,Y-3*j-2,x+2+j,Y-3*j,1.7,ink,.58,true);
      }
    }
    if(lake){
      for(let j=0;j<92;j++){
        const x=rand()*128,y=rand()*70;
        brush(x,y,x+rand()*32,y,.63,ink,.27);
      }
      brush(30,42,98,42,4,black,.98,true);
      twig([[43,43],[72,95],[72,43]],2,ink);
      for(let j=0;j<40;j++)brush(46+j*.6,48+j,69,48+j,.85,cream,.99);
      for(const [x,y,r] of [[18,204,5],[42,214,9],[73,217,6],[92,230,5]]){
        twig([[x-r,y+3],[x-2,y+2],[x,y],[x+r,y+5]],1.47,black);
      }
    }
  }
  for(left=pane;left<width;left+=128){
    right=left+128;
    const second=left>pane;
    if(style==='bamboo'){
      // Wet rocks and three ink culms.
      for(const [x,y,r] of [[31,37,26],[72,53,33],[94,21,21]]){
        for(let i=0;i<27;i++)brush(x-r+rand()*r,0,x+rand()*r,y+rand()*r,6,moss,.148,true);
      }
      for(const [x,s,alpha] of [[12,.065,.72],[27,.315,.89],[85,-.21,.84]]){
        for(let i=0;i<6;i++){
          const X=x+s*42*i,Y=i*42;
          brush(X,Y,X+s*42,Y+41,1.93,ink,alpha);
          brush(X-4,Y,X+4,Y,1.9,black,alpha);
          if(i<2||rand()<.3)continue;
          const sign=X<38?1:-1;
          for(let j=0;j<2;j++){
            const u=X+sign*(25+rand()*28),v=Y+rand()*27;
            brush(X,Y,u,v,.96,moss,.9);
            for(let n=0;n<6;n++){
              const a=rand()*3.3-1.93;
              brush(u,v,u+sign*29*Math.cos(a),v+32*Math.sin(a),2.12,ink,.76,true);
            }
          }
        }
      }
    }else if(style==='blossom'){
      // Two birds. One rests on a plum bough, the
      // other on a low flowering stem, with contrasting negative space.
      if(!second){
        twig([[-9,14],[34,78],[30,124],[72,158],[86,210],[127,234]],6,ink);
        twig([[29,124],[78,109],[112,126]],3,black);
        twig([[53,141],[29,178],[10,209]],2.8,ink);
        bird(66,111,1);
        for(const [x,y] of [[20,194],[41,166],[84,198],[87,216],[106,226],[18,55],[107,123]])petals(x,y,12+rand()*6,rust);
      }else{
        twig([[134,0],[89,43],[66,69],[10,91]],6,ink);
        twig([[106,34],[97,89],[112,133],[85,178],[47,213]],3.7,ink);
        for(const [x,y] of [[23,86],[98,146],[96,91],[54,210],[79,182],[97,39]]){
          brush(x,y,x-47,y-22,9,moss,.95,true);
          brush(x,y,x+19,y+26,6,moss,.72,true);
          petals(x,y,15+rand()*8,cream);
        }
        bird(73,69,-1);
      }
    }else if(style==='pine'&&second){
      for(const [x,y] of [[75,18],[22,74],[97,127],[31,177]]){
        twig([[50,0],[x+14,y*.45],[x,y]],2.22,moss);
        brush(x-45,y,x+37,y+8,15,moss,.86,true);
        brush(x-27,y-5,x+29,y,9,black,.72,true);
      }
      twig([[73,0],[64,96],[75,174]],2.13,moss);
      petals(75,174,40,[156,70,59],true);
    }else mountains(second);
  }
  const map=new T.DataTexture(pixels,width,height);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
