import {CatmullRomCurve3} from 'three';
import {paint,pebble,stem,tau,vec,wash,type Knot,type Surface} from '../hill/surface.ts';

// The mask and the hand-grip keep the centre, radius, and reach of the
// existing knockers. Dimensions below the hinge are in millimetres.
export function knocker(dst:Surface,side:number,full:boolean){
  const at=(x:number,y:number,z:number)=>vec(-side*.835+x*.001,1.234+y*.001,z*.001);
  const n=full?80:50;
  // A scalloped escutcheon with a rolled rim, a recessed dark channel
  // and a domed central boss. Weld all periodic edges to catch lamplight.
  const profile=[
    [72,62,0x392921],[76,69,0x704327],[76,75,0xb2783e],[74,79,0xc49050],
    [69,81,0x9a6832],[66,81,0x67472f],[63,84,0x503021],[61,87,0xd2a25c],
    [59,88,0x906339],[56,85,0x512f1e],[52,91,0x6c472c],[48,98,0xaa733b],
    [40,111,0xa46e35],[28,119,0x965f31],[14,123,0xb98344],
  ];
  let row=0;
  for(const [radius,z,col] of profile){
    let first=0;
    for(let i=0;i<n;i++){
      const a=tau*i/n,s=Math.sin(a),c=Math.cos(a);
      const wave=radius>65?4.5*Math.cos(10*a):radius>45?1.83*Math.sin(14*a):.34;
      const r=radius+wave;
      const vertex=dst.attr(at(r*c,r*s,z+wave*.13),paint(col).multiplyScalar(.917+.18*s+.063*wave));
      if(!i)first=vertex;
    }
    if(first)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      dst.quad(row+i,row+j,first+j,first+i);
    }
    row=first;
  }
  const apex=dst.attr(at(0,0,126),paint(0xbd8b4f));
  for(let i=0;i<n;i++)dst.tri(row+i,row+(i+1)%n,apex);
  if(full)for(let k=0;k<20;k++){
    const a=k*tau/20;
    pebble(dst,at(68*Math.cos(a),68*Math.sin(a),81),.0029,.0028,.0026,paint(k%2?0xcda058:0xa8753a),0,5,3);
  }

  const bead=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
    pebble(dst,at(x,y,z),w*.001,h*.001,d*.001,paint(c),0,full?10:8,full?5:4);
  for(const sign of [-1,1]){
    // Carved brows, curled temple locks, cheek and nose. The dark socket
    // is below its brow, and the bright bead catches a pinprick of light.
    function relief(path:number[][],tint:number,steps=12){
      const curve=new CatmullRomCurve3(path.map(([x,y,z])=>at(sign*x,y,z)));
      const knots=curve.getPoints(full?steps:Math.ceil(steps*.62)).map((p,i,all):Knot=>{
        const t=i/(all.length-1)*(path.length-1),k=Math.min(path.length-2,Math.floor(t));
        return [p,.001*(path[k][3]*(1-(t-k))+path[k+1][3]*(t-k))];
      });
      stem(dst,knots,paint(tint),full?7:5,.013,true);
    }
    const x=sign*23;
    bead(x,9,118,15,11,5,0x3e2d22);
    bead(x,10,122,10,8,6,0xd1a357);
    bead(x,10,127,5,5,2.7,0x34251c);
    bead(x-1.5,12,130,1.4,1.2,1,0xf3d298);
    relief([[0,14,121,4],[12,17,124,6],[27,24,116,6],[39,25,107,4],[49,33,96,1.7]],0xcf974f);
    relief([[1,23,121,1.7],[11,28,118,3.8],[17,38,109,3],[12,44,103,2],
      [7,42,107,1.5],[9,39,111,.7]],0xb98042);
    relief([[19,2,122,1.5],[33,1,117,3],[39,9,112,2],[39,15,109,1]],0xbc8646);
    relief([[35,21,100,3],[44,17,105,5],[48,4,101,5],[41,-8,109,4],[50,-15,101,4],
      [52,-7,97,2],[48,-6,99,1]],0xbc8548,17);
    relief([[5,-6,126,4],[16,-9,126,6],[29,-12,116,5],[36,-19,108,4],[29,-25,111,2],[26,-21,114,1]],0xb4824d);
    bead(sign*12,-3,126,9,6,6,0xcd9047);
    bead(sign*10,-4,132,4,2,1,0x50331d);
  }
  bead(0,3,125,10,12,8,0xc8934f);
  bead(0,-14,129,15,8,9,0x774729);
  bead(0,-24,121,19,9,9,0xa8733b);

  // One continuous cast torus. No capped cylinders or flat faces along the
  // path of the hand. A slight darker shoulder is left below the jaw.
  const around=full?16:10;
  let base=0;
  for(let i=0;i<n;i++){
    const a=tau*i/n,s=Math.sin(a),c=Math.cos(a);
    for(let j=0;j<around;j++){
      const b=tau*j/around,rad=73+12*Math.cos(b);
      const tint=wash(0x916035,0xce9d5d,.61+.18*Math.cos(b)+.14*Math.sin(7*a));
      tint.multiplyScalar(.958-.46*Math.max(0,s)**8+.042*Math.cos(32*a));
      const id=dst.attr(at(c*rad,-85+s*rad,135+12*Math.sin(b)),tint);
      if(!i&&!j)base=id;
    }
  }
  for(let i=0;i<n;i++)for(let j=0;j<around;j++){
    const current=base+i*around,next=base+((i+1)%n)*around,k=(j+1)%around;
    dst.quad(current+j,next+j,next+k,current+k);
  }
}
