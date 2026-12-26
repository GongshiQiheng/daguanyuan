import {CatmullRomCurve3} from 'three';
import {tile} from '../hill/atlas.ts';
import {spray} from '../hill/grove.ts';
import {line,paint,pebble,seeds,smooth,tau,vec,wash,type Knot,type Surface,type V} from '../hill/surface.ts';

type KnotSpec=[number,number,number,number];

// The camera looks across the trunk when the first speaker listens. A few
// raised ridges keep catching the side light as the camera turns to the door.
function crabapple(wood:Surface,leaf:Surface,flowers:Surface,s:number,full:boolean) {
  const rand=seeds(s>0?41622:7365);
  const pos=(x:number,y:number,z:number)=>vec(s*x,y,s*z);
  function branch(keys:KnotSpec[],sides:number){
    const resolution=full?(sides>=12?6:4):3;
    const curve=new CatmullRomCurve3(keys.map(([x,y,z])=>pos(x,y,z)));
    const knots=curve.getPoints((keys.length-1)*resolution).map((p,i):Knot=>{
      const t=i/resolution,j=Math.min(keys.length-2,Math.floor(t)),u=t-j;
      return [p,keys[j][3]*(1-u)+u*keys[j+1][3]];
    });
    // Parallel sections along the main growth axis cannot fold back
    // through each other at a sharp elbow. Each ridge is part of the
    // continuous trunk so there are no exposed cylinders at the crotch.
    const axis=knots.at(-1)![0].clone().sub(knots[0][0]).normalize();
    const u=axis.clone().cross(vec(0,0,1)).normalize(),v=axis.clone().cross(u);
    const n=full?(sides===16?32:sides===12?18:sides):sides;
    let last=0;
    for(let i=0;i<knots.length;i++){
      const [p,r]=knots[i];
      const dir=knots[Math.min(i+1,knots.length-1)][0].clone().sub(knots[Math.max(i-1,0)][0]).normalize();
      let first=0;
      for(let j=0;j<n;j++){
        const a=j*tau/n,theta=a+.078*Math.sin(2.19*p.y+2*a)+.19*Math.sin(4.07*p.y);
        const wrinkle=.065*Math.sin(theta*4)+.045*Math.sin(9*theta+4*p.y)+.018*Math.cos(17*theta);
        const ray=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        const shape=Math.max(.771,Math.sqrt(Math.max(0,1-ray.dot(dir)**2)));
        const q=ray.multiplyScalar(r*(1+wrinkle)/shape).add(p);
        const dye=wash(0x362c27,0x84624d,.527+3.383*wrinkle+.096*Math.cos(theta*6+2.8*p.y));
        const b=wood.attr(q,dye,3.01*(q.x+.84*q.z),.211*q.y+.087*q.z);
        if(!j)first=b;
      }
      if(i)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        wood.quad(last+j,last+k,first+k,first+j);
      }
      last=first;
    }
  }
  // Curves measured from the inside of the kerb. Below the eaves the open
  // lane is kept clear for Daiyu at x=1.70 and Baochai leaving at x=-1.96.
  branch([[2.58,.018,.79,.23],[2.57,.24,.82,.172],[2.42,.51,.87,.145],[2.44,.72,.86,.136],
    [2.32,1.04,.78,.121],[2.36,1.21,.74,.116],[2.25,1.47,.77,.089],[2.29,1.67,.82,.078],
    [2.18,1.93,.75,.058],[2.05,2.07,.81,.04],[1.89,2.196,.94,.026],[1.77,2.41,.89,.012]],16);
  branch([[2.33,.996,.781,.03],[2.35,1.146,.756,.077],[2.486,1.346,.876,.072],[2.734,1.453,.959,.057],
    [2.93,1.702,1.13,.04],[3.18,1.967,1.27,.021],[3.42,2.1,1.46,.009]],12);
  branch([[2.305,1.348,.76,.032],[2.235,1.47,.764,.061],[2.084,1.609,.7,.047],[1.989,1.81,.679,.033],
    [1.797,1.92,.615,.023],[1.606,1.943,.564,.016],[1.543,2.046,.563,.007]],10);
  branch([[2.272,1.668,.817,.017],[2.229,1.818,.79,.054],[2.467,2.144,.944,.041],[2.61,2.289,1.181,.029],
    [2.766,2.623,1.386,.013],[2.871,2.855,1.521,.006]],10);
  // The flowering spur curves towards the lane above head height.
  branch([[2.143,1.978,.762,.011],[2.059,2.047,.8,.034],[1.89,2.24,1.009,.026],[1.622,2.351,1.115,.019],
    [1.394,2.342,1.14,.011],[1.09,2.276,1.069,.007],[.906,2.311,.92,.003]],9);
  for(let k=0;k<8;k++){
    const theta=k*tau/8;
    branch([[2.57,.356,.793,.079],[2.58+.171*Math.cos(theta),.182,.79+.22*Math.sin(theta),.052],
      [2.58+.44*Math.cos(theta),.07,.79+.421*Math.sin(theta),.022]],7);
  }
  function floret(c:V,r:number){
    const eye=vec((rand()-.5)*1.9,.13+rand(),s*(.24+rand())).normalize();
    const u=eye.clone().cross(vec(0,1,0)).normalize(),v=eye.clone().cross(u);
    const base=wash(0xa43638,0xff8d85,rand()),tip=wash(0xffb5ae,0xfff2db,rand());
    const phase=rand()*tau;
    for(let j=0;j<5;j++){
      const a=phase+j*tau/5,rad=r*(.71+.49*rand());
      const ext=(x:number,y:number,z:number)=>c.clone().addScaledVector(u,(x*Math.cos(a)-y*Math.sin(a))*rad)
        .addScaledVector(v,(x*Math.sin(a)+y*Math.cos(a))*rad).addScaledVector(eye,z*rad);
      const origin=flowers.attr(c,base);
      const ring=[[.54,-.4,.36],[.91,-.326,.49],[1,.082,.419],[.935,.317,.395],[.573,.365,.25]];
      const mid=flowers.attr(ext(.518,0,.092),tip.clone().lerp(base,.326));
      let prev=origin;
      for(const [x,y,z] of ring){
        const edge=flowers.attr(ext(x,y,z),tip);
        flowers.tri(mid,prev,edge);prev=edge;
      }
      flowers.tri(mid,prev,origin);
    }
    pebble(flowers,c.clone().addScaledVector(eye,r*.123),r*.141,r*.146,r*.138,paint(0xe9ad51),.09,3,2);
  }
  // Each spray grows from a real woody fork. In close shots individually
  // folded petals break up the more distant textured leaf sprays.
  const knots=[
    [2.361,1.16,.766],[2.25,1.47,.77],[2.484,1.341,.865],[2.715,1.45,.96],[2.93,1.702,1.13],
    [3.18,1.967,1.27],[3.42,2.1,1.46],[2.766,2.623,1.386],[2.61,2.289,1.181],[2.481,2.14,.94],
    [2.048,2.062,.81],[1.783,1.931,.617],[1.62,1.942,.562],[1.89,2.24,1.009],[1.622,2.351,1.115],
    [1.394,2.342,1.14],[1.09,2.276,1.069],[.906,2.311,.92],[2.163,1.941,.749],[1.77,2.41,.89],
  ];
  for(const [x,y,z] of knots){
    const base=pos(x,y,z);
    for(let j=0;j<(full?4:2);j++){
      const a=rand()*tau;
      let p=base;
      for(let l=0;l<3;l++){
        const q=p.clone().add(pos(.119*Math.cos(a)+.045*(rand()-.5),.09*rand()-.017+.038*l,.136*Math.sin(a)));
        q.z=s*Math.max(.318,s*q.z);
        q.x=s*Math.max(q.y<1.76?2.186:.72,s*q.x);
        line(wood,p,q,.008-.002*l,0x584132,4,.006-.002*l);
        const fresh=wash(0xaebda2,0xcfc991,rand());
        if(l!==0||full){
          spray(leaf,p,.138+.145*rand(),a+rand()*1.97,(rand()-.5)*.9,tile.leaf,fresh,.31);
          if(rand()<.66)spray(leaf,q,.138+.107*rand(),a+rand()*2.3,(rand()-.47)*.8,tile.bloom,paint(0xffeddd),.24);
        }
        if(l===2||(full&&l===1&&rand()>.38))floret(q,.016+.026*rand());
        p=q;
      }
    }
  }
}

