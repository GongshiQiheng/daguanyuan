import {line,paint,pebble,seeds,stem,tau,vec,wash,type Paint,type Surface,type V} from '../hill/surface.ts';

const red=0x9e442e,dark=0x522c24,umber=0x50382a,rubbed=0xe1b573;
const jade=0x31564e,slate=0x263f43;
const up=vec(0,1,0);

function face(dst:Surface,a:V,b:V,c:V,d:V,base:Paint,lit=base){
  dst.quad(dst.attr(a,base),dst.attr(b,base),dst.attr(c,lit),dst.attr(d,lit));
}

function beam(dst:Surface,a:V,b:V,height:number,width:number,tint:number){
  const across=vec(b.z-a.z,0,a.x-b.x).setLength(width*.5);
  const half=height*.5;
  const x=a.clone().add(across),y=a.clone().sub(across),z=b.clone().sub(across),w=b.clone().add(across);
  const list=[x,y,z,w,x];
  const hi=list.map(v=>v.clone().addScaledVector(up,half));
  const lo=list.map(v=>v.clone().addScaledVector(up,-half));
  const c=paint(tint),base=c.clone().multiplyScalar(.54);
  for(let i=0;i<4;i++)face(dst,lo[i],lo[i+1],hi[i+1],hi[i],base,c);
  face(dst,hi[0],hi[1],hi[2],hi[3],c);
  face(dst,lo[0],lo[3],lo[2],lo[1],base);
}

/** Broad river-weathered boards, bevelled arrises and iron dowels. The
 * contact plane is y=0 just as on the stage used for the actor tracks. */
export function platform(boards:Surface,framing:Surface,full:boolean){
  const random=seeds(41288);
  const n=24,depth=5.6/n;
  for(let i=0;i<n;i++){
    const z=(i+.5)*depth-2.8;
    const joints=i%3===0?[-3.05,-1.6,.91,3.05]:i%3===1?[-3.05,-.7,1.83,3.05]:[-3.05,-2.32,.16,3.05];
    for(let j=1;j<joints.length;j++){
      const start=joints[j-1]+.0024,end=joints[j]-.0024;
      const plank=wash(0x875438,0xb38257,.1+.88*random());
      const offset=random()*3;
      const h=depth/2-.0016;
      const profile=[[-h,-.044,.44],[-h,-.005,.73],[.005-h,0,1.09],[h-.005,0,.93],[h,-.005,.68],[h,-.044,.47]];
      for(const x of [start,end]){
        let row=0;
        for(const [dz,y,l] of profile){
          const edge=.085*Math.sign(y);
          const u=(x-start+offset)*.46,v=(z+offset+dz+edge)*1.12;
          const k=boards.attr(vec(x,y,z+dz),plank.clone().multiplyScalar(l),u,v);
          if(dz===-h&&y===-.044)row=k;
        }
        if(x===end)boards.band(row,profile.length);
        for(let k=1;k<=4;k++)boards.tri(row,row+k,row+k+1);
        for(const dx of full?[-.061,.061]:[0]){
          const p=vec(x+(x===start?.048:-.048),.0011,z+dx);
          const inset=paint(0x492c1e),head=paint(0x755548);
          const center=framing.attr(p,head);
          for(let k=0;k<=7;k++){
            const a=k*tau/7;
            const next=framing.attr(vec(p.x+.0074*Math.sin(a),.0004,p.z+.0074*Math.cos(a)),inset);
            if(k)framing.tri(center,next-1,next);
          }
        }
      }
    }
  }
  beam(framing,vec(-3.05,-.159,0),vec(3.05,-.159,0),.276,5.6,umber);
  for(const sign of [-1,1]){
    for(const s of [-1,1]){
      const foot=(y:number)=>vec(2.46*sign,y,2.33*s);
      // Close bands of stone around the turned column shoes. Rubbed
      // edges break the silhouette without replacing any original post.
      line(framing,foot(.002),foot(.022),.163,0x615f51,20,.161);
      line(framing,foot(.022),foot(.042),.161,0xaca993,20,.16);
      line(framing,foot(.042),foot(.064),.16,0xbeb79a,20,.139);
      line(framing,foot(.104),foot(.117),.145,0x706b5c,20,.149);
      line(framing,foot(.117),foot(.126),.149,0xb5ae98,20,.145);
      line(framing,foot(.166),foot(.186),.149,0xb7af94,20,.128);
      line(framing,foot(.204),foot(.213),.125,0x6a6455,20,.123);
      if(full)for(let j=0;j<4;j++){
        const x=(2.33+random()*.47)*sign,z=(1.615+random()*.602)*s;
        const a=random()*tau,l=.031+.027*random();
        const c=wash(0xb28c39,0x958d41,random());
        const tip=(dx:number,h:number,dz=0)=>vec(x+Math.cos(a)*dx-Math.sin(a)*dz,h,z+Math.sin(a)*dx+Math.cos(a)*dz);
        const start=framing.attr(tip(-l,.0017),c),end=framing.attr(tip(l,.0032),c);
        const mid=framing.attr(tip(0,.006,.003),c.clone().multiplyScalar(1.33));
        for(const side of [-1,1]){
          const edge=framing.attr(tip(0,.0011,side*.009+.002),c);
          framing.tri(start,edge,mid);framing.tri(mid,edge,end);
        }
      }
    }
    for(const y of [-.051,-.203]){
      beam(framing,vec(sign*3.036,y,-2.8),vec(sign*3.036,y,2.8),.044,.052,0x774730);
      beam(framing,vec(-3.05,y,sign*2.79),vec(3.05,y,sign*2.79),.044,.048,0x6e4230);
    }
    // Thin ebonised sill and rubbed brass inlays, clear of the lifting frame.
    for(const [y,z,r,c] of [[.818,.092,.008,dark],[.847,.133,.005,0x744928],[.868,.133,.0029,0xdfb774]]){
      line(framing,vec(-1.387,y,z*sign),vec(1.387,y,z*sign),r,c,6);
    }
  }
}

