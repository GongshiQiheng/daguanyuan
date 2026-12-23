import * as T from 'three';
import {Inlay} from './inlay';
import {handleHeight,hook} from './studyVisitsCamera';
import type {XYZ} from './staging';

const tau=Math.PI*2;
const shades=['#6b8939','#8ca34c','#557f43','#94af55'];
function twig(b:Inlay,points:XYZ[],r:number,c:string){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),true);
  b.add(new T.TubeGeometry(curve,points.length,r,5,true),c);
}

function leaf(b:Inlay,start:XYZ,end:XYZ,w:number,shade:string){
  const a=new T.Vector3(...start),d=new T.Vector3(...end).sub(a);
  const side=d.clone().cross(new T.Vector3(.09,1,.14)).normalize();
  const normal=side.clone().cross(d).normalize();
  const vertices:T.Vector3[]=[],faces:number[]=[];
  for(let i=0;i<=5;i++){
    const q=i/5,m=Math.sin(q*Math.PI);
    const p=a.clone().addScaledVector(d,q);p.y+=.013*m;
    for(const k of [-1,0,1])vertices.push(p.clone().addScaledVector(side,w*k*m)
      .addScaledVector(normal,!k?.003*m:0));
    if(i)for(let j=0;j<2;j++){
      const v=(i-1)*3+j;
      if(i>1)faces.push(v,v+1,v+3,v,v+3,v+1);
      if(i<5)faces.push(v+1,v+4,v+3,v+1,v+3,v+4);
    }
  }
  // Keep the two sides independent so the back-facing normals do not
  // cancel their counterparts on the light-facing side.
  const g=new T.BufferGeometry().setFromPoints(faces.map(i=>vertices[i]));
  g.computeVertexNormals();
  b.add(g,shade);
}
function flower(b:Inlay,x:number,y:number,z:number,r:number,color:string,offset:number){
  b.line([[x*.61,.084,z*.56],[x,y,z]],.0025,'#699040');
  for(let i=0;i<10;i++){
    const a=offset+i*tau/5+(i>=5?.56:0),q=i<5?.56:.278;
    const petal=new T.SphereGeometry(1,7,4).scale(.38*r,.133*r,.562*r);
    b.add(petal,color,[x+r*q*Math.sin(a),y+(i<5?0:.007),z+r*q*Math.cos(a)],[-.325,a,0]);
  }
  b.bead([x,y+.011,z],[.009,.008,.009],'#e5ad38');
}

// Young, still leafy willow with a single arch over the mixed blossoms.
// The species and colours of the flowers are staging choices.
export function willowBasket(){
  const b=new Inlay();
  for(let i=0;i<16;i++){
    const a=i*tau/16,c=Math.cos(a),s=Math.sin(a);
    b.line([[.021*c,.005,.016*s],[.079*c,.01,.064*s],[.119*c,.077,.092*s],[.13*c,.114,.099*s]],
      .0034,i%2?'#b08c48':'#927841');
  }
  for(let i=0;i<11;i++){
    const u=i/10,y=.009+.103*u,r=.079+.049*Math.sqrt(u);
    const path:XYZ[]=Array.from({length:48},(_,k)=>{
      const a=k*tau/48,f=r+.003*Math.cos(8*a+i*Math.PI);
      return [f*Math.cos(a),y+.002*Math.sin(4*a+i),f*.77*Math.sin(a)];
    });
    twig(b,path,i===10?.006:.0046,['#b39b4a','#d2ad5a','#94a257'][i%3]);
  }
  b.add(new T.CylinderGeometry(.078,.072,.008,24).scale(1,1,.77),'#936831',[0,.006,0]);
  for(const s of [-1,1]){
    const path:XYZ[]=Array.from({length:25},(_,i)=>{
      const a=i*Math.PI/24,x=.124*Math.cos(a);
      return [x,handleHeight(x)+s*.002*Math.cos(a*14),s*.003*Math.sin(a*14)];
    });
    path.unshift([.124+s*.002,.105,0]);path.push([-.124+s*.002,.105,0]);
    b.line(path,.0048,s===1?'#b49d4f':'#8e984a');
    for(let i=0;i<6;i++){
      const x=s*(.122-.003*i),y=.123+.012*i,z=.009*(i%3-1);
      leaf(b,[x,y,z],[x+s*(.045+.013*Math.sin(i*8)),y-.05+.018*(i%3),z+.038*Math.cos(i*7)],.009,shades[i%4]);
    }
  }
  for(let i=0;i<23;i++){
    const a=i*tau/23,c=Math.cos(a),s=Math.sin(a);
    const edge=.135+.027*Math.sin(8*a);
    leaf(b,[.083*c,.078,.061*s],[edge*c,.13+(s<0?.021:.051)*Math.cos(a*9),edge*(s<0?.571:.79)*s],.012,shades[i%4]);
  }
  flower(b,-.066,.128,.036,.044,'#eb776e',.174);
  flower(b,.061,.164,-.023,.042,'#efb9bb',.322);
  flower(b,-.041,.157,-.036,.038,'#f9dfaa',.125);
  flower(b,.022,.137,.043,.037,'#ca4848',.201);
  flower(b,.083,.123,.037,.024,'#f8e7be',.393);
  return b.mesh('willow-basket',.73,.034);
}

export function basketStand(){
  const b=new Inlay(),wood='#72432c',gold='#ca9852';
  const [x,y,z]=hook,p=1.399;
  b.box([p,.034,z],[.343,.066,.333],wood,.021);
  b.box([p,.072,z],[.222,.023,.196],gold,.009);
  b.box([p,.871,z],[.05,1.605,.047],wood,.006);
  b.box([p-.164,1.634,z],[.439,.047,.047],wood,.008);
  b.line([[p,1.482,z],[p-.032,1.537,z],[p-.124,1.608,z]],.016,wood);
  b.line([[x,1.621,z-.018],[x,y+.041,z-.028],[x,y,z],[x,y+.021,z+.025]],.006,gold);
  b.bead([p,1.691,z],[.034,.038,.034],gold);
  return b.mesh('basket-hook');
}