function boulder(rock:Surface,origin:V,rx:number,height:number,rz:number,seed:number,full:boolean){
  const n=full?17:10,h=full?13:8;
  for(let j=0;j<=h;j++){
    const y=j/h,a=y*Math.PI,s=Math.cos(a),q=Math.sin(a);
    let at=0;
    for(let i=0;i<=n;i++){
      const t=i*tau/n+seed*.421;
      const rib=.171*Math.sin(4*t+1.62*s)+.125*Math.cos(7*t-2.33*s+seed)+.086*Math.sin(8*a+t*2);
      const u=(.92+rib)*Math.max(.013,q)**.72;
      const v=vec(rx*(u*Math.cos(t)+s*.18),height*(.427+.527*s+.09*rib),rz*(u*Math.sin(t)+.136*s));
      const moss=smooth(.82,1.3,s+.34*Math.sin(9*t+7*a)+.18*Math.cos(2*t+seed));
      const col=wash(0x516264,0x96a091,.38+.26*s+.82*rib).lerp(paint(0x778749),moss);
      col.multiplyScalar(.703+.29*s+rib*.677);
      const k=rock.attr(origin.clone().add(v),col,2.34*v.x+1.55*v.z,1.87*v.y+.58*v.z);
      if(i===0)at=k;
    }
    if(j)rock.band(at,n+1);
  }
}

