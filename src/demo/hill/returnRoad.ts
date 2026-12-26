import {line,paint,pebble,seeds,smooth,Surface,tau,vec,wash,type Paint,type V} from './surface.ts';
import {roadside} from './roadside.ts';

// The path, garden doorway and glimpsed verandas are a staging of the
// journey home. The novel does not specify a survey of this section.
const gate=.38,back=-3.94,west=-4.89;
const ash=0x475654,blue=0x314344,gold=0xc79554,lacquer=0x863826,umber=0x4e2921;
const frame=(x:number,z:number,yaw=0)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return (u:number,y:number,w:number)=>vec(x+u*c+w*s,y,z+w*c-u*s);
};
type Plane=ReturnType<typeof frame>;

function face(dst:Surface,a:V,b:V,c:V,d:V,lo:Paint,hi=lo){
  dst.quad(dst.attr(a,lo),dst.attr(b,lo),dst.attr(c,hi),dst.attr(d,hi));
}
function block(dst:Surface,at:Plane,a:number,b:number,y:number,h:number,z:number,d:number,tint:number){
  const c=paint(tint),shade=c.clone().multiplyScalar(.66);
  const ring=[[a,z],[b,z],[b,z-d],[a,z-d]];
  const bottom=ring.map(([x,w])=>at(x,y,w)),top=ring.map(([x,w])=>at(x,y+h,w));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(dst,bottom[i],bottom[j],top[j],top[i],shade,c);
  }
  face(dst,top[0],top[1],top[2],top[3],c);
  face(dst,bottom[3],bottom[2],bottom[1],bottom[0],shade);
}

/** Fan the paving in from a short garden passage into a wider turning
 * space. Only the joints recede from the actors' y=0 contact plane. */
function flags(dst:Surface,full:boolean){
  const random=seeds(2859);
  const bed=paint(0x5d5c45);
  face(dst,vec(-7,-.012,7),vec(7,-.012,7),vec(7,-.012,-10),vec(-7,-.012,-10),bed);
  function point(z:number,f:number,extra=0,y=0){
    const narrow=smooth(-1.1,-3.84,z),turn=smooth(2.2,6.7,z);
    const center=gate*narrow-1.83*turn;
    const width=1.72-1.13*narrow-.32*turn;
    return vec(center+width*f+extra,y,z);
  }
  const joint=paint(0x484f46);
  let z=-7.48;
  for(let row=0;z<6.8;row++){
    const to=z+.364+.18*random(),n=z< -2.74?2:4;
    const border=paint(0x716e60);
    face(dst,point(z,-1,-.43,-.005),point(z,1,.43,-.005),point(to,1,.43,-.005),point(to,-1,-.43,-.005),joint);
    function slab(l:number,r:number,w=0,v=0,stone=false){
      const ca=wash(0x8f9184,0xc4bdab,random());
      const tint=stone?ca.multiplyScalar(.66):ca;
      const side=tint.clone().multiplyScalar(.59);
      const corners=[point(to-.004,l,w+.004),point(to-.004,r,v-.004),point(z+.004,r,v-.004),point(z+.004,l,w+.004)];
      const center=corners[0].clone().lerp(corners[2],.5);
      const raised=corners.map(p=>p.clone().lerp(center,.024));
      face(dst,raised[0],raised[1],raised[2],raised[3],tint,tint.clone().multiplyScalar(.96));
      for(let k=0;k<4;k++){
        const j=(k+1)%4;
        face(dst,corners[k].clone().setY(-.0048),corners[j].clone().setY(-.0048),raised[j],raised[k],side,tint);
      }
    }
    let low=-1;
    for(let cell=0;cell<n+row%2;cell++){
      const hi=Math.min(1,((cell+1)*2-row%2)/n-1);
      slab(low,hi);
      low=hi;
    }
    for(const sign of [-1,1]){
      const strip=(lo:number,hi:number)=>slab(sign,sign,sign<0?-hi:lo,sign<0?-lo:hi,true);
      strip(.001,.092);
      strip(.282,.417);
      face(dst,point(z,sign,.09*sign,-.0038),point(to,sign,.09*sign,-.0038),
        point(to,sign,.28*sign,-.0038),point(z,sign,.28*sign,-.0038),border);
      // Dark and pale river pebbles laid in a running herringbone border.
      const count=full?8:5;
      for(let i=0;i<count;i++)for(const direction of [-1,1]){
        const p=point(z+(to-z)*(i+.5)/count,sign,(.187+direction*.043)*sign);
        const color=(row+i)%4===0?paint(0xb8b49c):wash(0x3e4945,0x828779,random());
        const radius=full?.022:.033;
        const hub=dst.attr(p,color);
        let prior=0;
        for(let j=0;j<=6;j++){
          const a=tau*j/6,u=.041*Math.cos(a);
          const next=dst.attr(vec(p.x+u,-.0024,p.z+u*direction*.57+radius*Math.sin(a)),color);
          if(j)dst.tri(hub,next,prior);
          prior=next;
        }
      }
    }
    z=to;
  }
}