/** Rebated stops sit behind the swinging shutter. They close the old
 * hairline view through the jambs while keeping the hinge arc unchanged. */
export function casement(dst:Surface,full:boolean){
  const solid=0x17393d,inlay=0xc49755;
  for(const s of [-1,1]){
    const edge=(y:number)=>vec(s*1.309,y,-.087);
    line(dst,edge(.886),edge(2.301),.049,solid,8);
    line(dst,vec(s*1.299,.903,-.136),vec(s*1.299,2.282,-.136),.0047,inlay,6);
    for(const [y,z] of [[.736,.085],[.069,.085]]){
      line(dst,vec(-1.342,y,s*z),vec(1.342,y,s*z),.009,0x40676a,5);
    }
    for(let k=-2;k<=2;k++){
      const p=(x:number,y:number,z=.103)=>vec(k*.52+x,.406+y,z*s);
      const corners=[p(-.201,-.269),p(.201,-.269),p(.201,.269),p(-.201,.269)];
      for(let j=0;j<4;j++)line(dst,corners[j],corners[(j+1)%4],.0077,0x25484a,5);
      const outer=[p(0,-.166,.119),p(.166,0,.119),p(0,.166,.119),p(-.166,0,.119)];
      for(let j=0;j<4;j++)line(dst,outer[j],outer[(j+1)%4],.0029,0x966a3e,4);
      if(full)for(const dx of [-1,1])for(const dy of [-1,1]){
        const v=(x:number,y:number)=>p(dx*x,dy*y,.111);
        line(dst,v(.2,.208),v(.145,.208),.0035,inlay,4);
        line(dst,v(.145,.208),v(.145,.269),.0035,inlay,4);
        line(dst,v(.16,.227),v(.19,.257),.0042,0x3c6864,4);
      }
    }
  }
  beam(dst,vec(-1.341,2.271,-.067),vec(1.341,2.271,-.067),.066,.047,solid);
  beam(dst,vec(-1.327,.903,-.062),vec(1.327,.903,-.062),.047,.042,solid);
}

