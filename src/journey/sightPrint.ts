import type {LiteraryView} from './sights';

// The mobile plate has room for two lines. Wrap around a natural pause
// when possible and retain every original codepoint, including punctuation.
export function quoteLines(quote:string){
  const chars=Array.from('「'+quote+'」');
  if(chars.length<=19)return [chars.join('')];
  const choices=chars.map((_,i)=>i).filter(i=>i>=chars.length-19&&i<=19&&!/[，。、；：？！…」”]/u.test(chars[i])&&!/[「“]/u.test(chars[i-1]));
  const cost=(i:number)=>Math.abs(i-chars.length/2)+(/[，。；？！]/u.test(chars[i-1])?0:5);
  const at=choices.sort((a,b)=>cost(a)-cost(b))[0]??Math.floor(chars.length/2);
  return [chars.slice(0,at).join(''),chars.slice(at).join('')];
}

export async function printView(url:string,view:LiteraryView,place:string){
  const image=new Image();
  image.src=url;
  await image.decode();
  const page=document.createElement('canvas');
  const width=Math.round(Math.min(2560,Math.max(900,image.width))),height=Math.round(width*image.height/image.width);
  const unit=width/1000;
  const portrait=height>width;
  const lines=portrait?quoteLines(view.quote):['「'+view.quote+'」'];
  const depth=portrait?lines.length===2?320:246:210;
  page.width=width;
  page.height=height+Math.round(depth*unit);
  const ctx=page.getContext('2d');
  if(!ctx)throw Error('printing unavailable');
  ctx.fillStyle='#f7ecd3';ctx.fillRect(0,0,page.width,page.height);
  ctx.drawImage(image,0,0,width,height);
  ctx.translate(0,height);ctx.scale(unit,unit);
  ctx.fillStyle='#183835';ctx.fillRect(0,0,1000,6);
  const font='"Songti SC","Noto Serif CJK SC","SimSun",serif';
  ctx.font=(portrait?'bold 58px ':'bold 47px ')+font;ctx.fillText(view.title,43,portrait?94:80);
  ctx.font=(portrait?'34px ':'25px ')+font;ctx.fillStyle='#745531';
  ctx.fillText('大观园 · '+place+'    第'+view.shot.chapter+'回',portrait?315:265,portrait?90:78,530);
  const point=portrait?43:30;
  ctx.fillStyle='#243e37';ctx.font=point+'px '+font;
  const lineWidth=Math.max(...lines.map(line=>ctx.measureText(line).width));
  if(lineWidth>830)ctx.font=(point*830/lineWidth)+'px '+font;
  lines.forEach((line,i)=>ctx.fillText(line,portrait?i?45:24:32,portrait?185+65*i:153,835));
  if(portrait)ctx.translate(0,(depth-210)/2);
  ctx.fillStyle='#973d2d';ctx.fillRect(890,49,66,112);
  ctx.strokeStyle='#f7ecd3';ctx.lineWidth=2;ctx.strokeRect(895,54,56,102);
  ctx.font='bold 38px '+font;ctx.fillStyle='#f7ecd3';ctx.fillText('留',904,97);ctx.fillText('景',904,140);
  return new Promise<Blob>((resolve,reject)=>page.toBlob(file=>file?resolve(file):reject(Error('print failed')),'image/png'));
}