function limewash(p:V){
  const x=p.x+p.z,y=p.y;
  const m=.5+.22*Math.sin(x*4.4+y*3)+.12*Math.sin(x*9.8-y*13);
  const light=smooth(.04,.92,y)*smooth(3.24,2.38,y);
  return wash(0x8a8772,0xe7dec8,(.27+.73*light)*(.88+.18*m));
}

function plaster(dst:Surface,at:Plane,a:number,b:number,lo:number,hi:number){
  const cols=Math.ceil((b-a)/.31),rows=Math.ceil((hi-lo)/.32);
  for(let j=0;j<=rows;j++){
    let start=0;
    const y=lo+(hi-lo)*j/rows;
    for(let i=0;i<=cols;i++){
      const p=at(a+(b-a)*i/cols,y,0);
      const idx=dst.attr(p,limewash(p));
      if(!i)start=idx;
    }
    if(j)dst.band(start,cols+1);
  }
}

function wallSpan(dst:Surface,at:Plane,a:number,b:number,openings:number[],full:boolean){
  let left=a;
  const lo=.93,hi=2.32,half=.727;
  for(const x of openings){
    // Each decorative screen is a real opening with a two-sided reveal.
    plaster(dst,at,left,x-half,.27,3);
    plaster(dst,at,x-half,x+half,.27,lo);
    plaster(dst,at,x-half,x+half,hi,3);
    left=x+half;
    const rail=(dx:number,y:number,dw:number,h:number,c:number,z=.083,d=.365)=>
      block(dst,at,x+dx-dw/2,x+dx+dw/2,y,h,z,d,c);
    for(const u of [-half,half])rail(u,lo,.085,hi-lo,ash);
    for(const y of [lo,hi])rail(0,y-.047,1.57,.094,ash);
    rail(0,lo-.104,1.68,.057,0x626963,.138,.47);
    // Linked lozenges and a smaller amber bead at every other crossing.
    for(let j=-4;j<=4;j++)for(const s of [-1,1]){
      const off=j*.281,q=Math.max(-half,-.687-off),r=Math.min(half,.687-off);
      const trace=(p:number,z=-.048)=>at(x+p,1.625+s*(p+off),z);
      line(dst,trace(q),trace(r),.024,0x69786e,4);
      if(full)line(dst,trace(q,-.025),trace(r,-.025),.008,0xb5ad89,4);
    }
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      if((i+j)%2)continue;
      const p=x+j*.281,y=1.625+i*.281;
      line(dst,at(p,y,-.09),at(p,y,.018),.052,0xa89568,full?8:5,.045,true);
    }
  }
  plaster(dst,at,left,b,.27,3);
  for(let j=0;j<3;j++){
    const step=.51,y=-.023+j*.105;
    for(let x=a-j%2*step*.5;x<b;x+=step){
      const low=Math.max(x,a),high=Math.min(x+step,b);
      if(high-low>.012)block(dst,at,low+.004,high-.004,y,.102,.061,.24,j===1?0x696953:0x666853);
    }
  }
  block(dst,at,a,b,.293,.057,.102,.41,0x6d7263);
}