// A narrow dog-leg walk approaches either end of the pavilion. Mitred
// sections have continuous edges on both sides, including the inner turn.
export const walks=[
  [[1.82,2.8],[1.82,3.87],[3.29,5.34],[3.29,6.38],[2.04,7.63],[-.44,7.63],[-.44,8.52]],
  [[-.97,-2.8],[-.97,-3.7],[-2.66,-5.39],[-2.66,-6.59],[-1.15,-8.1]],
];
function finial(dst:Surface,p:V,full:boolean){
  const at=(dy:number)=>p.clone().addScaledVector(up,dy);
  line(dst,at(-.064),at(.777),.064,red,8,.054);
  line(dst,at(.075),at(.142),.082,dark,8,.071);
  stem(dst,[[at(.761),.077],[at(.786),.076],[at(.814),.046],[at(.829),.031],
    [at(.844),.058],[at(.881),.036],[at(.902),.013]],paint(0xf1c77b),full?10:7,0,true);
}
function rail(dst:Surface,start:V,end:V,full:boolean){
  const n=Math.max(1,Math.round(start.distanceTo(end)/1.14));
  for(let i=0;i<n;i++){
    const base=(u:number,h:number)=>start.clone().lerp(end,(i+u)/n).addScaledVector(up,h);
    finial(dst,base(0,0),full);
    beam(dst,base(0,.097),base(1,.097),.082,.081,red);
    beam(dst,base(0,.635),base(1,.635),.077,.075,red);
    line(dst,base(0,.693),base(1,.693),.033,rubbed,7);
    const spans=base(0,0).distanceTo(base(1,0))>.86?2:1;
    for(let k=0;k<spans;k++){
      const a=base(k/spans,.363),b=base((k+1)/spans,.363);
      const top=base((k+.5)/spans,.592),foot=base((k+.5)/spans,.14);
      for(const mid of [top,foot]){
        line(dst,a,mid,.0195,red,4);
        line(dst,b,mid,.0195,red,4);
      }
      if(full){
        const c=base((k+.5)/spans,.363);
        for(const middle of [top,foot])for(const end of [a,b]){
          line(dst,middle.clone().lerp(c,.56),end.clone().lerp(c,.56),.01,rubbed,4);
        }
        line(dst,top,foot,.012,red,4);
      }
    }
  }
}

export function bridges(boards:Surface,framing:Surface,full:boolean){
  const random=seeds(3735);
  for(const plan of walks){
    const path=plan.map(([x,z])=>vec(x,0,z));
    const normals=path.slice(1).map((end,i)=>vec(end.z-path[i].z,0,path[i].x-end.x).normalize());
    const sections=path.map((p,i)=>{
      const prev=normals[Math.max(0,i-1)],next=normals[Math.min(normals.length-1,i)];
      const n=prev.clone().add(next);
      return n.multiplyScalar(1/next.dot(n));
    });
    for(let i=0;i<path.length-1;i++){
      const size=path[i].distanceTo(path[i+1]);
      const boardCount=Math.ceil(size/.214);
      const frame=(t:number,v:number,h=0)=>path[i].clone().lerp(path[i+1],t)
        .addScaledVector(sections[i],v*(1-t)).addScaledVector(sections[i+1],v*t).addScaledVector(up,h);
      for(let j=0;j<boardCount;j++){
        const c=wash(0x87563e,0xba8056,random());
        const a=(j+.012)/boardCount,b=(j+.988)/boardCount;
        let row=0;
        for(const side of [-1,1]){
          const p=.664*side;
          for(const t of [a,b]){
            const k=boards.attr(frame(t,p),c,.42*p+3.4*i,1.19*size*t+i);
            if(t===a)row=k;
          }
          if(side>0)boards.band(row,2);
          face(framing,frame(a,p,-.068),frame(b,p,-.068),frame(b,p),frame(a,p),paint(umber),c);
        }
      }
      for(const side of [-1,1]){
        const r=.596*side;
        rail(framing,frame(0,r),frame(1,r),full);
        beam(framing,frame(0,r,-.109),frame(1,r,-.109),.149,.14,dark);
        line(framing,frame(0,r,-.54),frame(0,r,-.06),.108,0x4b4640,8,.09,true);
        line(framing,frame(0,r,-.243),frame(.28,r,-.104),.046,umber,6);
        if(i===path.length-2)finial(framing,frame(1,r),full);
      }
      face(framing,frame(0,-.6,-.033),frame(0,.6,-.033),frame(1,.6,-.033),frame(1,-.6,-.033),paint(dark));
    }
  }
}