export function courtyardBeds(stone:Surface,wood:Surface,leaves:Surface,petals:Surface,full:boolean){
  const rand=seeds(894);
  for(const x of [-1,1]){
    crabapple(wood,leaves,petals,x,full);
    for(const z of [-1,1]){
      const bloom=x===z;
      for(let j=0;j<(full?8:5);j++){
        const px=2.68+.404*j,rx=.32+.18*rand();
        const p=vec(x*px,.039,z*(1.223+.34*rand()));
        const high=(j===0?.49:j===1?.862:.34+.84*rand())*(bloom?1:1.198);
        boulder(stone,p,rx,high,.32+.221*rand(),rand()*16,full&&j<=3);
        for(let k=0;k<6;k++){
          const o=vec(x*(px-.252+.19*rand()),.046,z*(.88+rand()));
          pebble(stone,o,.132,.157,.19,wash(0x697064,0x7a8349,rand()),.251,6,3);
        }
      }
      for(let j=0;j<(full?136:77);j++){
        const p=vec(x*(2.24+3.451*rand()),.047,z*(.324+1.58*rand()));
        const r=.19+.426*rand(),v=rand(),a=rand()*tau;
        const id=v<.31?tile.weed:v<.69?tile.fern:v<.77?tile.white:v<.91?tile.leaf:tile.bloom;
        spray(leaves,p,r,a,rand()-.5,id,wash(0x97b49a,0xe3edbb,rand()),.46);
        if(full&&id===tile.fern)spray(leaves,p,r,a+1.48,rand()-.5,id,paint(0x9eb8a3),.41);
      }
      for(let j=0;j<(bloom?7:12);j++){
        const px=x*((bloom?3.68:2.58)+rand()*1.82),pz=z*(.59+.74*rand());
        const tilt=rand()-.43;
        let p=vec(px,.027,pz);
        const count=8+Math.round(rand()*6);
        for(let k=1;k<=count;k++){
          const u=k/count;
          const q=vec(px+u*u*tilt,.026+k*.327,pz+.23*u*u*z);
          line(wood,p,q,.021-.01*u,0x526446,5,.019-.009*u);
          if(full)line(wood,q,q.clone().add(vec(0,.018,0)),.023-.009*u,0x71845c,6);
          if(k>1){
            const a=rand()*tau;
            const b=q.clone().add(vec(.375*Math.cos(a),.148,.307*Math.sin(a)));
            line(wood,q,b,.01,0x627250,4,.004);
            spray(leaves,b,.36+.493*rand(),a,rand()-.5,tile.bamboo,wash(0x92b58d,0xd5d6ab,rand()),.692);
          }
          p=q;
        }
      }
    }
  }
  for(let i=0;i<(full?301:136);i++){
    const s=rand()<.5?-1:1;
    const x=(rand()-.5)*3.582;
    const z=s*(.163+rand()**1.95*2.963);
    const c=vec(x,.006,z),r=.007+.011*rand(),a=rand()*tau;
    const lineV=vec(r*Math.cos(a),0,r*Math.sin(a));
    const w=vec(-lineV.z*.471,.003,.46*lineV.x);
    const blush=wash(0xc98787,0xffddbf,rand()).multiplyScalar(.867);
    const k=petals.attr(c.clone().sub(lineV),blush);
    const l=petals.attr(c.clone().sub(w),blush);
    const m=petals.attr(c.clone().add(lineV),blush);
    const n=petals.attr(c.clone().add(w),blush);
    petals.quad(k,n,m,l);
  }
}