function moon(dst:Surface,full:boolean){
  const at=frame(gate,back);
  const origin=1.28,gap=1.37,reach=1.72,count=full?96:64;
  const on=(a:number,r:number,z:number)=>at(r*Math.cos(a),origin+r*Math.sin(a),z);
  const edge=(a:number)=>on(a,reach/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))),0);
  const random=seeds(238);
  for(let i=0;i<count;i++){
    const a=i*tau/count,b=(i+1)*tau/count;
    const surface=(p:V)=>dst.attr(p,limewash(p));
    dst.quad(surface(on(a,gap,0)),surface(edge(a)),surface(edge(b)),surface(on(b,gap,0)));
    // Limewashed wall, recessed tunnel, broad stone voussoirs, two
    // proud mouldings with a thin light fillet between them.
    const ring=(r:number,z:number,u:number,w:number,c:Paint,g=0)=>
      face(dst,on(a+g,r,z),on(b-g,r,z),on(b-g,u,w),on(a+g,u,w),c.clone().multiplyScalar(.75),c);
    ring(gap,-.43,gap,.125,paint(0x6b7068));
    ring(gap,.09,gap+.207,.09,paint(0x303f3e));
    ring(gap,.108,gap+.158,.108,wash(0x545e58,0x878679,random()),.0016);
    ring(gap,.129,gap+.032,.133,paint(0x99a090));
    ring(gap+.032,.133,gap+.041,.105,paint(0x475551));
    ring(gap+.159,.112,gap+.174,.114,paint(0xcfbf98));
    ring(gap+.174,.122,gap+.207,.122,paint(ash));
    ring(gap+.207,.122,gap+.207,-.009,paint(blue));
    ring(gap,-.43,gap+.185,-.43,paint(ash));
  }
  wallSpan(dst,at,west-gate,-reach,[-3.04],full);
  wallSpan(dst,at,reach,5.94-gate,[3.14],full);
  eaves(dst,at,west-gate-.12,5.94-gate,3,full,false);
  const wing=frame(west,back,Math.PI/2);
  wallSpan(dst,wing,-10.84,0,[-8.81,-5.13,-1.93],full);
  eaves(dst,wing,-10.84,.21,3,full,false);
}

function eaves(dst:Surface,at:Plane,a:number,b:number,h:number,full:boolean,hall:boolean){
  const front=hall?.73:.32,depth=hall?1.84:.58;
  const n=Math.ceil((b-a)/(full?.174:.239));
  const top=(x:number,t:number)=>{
    const up=Math.pow(Math.abs((2*x-a-b)/(b-a)),4);
    return at(x,h+(hall?.083:.03)+(.33*t+.67*t*t)*(hall?1.01:.317)+up*(hall?.31:.071),front-depth*t);
  };
  block(dst,at,a,b,h-.153,.135,.132,.53,hall?umber:ash);
  block(dst,at,a,b,h-.035,.064,.191,.58,hall?lacquer:blue);
  const strips=hall?4:2;
  const random=seeds(hall?528:324);
  for(let i=0;i<n;i++){
    const x=a+(b-a)*i/n,u=x+(b-a)/n;
    const tile=wash(0x31484a,0x647375,random()*.67);
    for(let j=0;j<strips;j++){
      const l=j/strips,r=(j+1)/strips;
      face(dst,top(x,l),top(u,l),top(u,r),top(x,r),tile,tile.clone().multiplyScalar(.92));
      line(dst,top(x,l),top(x,r),.045,0x556563,full?6:4);
    }
    const p=top(x,0),q=top(u,0),below=vec(0,-.074,0);
    face(dst,p.clone().add(below),q.clone().add(below),q,p,paint(0x293639),tile);
    face(dst,at(x,h,.096),at(u,h,.096),q.clone().add(below),p.clone().add(below),paint(hall?umber:blue));
    const along=at(0,0,.061).sub(at(0,0,0));
    line(dst,p,p.clone().add(along),.061,ash,full?8:5,.057,true);
    if(full)line(dst,p.clone().add(along),p.clone().addScaledVector(along,1.31),.033,0x889685,6,.021,true);
    line(dst,top(x,1),top(u,1),.073,blue,5);
  }
}

