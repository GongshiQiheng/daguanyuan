import {line,paint,pebble,seeds,stem,tau,vec,type Knot,type Surface,type V} from '../hill/surface.ts';
import {spray} from '../hill/grove.ts';
import {tile} from '../hill/atlas.ts';

const gilt=0xb58046,bronze=0x7f5035,shine=0xd9ac63;

export function panelOrnaments(metal:Surface,s:number){
  const pin=(x:number,y:number,z:number)=>vec(s*(x-1.04),y,z);
  for(const side of [-1,1]){
    const hinge=(x:number,y:number)=>pin(.83+x,1.128+y,-.195);
    const a=hinge(side*.052,-.057),b=hinge(side*.052,.057);
    line(metal,a,b,.0046,gilt,7);
    line(metal,hinge(-.053,side*.057),hinge(.053,side*.057),.0046,bronze,7);
    for(const y of [-.042,.042])pebble(metal,hinge(side*.039,y),.008,.008,.003,paint(gilt),.013,7,4);
  }
}

// The metal ends are on the crossbar itself. They lift out with it. Keep
// the entire central 0.9 m of bar unwrapped for the close hand contact.
export function haft(metal:Surface){
  for(const side of [-1,1]){
    for(const x of [.637,.916]){
      for(const a of [-1,1]){
        const u=side*(x+.016*a);
        line(metal,vec(u,1.088,-.157),vec(u,1.173,-.157),.003,gilt,6);
        line(metal,vec(u,1.176,-.156),vec(u,1.176,-.086),.003,bronze,6);
      }
      for(let k=0;k<7;k++){
        const u=side*(x+.004*k-.012);
        line(metal,vec(u,1.088,-.157),vec(u,1.173,-.157),.003,bronze,5);
        line(metal,vec(u,1.176,-.156),vec(u,1.176,-.086),.003,bronze,5);
      }
      for(const y of [1.102,1.158])pebble(metal,vec(side*x,y,-.159),.006,.006,.003,paint(shine),.02,7,4);
    }
    for(const y of [1.089,1.172])line(metal,vec(side*.46,y,-.157),vec(side*.632,y,-.157),.0024,0x935530,5);
  }
}

function cloud(metal:Surface,p:V,s:number){
  const shape:Knot[]=[];
  for(let k=0;k<=19;k++){
    const a=k*.421,u=.078*(1-k*.043);
    shape.push([p.clone().add(vec(s*u*Math.cos(a),u*Math.sin(a),0)),.006]);
  }
  stem(metal,shape,paint(gilt),6);
}

export function rearCourt(fine:Surface,leaf:Surface,full:boolean){
  const rand=seeds(8365);
  for(let i=-3;i<=3;i++){
    const x=i*1.54;
    // Carved panels below the paper windows. A thin rail caps the worn
    // edge of each stone step, and a small brass stud marks each joint.
    for(const s of [-1,1]){
      const y=.639+s*.153;
      line(fine,vec(x-.606,y,-5.072),vec(x+.606,y,-5.072),.009,bronze,5);
      line(fine,vec(x+s*.61,.482,-5.072),vec(x+s*.61,.787,-5.072),.009,bronze,5);
      if(full)cloud(fine,vec(x+s*.507,.631,-5.066),s);
    }
  }
  for(const s of [-1,1]){
    const x=s*1.857,z=-4.051;
    const pot:Knot[]=[[vec(x,.006,z),.128],[vec(x,.068,z),.132],[vec(x,.284,z),.239],
      [vec(x,.339,z),.224],[vec(x,.354,z),.252],[vec(x,.375,z),.252]];
    stem(fine,pot,paint(0x52696f),16,.03,true);
    for(let i=0;i<(full?20:12);i++){
      const a=tau*rand(),p=vec(x,.362,z),top=vec(x+.296*Math.cos(a),.471+rand()*.59,z+.234*Math.sin(a));
      line(fine,p,top,.012,0x485534,5,.004);
      spray(leaf,top,.35+.327*rand(),a,.42*rand()-.21,i%4?tile.bamboo:tile.bloom,paint(0xb3c4b0),.5);
    }
  }
  for(const s of [-1,1]){
    for(const face of [-1,1]){
      // Tiny silk knots and individual crimsons at the ends of the tassels.
      const x=s*1.32,z=face*.64;
      for(let j=0;j<13;j++){
        const a=j*tau/13;
        const top=vec(x+.019*Math.cos(a),1.737,z+.019*Math.sin(a));
        const end=vec(x+.034*Math.cos(a)+.013,1.513+.029*rand(),z+.034*Math.sin(a));
        line(fine,top,end,.0036,j%2?0xb3412b:0x92252a,4,.002);
      }
      for(let j=0;j<8;j++){
        const a=j*tau/8+Math.PI/8;
        pebble(fine,vec(x+.147*Math.cos(a),1.909,z+.147*Math.sin(a)),.008,.013,.008,paint(shine),.03,6,3);
      }
    }
  }
}
