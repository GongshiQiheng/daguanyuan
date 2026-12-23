import {CanvasTexture,SRGBColorSpace} from 'three';
import {canvasHeight,canvasWidth,canvasY,pictureFigures} from './pictureActions';

// An original unfinished design. Leave the upper banks in faint outlines,
// with colour confined to the near terrace, a pavilion and several women.
// The figures are unnamed. Xiangling supplies the names in the dialogue.
export function unfinishedGarden(){
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(canvasWidth*1000);canvas.height=Math.round(canvasHeight*1000);
  const c=canvas.getContext('2d')!,tau=Math.PI*2,ink='#543c31',faint='#877c62';
  let seed=7836;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const silk=c.createLinearGradient(0,0,0,871);
  silk.addColorStop(0,'#d6bd8a');silk.addColorStop(.28,'#efddb4');
  silk.addColorStop(.64,'#f3e3bf');silk.addColorStop(1,'#dfc396');
  c.fillStyle=silk;c.fillRect(0,0,1424,871);
  for(let j=0;j<2400;j++){
    c.fillStyle=j%3?'#91663510':'#fff9e520';
    if(j<1424)c.fillRect(j,0,rand()+.35,871);
    else c.fillRect(0,rand()*871,1424,rand()+.42);
  }
  c.lineCap='round';c.lineJoin='round';
  function path(d:string,fill:string|CanvasGradient='',line=ink,width=2){
    const q=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(q)}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(q)}
  }
  function dot(x:number,y:number,rx:number,ry:number,color:string,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,a,0,tau);c.fill();
  }
  function bank(x:number,y:number,w:number,h:number,tone:string){
    c.save();c.translate(x,y);c.scale(w/120,h/120);
    const wash=c.createLinearGradient(-41,-73,29,10);
    wash.addColorStop(0,tone);wash.addColorStop(.63,tone+'b9');wash.addColorStop(1,'#e8cd98a0');
    path('M-64 2 Q-44 -8 -41 -23 L-36 -24 Q-35 -45 -30 -61 L-19 -54 Q-14 -85 4 -108 L17 -94 L22 -96 L23 -79 L32 -61 L39 -65 Q40 -33 50 -26 L51 -17 Q62 -4 73 1',wash,faint,1.44);
    for(let i=0;i<9;i++){
      const x=rand()*34-13,y=-83+rand()*53;
      path('M'+x+' '+y+' q-6 17 -16 31 l1 -9 l-14 29','',faint,1.12);
    }
    c.restore();
  }
  c.globalAlpha=.39;
  for(let i=0;i<12;i++)bank(8+rand()*1408,193+rand()*82,149+rand()*187,70+rand()*124,'#f1dfba');
  path('M0 337 Q152 256 319 298 Q707 364 909 282 Q1207 207 1424 326 M0 365 Q217 285 464 363 T972 298 Q1281 226 1424 355','',faint);
  path('M611 443 Q804 241 989 441 M632 446 Q799 318 971 448 M594 391 Q791 207 1001 390 M596 403 Q797 230 998 406','',faint);
  for(let i=0;i<12;i++){
    const x=603+i*35,y=390-89*Math.sin(i/11*Math.PI);
    path('M'+x+' '+y+' v33','',faint);
  }
  for(let i=0;i<60;i++){
    const x=rand()*1400,y=423+rand()*389;
    path('M'+x+' '+y+' q26 -5 45 0 t52 0','',faint,1);
  }
  c.globalAlpha=1;
  function hall(x:number,y:number,s:number,paint:boolean){
    c.save();c.translate(x,y);c.scale(s,s);
    const beam=paint?'#995f44':'#e7d4ae',wall=paint?'#ebe3c9':'#f3dfb9',tile=paint?'#577976':'#ebd8b2';
    c.globalAlpha=paint?.96:.62;
    path('M-183 0 L93 24 L186 -31 L-65 -49 Z',wall);
    path('M-156 -124 L82 -99 L82 15 L-156 -8 Z M82 -99 L166 -128 L166 -28 L82 15 Z',wall);
    for(let i=0;i<5;i++){
      const x=-152+i*58,y=-120+i*6;
      path('M'+x+' '+y+' l42 4 v63 l-42 -4 Z',paint?'#9ea993':'#e4d2ac');
      for(let j=1;j<5;j++)path('M'+(x+j*8)+' '+y+' v64','',ink,1.4);
      path('M'+(x-5)+' '+(y-3)+' l7 1 v118 l-7 -1 Z',beam);
    }
    path('M-210 -128 Q-166 -112 -110 -184 L99 -167 Q127 -125 208 -145 L108 -84 Q-56 -93 -210 -128 Z',tile);
    path('M-211 -130 Q-191 -111 106 -91 Q162 -106 208 -146 M-126 -196 Q-105 -183 111 -169','',paint?'#374e49':ink,6);
    for(let j=0;j<22;j++){
      const u=j/21;
      path('M'+(-113+u*207)+' '+(-181+u*17)+' q-17 46 -46 65','',paint?'#d0b979':ink,1.42);
    }
    path('M-183 0 L93 24 L186 -31 M-184 9 L92 34 L187 -21','',ink,3);
    c.restore();
  }
  hall(1114,337,.786,false);hall(501,473,1.08,true);
  const paving=c.createLinearGradient(0,636,0,866);
  paving.addColorStop(0,'#d7b992');paving.addColorStop(1,'#e9d3a4');
  path('M1424 728 L663 639 L497 795 L1424 871 Z',paving,faint);
  for(let i=0;i<9;i++){
    const x=714+i*80,y=649+i*9.32;
    path('M'+x+' '+y+' l-129 133','',faint+'80',1.3);
  }
  for(let i=1;i<4;i++)path('M'+(666-i*43)+' '+(641+i*39)+' l795 88','',faint+'80',1.3);
  for(let j=0;j<3;j++)path('M485 '+(734+j*16)+' L679 '+(584+j*15)+' L1424 '+(683+j*15),'',ink,2.2);
  for(let i=0;i<18;i++){
    const x=668+i*44,y=586+i*5.88;
    path('M'+x+' '+y+' l6 1 v40 l-6 -1 Z','#8a6552');
    dot(x+2,y-1,4,4,'#6e4734');
  }
  function lady(x:number,y:number,s:number,coat:string,skirt:string,mirror:number,bun:'high'|'low'|'loose'){
    c.save();c.translate(x,y);c.scale(s*mirror,s);
    dot(2,210,66,8,'#62463830');
    dot(-24,212,15,4,'#593b34');dot(18,213,13,4,'#593b34');
    const silk=c.createLinearGradient(-45,0,45,0);
    silk.addColorStop(0,skirt);silk.addColorStop(.47,skirt+'9a');silk.addColorStop(1,skirt);
    path('M-23 87 Q-31 152 -58 201 Q-16 221 54 209 Q29 145 20 88 Z',silk);
    for(let i=-2;i<=2;i++)path('M'+i*6+' 95 Q'+i*10+' 153 '+i*19+' 207','',ink,1.4);
    path('M-51 192 Q-18 209 49 199 M-46 188 Q-19 204 47 194','', '#f3dfac',3);
    if(bun==='loose')path('M19 -10 Q21 34 35 56 Q52 78 42 108 Q42 81 32 71 Q14 49 12 12 Z','#3d3132');
    path('M-8 20 Q-38 27 -37 57 L-81 77 Q-68 101 -50 111 L-22 87 L-36 126 Q-1 137 34 121 L19 77 Q34 89 53 110 Q70 75 43 46 Q32 26 8 20 Z',coat);
    path('M-6 17 L-12 29 L18 60 M7 16 L13 29 L-8 42 M-25 78 Q-5 87 22 78 M-26 83 Q-5 92 22 83','',ink,2.72);
    path('M-14 31 L15 61 M-21 80 L22 80 M-58 71 Q-56 92 -39 99','', '#f8e9c7',2.3);
    path('M-21 84 Q-41 112 -27 143 Q-34 129 -27 110 Q-26 129 -34 145','', '#af5147',3.1);
    for(let i=0;i<5;i++)dot(16+Math.sin(i*1.257)*4,101+Math.cos(i*1.257)*4,2.9,2.7,'#f7deaa');
    path('M-22 128 Q-4 138 34 122 M-44 68 Q-43 89 -55 104 M11 30 L-9 45','', '#f1d9a5',3.3);
    path('M-70 83 Q-94 69 -90 64 L-77 68 L-80 62 Q-67 66 -61 77 Z','#f7dfbc');
    path('M-14 -9 Q-19 5 -11 16 Q-6 23 4 21 Q18 15 19 -5 Q17 -21 -5 -22 Z','#fde6c7');
    path('M-15 2 Q-25 -12 -9 -28 Q13 -41 26 -17 Q30 4 16 16 L13 1 L4 -10 Q-5 0 -15 2 Z','#352d30');
    if(bun==='low'){
      dot(19,-20,15,16,'#352d30');dot(23,-12,8,13,'#433230');
    }else{
      dot(10,-30,13,14,'#352d30');
      if(bun==='high')dot(17,-43,8,6,'#433230');
    }
    path('M-14 4 l5 -1 M-4 3 l6 -1 M-14 7 l4 1 M-4 7 l5 0','',ink,1.1);
    dot(-6,15,2.7,1.8,'#bb5647');
    path('M3 -31 L23 -18 L28 -9','', '#f6c574',2.5);
    for(let i=0;i<5;i++)dot(19+Math.sin(i*1.257)*5,-20+Math.cos(i*1.257)*5,4,3.3,bun==='low'?'#fff3dd':'#ef8375');
    dot(19,-20,2.8,2.8,'#ffdf82');dot(12,12,2,4,'#e3aa4a');
    if(bun==='low'){
      path('M-83 73 l-17 -37 M25 -18 l7 23','', '#aa703f',2.5);
      dot(-101,29,18,20,'#926a4c');dot(-101,29,16,18,'#fff3d9');
      path('M-109 41 q7 -16 19 -20','', '#556750',1.9);
      dot(-97,25,4,3,'#bb6e66');dot(-104,32,3,3,'#bd7568');dot(32,4,3,4,'#e8c46c');
    }
    c.restore();
  }
  lady(685,448,.758,'#ab6d63','#7f9d88',-1,'high');
  // One texture pixel per millimetre. Both poses refer to the same
  // physical targets as Xiangling's hand in the close-up.
  const face=([x,y]:number[]):[number,number]=>[canvas.width/2+1000*x,canvas.height/2+1000*(canvasY-y)];
  lady(...face(pictureFigures[1]),.982,'#83b3ae','#a86170',-1,'loose');
  lady(...face(pictureFigures[0]),1.072,'#dfaf51','#68857a',1,'low');
  for(let i=0;i<7;i++)bank(8+rand()*430,704+rand()*157,118+rand()*141,95+rand()*141,i%2?'#96ab91':'#acc3a6');
  function spray(x:number,y:number,angle:number,length:number,depth:number){
    const u=x+length*Math.cos(angle),v=y+length*Math.sin(angle);
    path('M'+x+' '+y+' Q'+(x*.49+u*.51+length*.065)+' '+(y*.45+v*.55)+' '+u+' '+v,'',depth>2?'#56443a':'#77644b',.78+depth*depth*.81);
    if(depth){
      spray(u,v,angle+.28+rand()*.34,length*(.61+rand()*.24),depth-1);
      spray(u,v,angle-.36-rand()*.35,length*(.69+rand()*.15),depth-1);
    }else for(let i=0;i<8;i++){
      dot(u+rand()*29-14,v+rand()*18-9,5+rand()*11,1.8+rand()*4,i%3?'#46695c':'#8c975a',rand()-.5);
    }
  }
  spray(125,681,-1.389,138,5);spray(119,681,-2.17,85,4);
  spray(1398,837,-1.982,115,5);
  const tex=new CanvasTexture(canvas);
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;tex.name='unfinished-garden-silk';
  return tex;
}