function arcade(dst:Surface,side:number,full:boolean){
  const start=side>0?-5.357:-7.91,step=1.949,n=6;
  const pos=(x:number,h:number,z=0)=>vec(x,h,side*((side>0?8.89:8.64)+z+(side>0?.026:-.041)*x));
  const span=step*n;
  // The corridor is open between posts. Short blinds recess the rear bays.
  beam(dst,pos(start,-.114),pos(start+span,-.114),.268,1.742,umber);
  for(let i=0;i<=n;i++){
    const x=start+i*step;
    for(const z of [-.684,.684]){
      const at=(h:number,r=0)=>pos(x+r,h,z);
      line(dst,at(-.55),at(.16),.121,0x6e7067,8,.148,true);
      line(dst,at(.16),at(2.41),.086,z>0?dark:red,9,.073);
      line(dst,at(.191),at(.254),.093,rubbed,8);
      line(dst,at(2.01),at(2.081),.088,jade,8);
      if(z<0)for(const sign of [-1,1]){
        if(i+(sign>0?1:-1)<0||i+(sign>0?1:-1)>n)continue;
        stem(dst,[[at(1.827),.029],[at(2.023,.13*sign),.031],[at(2.11,.275*sign),.024],[at(2.115,.42*sign),.021]],paint(red),5);
        line(dst,at(2.05,.17*sign),at(2.192,.17*sign),.018,rubbed,5);
      }
    }
    if(i===n)continue;
    const end=x+step;
    if((i+(side>0?1:0))%3===1){
      const c=paint(0xb7ab8f);
      face(dst,pos(x,.012,.72),pos(end,.012,.72),pos(end,2.4,.72),pos(x,2.4,.72),c,paint(0x635e50));
      for(let j=0;j<12;j++){
        const k=x+(j+.5)*step/12;
        line(dst,pos(k,.66,.68),pos(k,1.86,.68),.018,jade,4);
      }
      for(const y of [.62,1.15,1.84])beam(dst,pos(x,y,.68),pos(end,y,.68),.052,.041,jade);
    }
    const passage=side>0?i===2:i===3;
    if(!passage){
      beam(dst,pos(x,.56,-.684),pos(end,.56,-.684),.087,.094,red);
      beam(dst,pos(x,.09,-.684),pos(end,.09,-.684),.081,.083,red);
      for(let j=0;j<6;j++){
        const a=x+j*step/6;
        line(dst,pos(a,.103,-.684),pos(a+step/12,.525,-.684),.016,red,4);
        line(dst,pos(a+step/12,.525,-.684),pos(a+step/6,.103,-.684),.016,red,4);
      }
    }
    for(const [height,h,w,tint] of [[2.164,.111,.121,red],[2.248,.074,.162,jade],[2.3,.027,.183,rubbed],[2.359,.131,.218,dark]]){
      beam(dst,pos(x,height,-.684),pos(end,height,-.684),h,w,tint);
    }
    if(i%2===0){
      const p=(h:number)=>pos(x+.272,h,-.711);
      line(dst,p(2.15),p(1.858),.009,rubbed,4);
      pebble(dst,p(1.788),.104,.171,.104,paint(0xce7942),.032,8,5);
      line(dst,p(1.666),p(1.58),.064,red,7,.041);
      if(full)line(dst,p(1.58),p(1.417),.018,red,5,.029);
    }
  }
  const tiles=full?74:48;
  const eave=(i:number,t:number,s:number)=>{
    const x=start-.543+i/tiles*(span+1.086);
    const overhang=Math.pow(Math.abs(2*i/tiles-1),10);
    return pos(x,2.341+.714*t*t+.141*t+overhang*(.509-.36*t),s*(1.103+.19*overhang)*(1-t));
  };
  for(const sign of [-1,1])for(let i=0;i<tiles;i++){
    const c=wash(0x273c40,0x3c5050,.39+.38*Math.sin(i*5));
    for(let j=0;j<4;j++){
      const t=j/4,u=(j+1)/4;
      face(dst,eave(i,t,sign),eave(i+1,t,sign),eave(i+1,u,sign),eave(i,u,sign),c,c.clone().multiplyScalar(1.32));
      if(sign<0&&full)line(dst,eave(i,t,sign),eave(i,u,sign),.033,0x465854,5,.027,j===0);
    }
    line(dst,eave(i,0,sign),eave(i+1,0,sign),.055,slate,6);
    if(sign<0)line(dst,eave(i,1,1),eave(i+1,1,1),.094,slate,6);
  }
}
export function corridors(dst:Surface,full:boolean){
  arcade(dst,1,full);
  arcade(dst,-1,full);
}
