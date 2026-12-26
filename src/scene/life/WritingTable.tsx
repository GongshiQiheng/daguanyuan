import {useLayoutEffect,useMemo} from 'react';
import {BufferAttribute,CanvasTexture,Color,CylinderGeometry,PlaneGeometry,SRGBColorSpace} from 'three';
import life from '../../../data/canon/garden-life.json';
import type {Encounter} from '../../journey/life/encounters';
import {Inlay} from '../../repertory/inlay';
import {Glow} from '../Lamplight';
import {LifeObject} from './LifeObject';

type Table=Encounter['table'];
type Gift=Encounter['gift'];
const top=.823,redwood='#573226',gold='#c9924d',wax='#bc4c30';
const candleGlow=[[-.502,top+.342,-.147,.108]];
const oldSilk=(table:Table)=>table==='silent'||table==='message'||table==='askDelivery'||table==='written';
function desk(table:Table,gift:Gift){
  const g=new Inlay();
  const rim='#895137',inlay='#cdac72',shadow='#392720';
  g.box([0,top-.046,0],[1.32,.083,.776],redwood,.008);
  g.box([0,top-.008,0],[1.276,.014,.73],rim);
  g.box([0,top-.004,0],[1.236,.009,.69],'#794833');
  for(const s of [-1,1]){
    const z=.343*s;
    g.box([0,top-.008,z],[1.241,.018,.004],inlay);
    g.box([.618*s,top-.008,0],[.004,.018,.681],inlay);
    g.box([0,top-.045,s*.388],[1.308,.005,.004],gold);
    g.box([0,top-.132,s*.328],[1.11,.124,.047],rim);
    g.box([0,top-.179,s*.335],[1.147,.01,.041],redwood);
    g.box([s*.561,.223,0],[.053,.048,.62],rim);
    for(const t of [-1,1]){
      const x=s*.561,z=t*.306;
      g.box([x,.37,z],[.076,.74,.084],redwood);
      g.box([x,.061,z],[.084,.014,.089],gold);
    }
  }
  // Candle drip pan, upright and wick. The flame is kept separate.
  for(const [y,r,h,col] of [[.015,.091,.03,shadow],[.035,.067,.013,gold],[.093,.018,.119,gold],
    [.151,.078,.012,redwood],[.162,.086,.009,gold],[.231,.036,.142,wax],[.306,.004,.021,shadow]] as const)
    g.add(new CylinderGeometry(r,r,h,20),col,[-.502,top+y,-.147]);
  for(let i=0;i<4;i++)g.bead([-.518+.009*i,top+.269+.007*i,-.115],[.006,.026-.003*i,.006],'#d77a54');
  g.box([.48,top+.016,-.12],[.197,.032,.205],'#2c302f',.014);
  g.box([.48,top+.035,-.12],[.17,.01,.185],'#434440',.005);
  g.bead([.48,top+.04,-.151],[.071,.005,.047],table==='written'?'#14191d':'#393d3e');
  if(gift==='message')g.box([.096,top+.014,.278],[.044,.024,.105],gold,.005);
  else g.box([.49,top+.014,.168],[.116,.024,.043],gold,.005);
  // Books disappear as soon as the two pieces of old silk arrive.
  if(!oldSilk(table)){
    const shut=table==='shut';
    const x=shut?0:.118;
    for(const s of shut?[1]:[-1,1]){
      g.box([s*x,top+.005,0],[.241,.006,.347],'#324a56');
      g.box([s*x,top+.024,0],[.232,.035,.333],'#d9bb8e');
      for(let i=0;i<4;i++)g.box([s*x,top+.011+i*.009,.166],[.231,.002,.003],'#af8863');
      if(shut){
        g.box([0,top+.046,0],[.243,.011,.346],'#315261');
        g.box([.06,top+.052,-.07],[.047,.003,.146],'#e4cca3');
      }else{
        g.box([s*x,top+.044,0],[.23,.005,.333],'#f0dec0');
        for(let i=0;i<7;i++)for(let j=0;j<12;j++){
          if((i*9+j*7)%21===4)continue;
          const v=Math.sin(i*17+j*29);
          g.box([s*x-.076+.025*i,top+.047,-.126+.021*j],[.008+.003*v,.001,.011+.003*v],'#785e45');
        }
      }
    }
  }
  const stem=table==='shut'?.053:table==='ask'?.047:.022;
  const x=table==='shut'||table==='ask'?0:.445;
  const from=(z:number):[number,number,number]=>gift==='message'?[z-.072,top+.033,.278]:
    [x+(x?.063:0)*z,top+stem+.01+(x?.061*(.168-z):0),z];
  g.line([from(-.023),from(.294)],.008,'#b37d3d');
  g.line([from(.245),from(.258)],.009,shadow);
  g.line([from(-.05),from(-.018)],.01,shadow);
  g.bead(from(-.065),gift==='message'?[.022,.01,.01]:[.01,.01,.022],table==='written'?'#272b2d':'#d1b18c');
  return g.mesh('life-study',.63,.069);
}

