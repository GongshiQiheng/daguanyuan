import {BoxGeometry,CanvasTexture,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {laidFlat,recordDepth,recordFrame,recordWidth,type Bearer} from './appealRecord';

// Set dressing for this alternate scene. Use only the title and the
// finding requested at the search. Neither the strokes nor the seal
// purport to reproduce a real document or a quotation from the novel.
export const recordHeading=['驗箱','未見私弊'] as const;
export const finding={x:379,y:104,size:38,step:37};
function ledger(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  ctx.fillStyle='#fff0cf';ctx.fillRect(0,0,512,256);
  for(const x of [168,344]){
    const crease=ctx.createLinearGradient(x-12,0,x+8,0);
    crease.addColorStop(0,'#793f2300');crease.addColorStop(.54,'#8755324d');
    crease.addColorStop(.61,'#fffefa91');crease.addColorStop(1,'#fffefa00');
    ctx.fillStyle=crease;ctx.fillRect(x-12,0,20,256);
  }
  ctx.strokeStyle='#aa5935';ctx.lineWidth=2;
  ctx.strokeRect(17,20,478,216);
  ctx.lineWidth=1.4;
  for(const x of [66,114,168,212,256,300,344,414]){
    ctx.beginPath();ctx.moveTo(x,20);ctx.lineTo(x,236);ctx.stroke();
  }
  ctx.fillStyle='#302020';ctx.textAlign='center';ctx.textBaseline='middle';
  function vertical(line:string,x:number,y:number,size:number,step:number){
    if(!ctx)return;
    ctx.font=size+'px "Kaiti SC",STKaiti,KaiTi,"Songti SC","Noto Serif CJK TC",serif';
    [...line].forEach((char,i)=>ctx.fillText(char,x,y+i*step));
  }
  vertical(recordHeading[0],454,95,67,80);
  vertical(recordHeading[1],finding.x,finding.y,finding.size,finding.step);
  // Spare, tapered notations on the folded leaves, leaving room for a
  // thumb and the seal. Short and long marks share the same brush angle.
  ctx.lineCap='round';
  for(const [j,x] of [41,90,139,192,232,280,320].entries()){
    const count=[3,2,4,5,3,4,2][j];
    for(let i=0;i<count;i++){
      const k=i*7+j*31,y=42+i*33+Math.sin(k)*6;
      const nib=x+Math.sin(k*3)*5,length=8+14*Math.abs(Math.cos(k));
      ctx.strokeStyle=i%3?'#493027db':'#201610bf';
      ctx.lineWidth=2.4+1.2*Math.cos(k);
      ctx.beginPath();
      switch((i*i+j*3+2*i*j)%5){
        case 0:
          ctx.moveTo(nib+2,y-6);ctx.quadraticCurveTo(nib+7,y+length,nib-8,y+length+2);
          ctx.moveTo(nib-9,y+7);ctx.lineTo(nib+9,y+3);break;
        case 1:
          ctx.moveTo(nib-8,y);ctx.quadraticCurveTo(nib+17,y-6,nib-5,y+length);
          ctx.lineTo(nib+6,y+length-5);break;
        case 2:
          ctx.moveTo(nib-10,y+6);ctx.lineTo(nib+9,y+1);
          ctx.moveTo(nib+4,y+9);ctx.lineTo(nib-2,y+length+5);break;
        case 3:
          ctx.moveTo(nib-7,y-5);ctx.quadraticCurveTo(nib-8,y+length+9,nib+9,y+length-3);
          ctx.lineTo(nib+5,y+1);break;
        default:
          ctx.moveTo(nib+5,y-2);ctx.quadraticCurveTo(nib-12,y+length,nib+3,y+length-4);
          ctx.quadraticCurveTo(nib+9,y+length-8,nib-5,y+length+6);
      }
      ctx.stroke();
      if(k%3){
        ctx.beginPath();ctx.ellipse(nib-7,y-3,1.8,3.9,-.6,0,Math.PI*2);ctx.fill();
      }
    }
  }
  ctx.translate(78,181);ctx.rotate(-.045);
  ctx.strokeStyle='#aa271b';ctx.lineWidth=5;
  ctx.strokeRect(-35,-35,70,70);
  ctx.lineWidth=2;ctx.strokeRect(-29,-29,58,58);
  ctx.lineWidth=6;
  for(let i=0;i<4;i++){
    const x=-20+i*13;
    ctx.beginPath();ctx.moveTo(x,22);ctx.lineTo(x,-21);
    ctx.lineTo(x+7,-21);ctx.lineTo(x+7,i%2?19:4);ctx.stroke();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function makeRecord(){
  const geometry=new BoxGeometry(recordWidth,.004,recordDepth);
  const {uv,normal}=geometry.attributes;
  // One material, with all four paper edges and the back sampling the
  // unprinted margin. Only the upper face carries type.
  for(let i=0;i<uv.count;i++)if(normal.getY(i)<.99)uv.setXY(i,.014,.016);
  geometry.clearGroups();
  const material=new MeshStandardMaterial({map:ledger(),roughness:.86});
  const paper=new Mesh(geometry,material);
  paper.name='appeal-record';
  paper.receiveShadow=true;
  let previous=-1,who:Bearer|'filed'|undefined;
  function update(id:Bearer|'filed',phase:number){
    const t=id==='filed'?1:Math.min(laidFlat,phase);
    if(t===previous&&who===id)return;
    previous=t;who=id;
    const frame=recordFrame(id==='filed'?'wangxifeng':id,t);
    paper.position.fromArray(frame.position);
    paper.rotation.set(frame.tilt,frame.yaw,frame.roll,'YXZ');
  }
  return {paper,update,dispose(){geometry.dispose();material.map?.dispose();material.dispose()}};
}
