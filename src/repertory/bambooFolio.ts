import {CanvasTexture,SRGBColorSpace} from 'three';

// A wordless, reversible leaf. The little white-eye seen in the gate
// reappears on paper, then crosses from one spray of bamboo to the next.
// No imitation quotation, image request, or outside font is used.
export function bambooFolio(){
  const tile=256,h=344;
  const paper=document.createElement('canvas');
  paper.width=tile*3;paper.height=h;
  const ctx=paper.getContext('2d')!;
  let seed=6203;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function wash(ink:string,x:number,y:number,a:number,b:number,angle=0){
    ctx.fillStyle=ink;ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,2*Math.PI);ctx.fill();
  }
  function brush(c:string,w:number,x:number,y:number,u:number,v:number,p:number,q:number){
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();
    ctx.moveTo(x,y);ctx.quadraticCurveTo(u,v,p,q);ctx.stroke();
  }
  function leaf(ink:string,x:number,y:number,r:number,l:number,w:number){
    ctx.save();ctx.translate(x,y);ctx.rotate(r);ctx.fillStyle=ink;ctx.beginPath();
    ctx.moveTo(0,0);ctx.bezierCurveTo(l*.26,w*.21,l*.33,w*.75,l,-.68*w);
    ctx.bezierCurveTo(l*.44,-.13*w,l*.29,-w*1.12,0,0);ctx.fill();ctx.restore();
  }
  function spray(x:number,y:number,side:number,color:string,size:number){
    const u=x+65*side*size,v=y-32*size;
    brush(color,1.9*size,x,y,u-side*15,y-7,u,v);
    for(let k=0;k<6;k++){
      const a=.26+k*.144,off=x+(u-x)*a,up=y+(v-y)*a*a;
      for(const dir of [-1,1]){
        const angle=(dir*.46+.753*(random()-.5))+(dir>0?.18:-.25);
        leaf(color,off,up,side>0?angle:Math.PI-angle,(29+random()*36)*size,(6+random()*6)*size);
      }
    }
  }
  function cane(x:number,y:number,dx:number,w:number,color:string){
    for(const len of [81,77,62,52,47,46]){
      brush(color,w,x,y,x+dx*.3,y-len/2,x+dx,y-len+2);
      brush('#263d35a6',1.6,x+dx-w*.67,y-len,x+dx,y-len-2,x+dx+w*.67,y-len);
      x+=dx;y-=len;w*=.88;
    }
  }
  function eye(){
    brush('#473729',3,83,167,91,179,93,192);
    brush('#473729',2.4,91,166,95,178,100,192);
    leaf('#384a3e',127,170,.274,81,11);leaf('#223633',131,172,.18,72,8);
    wash('#a89964',97,153,53,26,.392);
    wash('#5b673c',109,146,51,23,.437);
    wash('#be8b3a',70,141,27,29);
    wash('#89903f',68,125,28,23,-.46);
    wash('#394b39',111,147,44,19,.44);
    for(let j=0;j<6;j++)leaf(j%2?'#b5a966bd':'#242c29',92,136+3*j,.51-.043*j,71-j*4,7);
    leaf('#231b14',51,125,Math.PI+.013,33,10);
    wash('#ffe9b7',55,119,8,8);wash('#191d1c',55,119,6,6);
    wash('#fff5db',53,117,1.7,1.7);
  }
  ctx.lineCap='round';
  for(let j=0;j<3;j++){
    // Face the reader across the spine, including in the overhead shot.
    ctx.save();ctx.translate((j+1)*tile,h);ctx.rotate(Math.PI);
    ctx.fillStyle='#ffefce';ctx.fillRect(0,0,tile,h);
    for(let i=0;i<490;i++)wash('#986b3010',tile*random(),h*random(),.5+random(),.35,random());
    ctx.strokeStyle='#8b6b47';ctx.lineWidth=.94;ctx.strokeRect(12,12,232,320);
    ctx.strokeStyle='#b99965';ctx.lineWidth=.72;ctx.strokeRect(15,15,226,314);
    ctx.beginPath();ctx.rect(16,16,224,312);ctx.clip();
    cane(76+j*59,363,-8,6,'#48635448');
    spray(61+j*53,184,j===2?-1:1,'#627e6942',1.32);
    if(j===0){
      cane(50,354,9,9,'#2c483aba');cane(172,358,-27,6,'#365040bd');
      spray(74,207,1,'#385641bf',1.13);spray(85,81,1,'#304b40bd',1.37);spray(124,195,-1,'#1e332cd6',.8);
      spray(135,277,1,'#2e4034df',.916);
    }else if(j===1){
      cane(191,362,-4.8,8,'#304636bb');
      brush('#4d5236',4.1,178,213,93,177,16,199);
      spray(176,226,-1,'#526136ac',.92);spray(171,94,-1,'#283c2dbc',1.01);
      eye();
    }else{
      cane(160,369,16,7,'#253f32b4');cane(186,376,-29,5,'#44634ab5');
      spray(210,123,-1,'#375942d8',1.33);spray(140,208,-1,'#2a4436c1',1.07);
      spray(162,281,-1,'#49583ed5',.937);spray(90,87,1,'#3b513dcc',.738);
      for(let i=0;i<3;i++)leaf('#5c6b37aa',58+47*i,239+18*i,.92,38,7.2);
    }
    // A small plum blossom seal without a signature.
    if(j===1){
      ctx.translate(33,303);ctx.rotate(-.045);
      ctx.fillStyle='#a63c27dc';ctx.fillRect(-9,-10,18,20);
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5;wash('#ffe8bf',Math.sin(a)*4,Math.cos(a)*4,2,2.4,a);
      }
    }
    ctx.restore();
  }
  const atlas=new CanvasTexture(paper);
  atlas.colorSpace=SRGBColorSpace;atlas.anisotropy=4;
  const pages=[atlas,atlas.clone(),atlas.clone()];
  pages.forEach((t,i)=>{t.repeat.set(1/3,1);t.offset.x=i/3});
  return pages;
}