function lantern(dst:Surface,at:Plane,x:number,full:boolean){
  const point=(y:number)=>at(x,y,.10);
  const n=full?12:8;
  line(dst,point(2.24),point(2.74),.017,umber,5);
  pebble(dst,point(2.091),.162,.209,.162,paint(0xe1633a),0,n,6);
  for(const y of [1.88,2.25]){
    line(dst,point(y),point(y+.051),.107,0x753027,n,.106,true);
    line(dst,point(y+.021),point(y+.034),.109,gold,n);
  }
  for(let i=0;i<n;i++){
    const a=tau*i/n;
    const p=(r:number,y:number)=>at(x+r*Math.cos(a),y,.10+r*Math.sin(a));
    line(dst,p(.098,2.257),p(.163,2.093),.006,gold,4);
    line(dst,p(.163,2.093),p(.098,1.928),.006,gold,4);
    line(dst,p(.007,1.879),p(.039,1.648),.008,0xbb4325,4,.005);
  }
  pebble(dst,point(1.824),.037,.043,.037,paint(gold),0,8,4);
}

function cloister(dst:Surface,at:Plane,bays:number,full:boolean){
  const w=2.97,end=w*bays;
  const bar=(a:number,b:number,y:number,h:number,c:number,z=.12,d=.25)=>block(dst,at,a,b,y,h,z,d,c);
  bar(0,end,-.04,.216,0x939180,.57,2.84);
  bar(0,end,.178,.061,0xc4b69e,.62,2.88);
  bar(0,end,.244,2.519,0x623529,-1.59,.23);
  bar(0,end,2.547,.148,0x43655e);
  bar(0,end,2.537,.022,gold,.131);
  for(let i=0;i<=bays;i++){
    const x=i*w,post=(y:number)=>at(x,y,0);
    line(dst,post(.23),post(.36),.206,ash,full?10:6,.184,true);
    line(dst,post(.357),post(.48),.174,0xa0977e,full?10:6,.135,true);
    line(dst,post(.47),post(2.74),.132,lacquer,full?12:8,.115);
    for(const y of [.46,.513,2.295,2.341])line(dst,post(y),post(y+.021),.138,gold,full?10:6);
    bar(x-.197,x+.197,2.363,.129,0x395143,.185,.371);
    bar(x-.343,x+.343,2.479,.085,0x893e2b,.176,.353);
    if(i===bays)continue;
    for(let j=0;j<4;j++){
      const a=x+.18+j*.66,b=a+.57;
      bar(a,b,.826,1.413,0xdfc797,-1.561,.046);
      bar(a,b,.41,.335,0x903927,-1.54,.05);
      for(const y of [.77,1.08,1.99,2.241])bar(a-.038,b+.038,y,.036,umber,-1.483,.09);
      for(let k=0;k<=4;k++){
        const u=a+(b-a)*k/4;
        bar(u-.013,u+.013,.786,1.478,umber,-1.5,.11);
      }
      for(const dir of [-1,1])for(const y of [.94,2.13]){
        const p=at(a+.285,y+.142*dir,-1.46);
        for(const u of [a+.141,b-.141])line(dst,at(u,y,-1.46),p,.016,lacquer,4);
      }
    }
    if(i%2===0)lantern(dst,at,x+w*.52,full);
    bar(x,x+w,.746,.067,lacquer,.061,.107);
    bar(x,x+w,.331,.039,umber,.047,.094);
    for(let j=1;j<15;j++){
      const u=x+j*w/15;
      bar(u-.023,u+.023,.36,.39,0x733227,.033,.066);
    }
  }
  eaves(dst,at,-.43,end+.43,2.78,full,true);
}

export function returnRoad(full:boolean){
  const paving=new Surface(),wall=new Surface(),gallery=new Surface();
  const garden=new Surface(),sprigs=new Surface();
  flags(paving,full);
  moon(wall,full);
  cloister(gallery,frame(-4.06,-6.84),3,full);
  cloister(gallery,frame(4.34,-3.75,-Math.PI/2),3,full);
  roadside(garden,sprigs,full);
  return {paving,wall,gallery,garden,sprigs};
}