// An actual folded surface with dark valleys and light ridges. Texture
// coordinates follow the stitches as the silk bends under the writing.
export function silkSurface(){
  const geometry=new PlaneGeometry(.324,.356,36,32).rotateX(-Math.PI/2);
  const p=geometry.attributes.position,tint=new BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const valley=Math.exp(-Math.abs(x+.004*Math.sin(17*z))*126)+.8*Math.exp(-Math.abs(z+.013)*132);
    const lift=Math.max(0,x-z-.195)**2*.85;
    p.setY(i,.009+.002*Math.cos(x*53+z*15)+.0012*Math.sin(z*98)-.0021*valley+lift);
    const shade=.94-.103*valley+.035*Math.cos(x*41-z*14);
    tint.setXYZ(i,shade,shade,shade);
  }
  geometry.setAttribute('color',tint);geometry.computeVertexNormals();
  return geometry;
}
function embroidered(side:number,written:boolean){
  const c=document.createElement('canvas');
  c.width=c.height=384;
  const ctx=c.getContext('2d')!;
  ctx.fillStyle=side===1?'#f8ebd6':'#f5e6ce';ctx.fillRect(0,0,384,384);
  ctx.fillStyle='#744c2110';
  for(let n=0;n<384;n+=3){
    ctx.fillRect(n,0,1,384);ctx.fillRect(0,n,384,1);
  }
  ctx.strokeStyle=side===1?'#97735c':'#637f77';
  ctx.lineWidth=2.2;ctx.strokeRect(9,9,366,366);
  ctx.lineWidth=1.4;ctx.setLineDash([4,3]);ctx.strokeRect(16,16,352,352);
  ctx.setLineDash([]);
  // A tiny plum sprig sits outside the poem columns.
  ctx.beginPath();ctx.moveTo(24,364);ctx.quadraticCurveTo(71,322,44,273);ctx.stroke();
  for(const [x,y] of [[47,287],[47,325],[63,305]]){
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5;
      ctx.fillStyle=i%2?'#c98278':'#b66e5b';
      ctx.beginPath();ctx.arc(x+Math.cos(a)*6.7,y+Math.sin(a)*6.7,4.8,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#c99949';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
  }
  if(written){
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='36px "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';
    const lines=life.inscription.slice(side===1?0:3,side===1?3:6);
    lines.forEach((line,i)=>Array.from(line).forEach((char,j)=>{
      ctx.fillStyle=(i*3+j)%5?'#262320':'#493931';
      ctx.fillText(char,288-87*i+Math.cos(3*j+i)*1.4,60+43*j+3*i);
    }));
  }
  const texture=new CanvasTexture(c);texture.colorSpace=SRGBColorSpace;
  return texture;
}
function Silk({side,table,gift}:{side:number;table:Table;gift:Gift}){
  const geometry=useMemo(silkSurface,[]),written=table==='written';
  const texture=useMemo(()=>embroidered(side,written),[side,written]);
  useLayoutEffect(()=>()=>geometry.dispose(),[geometry]);
  useLayoutEffect(()=>()=>texture.dispose(),[texture]);
  const pair=table==='message'||written;
  const x=gift==='silent'?.166:gift==='ask'?.189:pair?.179:table==='silent'?.034:.073;
  const angle=gift==='silent'?.009:gift==='ask'?.133:pair?.054:table==='silent'?.086:.349;
  const z=gift==='ask'?.026+side*.044:.025;
  return <mesh name={written?'silk-poem':'silk-blank'} geometry={geometry}
    rotation-y={side*angle} position={[side*x,top+(!pair&&side>0?.023:.003),z]} receiveShadow>
    <meshStandardMaterial map={texture} roughness={.82} vertexColors/>
  </mesh>;
}

function shadow(){
  const g=new PlaneGeometry(1.22,.666,24,16).rotateX(-Math.PI/2),p=g.attributes.position;
  const shade=new BufferAttribute(new Float32Array(4*p.count),4),tone=new Color('#160f08');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const a=Math.min(1,Math.exp(-7*(x*x+z*z*4))+Math.exp(-132*((x+.49)**2+(z+.142)**2)));
    shade.setXYZW(i,tone.r,tone.g,tone.b,a*.47);
  }
  g.setAttribute('color',shade);
  return g;
}
export default function WritingTable({here}:{here:Encounter}){
  const {table,gift}=here;
  const model=useMemo(()=>desk(table,gift),[table,gift]),contact=useMemo(shadow,[]);
  useLayoutEffect(()=>()=>contact.dispose(),[contact]);
  return <>
    <LifeObject model={model}/>
    <mesh geometry={contact} position-y={top+.002}><meshBasicMaterial vertexColors transparent depthWrite={false}/></mesh>
    {oldSilk(table)&&[-1,1].map(side=><Silk key={side} side={side} table={table} gift={gift}/>)}
    {here.time==='night'&&(!oldSilk(table)||table==='written')&&<>
      <Glow places={candleGlow} ground={0} local/>
      <mesh position={[-.502,top+.342,-.147]} scale={[1,2.45,1]}>
        <sphereGeometry args={[.014,10,7]}/><meshBasicMaterial color="#fff6b9" toneMapped={false}/>
      </mesh>
    </>}
  </>;
}
