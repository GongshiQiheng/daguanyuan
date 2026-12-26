import {line,paint,tau,vec,wash,type Surface,type V} from './surface.ts';
import type {Site} from './terrain.ts';

// A deliberately distant, unlabelled glimpse of the garden beyond. All
// measured sight lines stop at the turn; the gateway is stage dressing.
export function gardenWall(batch:Surface,site:Site,full:boolean){
  const sign=site.sign;
  const turn=site.side==='bend'?.21:-.118;
  const origin=site.side==='bend'?.51:-1.31*sign;
  const transform=(x:number,y:number,z:number)=>
    vec(origin+x*Math.cos(turn)+z*Math.sin(turn),y,-7.48+z*Math.cos(turn)-x*Math.sin(turn));
  function edge(a:V,b:V,c:V,d:V,base:number,light=base){
    batch.quad(batch.attr(a,paint(base)),batch.attr(b,paint(base)),batch.attr(c,paint(light)),batch.attr(d,paint(light)));
  }
  const center=1.53,top=3.19;
  const lime=0xe5d9bd,shade=0x9c957f;
  const stone=0x574f43,clay=0x3b4b48;
  const gap=1.13;
  for(let i=0;i<48;i++){
    const a=i*tau/48,b=(i+1)*tau/48;
    const rad=(v:number,r:number,h:number)=>transform(Math.cos(v)*r,center+Math.sin(v)*r,h);
    const outside=(v:number)=>{
      const x=Math.cos(v),y=Math.sin(v),s=1.47/Math.max(Math.abs(x),Math.abs(y));
      return transform(x*s,center+y*s,0);
    };
    const color=wash(shade,lime,.27+.64*Math.sin(a));
    batch.quad(batch.attr(rad(a,gap,0),color),batch.attr(outside(a),color),batch.attr(outside(b),color),batch.attr(rad(b,gap,0),color));
    edge(rad(a,gap,-.39),rad(b,gap,-.39),rad(b,gap,.079),rad(a,gap,.079),stone,clay);
    edge(rad(a,gap,.079),rad(b,gap,.079),rad(b,gap+.113,.079),rad(a,gap+.113,.079),clay,stone);
    if(full)edge(rad(a,gap+.08,.081),rad(b,gap+.08,.081),rad(b,gap+.103,.081),rad(a,gap+.103,.081),0xbfb4a0);
  }
  for(const dir of [-1,1]){
    const plane=(near:number,far:number,lo:number,hi:number,z:number,color:number,lit=color)=>
      edge(transform(dir*near,lo,z),transform(dir*far,lo,z),transform(dir*far,hi,z),transform(dir*near,hi,z),color,lit);
    plane(1.47,13,-.6,top,0,shade,lime);
    plane(0,1.47,3,top,0,lime);
    plane(0,1.47,-.6,.06,0,shade);
    for(const x of [2.86,6.91,10.96]){
      plane(x-.57,x+.57,1.29,2.57,.03,stone,clay);
      plane(x-.49,x+.49,1.39,2.48,.051,0x253e36,0x547562);
      for(const k of [-1,1])for(let n=-4;n<=4;n++){
        const w=n*.194;
        const u=Math.max(-.49,-.539-w),v=Math.min(.49,.539-w);
        line(batch,transform(dir*(x+u),1.93+k*(u+w),.084),
          transform(dir*(x+v),1.93+k*(v+w),.084),.018,0xa6825d,4);
      }
      plane(x-1.97,x-1.81,0,top,.061,shade,lime);
    }
    plane(0,13,top-.157,top,.075,0x77807a);
    plane(0,13,top-.087,top+.031,.102,0x595f5b);
    edge(transform(0,top,.39),transform(dir*13,top,.39),transform(dir*13,top+.29,-.23),transform(0,top+.29,-.23),clay,0x566659);
    line(batch,transform(0,top+.26,-.17),transform(dir*13,top+.26,-.17),.078,clay,5);
    for(let i=0;i<72;i++){
      const x=dir*i*.174;
      line(batch,transform(x,top,.39),transform(x,top+.29,-.23),.046,i%3?0x52615d:0x445950,full?6:4,.036,true);
    }
    // Oblique views along the path can see past either end of the moon
    // gate. Turn the coping onto a gently rising garden enclosure. The
    // wall returns into the hillside, hiding the old flat skyline.
    const height=(z:number)=>3.14+.42*Math.sin(.55*z)+.37*Math.sin(.22*z);
    const corner=(z:number,y:number,x=0)=>transform(dir*(9.3-x+.32*Math.cos(.43*z)),y,z);
    let prior=-.42;
    for(let i=1;i<=48;i++){
      const z=prior+.38;
      const a=height(prior),b=height(z);
      edge(corner(prior,-.42),corner(z,-.42),corner(z,b),corner(prior,a),0x6c806e,0xd2d0b7);
      edge(corner(prior,a-.16,.044),corner(z,b-.16,.044),corner(z,b,.044),corner(prior,a,.044),0x70857c,0x455851);
      edge(corner(prior,a,.32),corner(z,b,.32),corner(z,b+.28,-.18),corner(prior,a+.28,-.18),0x3a4846,0x68746a);
      line(batch,corner(prior,a+.28,-.19),corner(z,b+.28,-.19),.083,0x495f59,5);
      if(full)for(let j=0;j<2;j++){
        const q=prior+.19*j,h=height(q);
        line(batch,corner(q,h,.32),corner(q,h+.29,-.18),.047,0x526560,4,.038,true);
      }
      prior=z;
    }
  }
}
