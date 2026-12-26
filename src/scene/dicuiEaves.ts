import {BoxGeometry,CylinderGeometry} from 'three';
import type {Inlay} from '../repertory/inlay';

const {PI:pi,cos,sin}=Math;
const pine='#375550',cedar='#77432f',vermilion='#8d4930',brass='#ac8650',dark='#43261f';

// The eight existing pillars are at radius 4, but the outer eaves are
// square. The bracket arms pick up an octagonal lintel and the projecting
// rafters bear on it. This is stage joinery, not a change to the GLB.
export function dicuiEaves(g:Inlay,compact:boolean){
  const first=g.parts.length;
  for(let i=0;i<8;i++){
    const a=i*pi/4,x=4*cos(a),z=4*sin(a),b=a+pi/8;
    const trim=(r:number,y:number,h:number,d:number,c:string)=>{
      const offset=r*cos(pi/8);
      g.add(new BoxGeometry(2*r*sin(pi/8)+.058,h,d),c,
        [offset*cos(b),y,offset*sin(b)],[0,pi/2-b,0]);
    };
    // The western post stands on the raised landing at the bridge end.
    const foot=i===4?.187:0;
    for(const [y,w,h,c] of [[.66,.243,.125,'#737f78'],[.738,.211,.057,'#a4aaa1'],
      [.788,.181,.061,dark],[3.786,.181,.051,brass],[3.852,.204,.101,pine]] as const)
      g.add(new CylinderGeometry(.942*w,w,h,compact?8:12),c,[x,y+(y<1?foot:0),z]);
    trim(4,3.82,.117,.153,pine);
    trim(4,3.884,.018,.171,brass);
    trim(4,3.982,.183,.17,cedar);
    trim(4,4.617,.216,.24,vermilion);
    trim(4,4.727,.029,.252,brass);
    trim(4,4.818,.164,.272,pine);
    for(const sign of [-1,1]){
      const t=a+sign*pi/8;
      const arm=(run:number,y:number,length:number,h:number,colour:string)=>{
        g.add(new BoxGeometry(length,h,.161),colour,
          [x-sign*run*sin(t),y,z+sign*run*cos(t)],[0,pi/2-t,0]);
      };
      arm(.178,4.423,.38,.183,pine);
      arm(.338,4.493,.445,.083,cedar);
      if(!compact)arm(.418,4.533,.117,.083,brass);
    }
    // Two receding bands form the central coffer, framed by the lintel.
    trim(3.338,4.864,.144,.224,dark);
    trim(3.338,4.795,.027,.249,brass);
    trim(1.812,4.894,.133,.149,pine);
    if(!compact)trim(1.812,4.832,.02,.157,brass);
    g.add(new BoxGeometry(3.29,.107,.097),cedar,
      [1.677*cos(a),4.887,1.677*sin(a)],[0,-a,0]);
  }
  g.box([0,5.022,0],[10.46,.162,10.46],'#623322');
  // The Sunwen layer (including its posts) streams independently after a
  // cut. Give the screen its own continuous frame, sleeved just outside
  // those posts. The original jade loops still fit into the four open bays.
  for(const s of [-1,1]){
    const x=s*3.1;
    g.box([x,1.243,0],[.154,.121,5.32],cedar);
    g.box([x,1.264,0],[.16,.012,5.27],brass);
    g.box([x,.631,0],[.133,.09,5.28],pine);
    for(const j of [-2,-1,0,1,2]){
      const z=1.3*j;
      g.box([x,.901,z],[.128,.619,.136],pine);
      g.box([x,1.152,z],[.134,.075,.172],cedar);
      if(!compact)g.box([x,1.116,z],[.138,.016,.179],brass);
      for(const t of [-1,1])if(Math.abs(j+t)<=2){
        g.box([x,.874,z+t*.138],[.052,.033,.231],pine);
        g.box([x,.874,z+t*.166],[.082,.068,.068],brass);
      }
    }
  }
  for(let j=0;j<4;j++){
    const start=g.parts.length;
    g.box([0,4.844,5.083],[10.26,.185,.159],cedar);
    g.box([0,4.762,5.091],[10.26,.025,.183],pine);
    // The ends stay behind the fascia of the original tiles. Shorten
    // each course gradually where the two eaves meet at a corner.
    const count=compact?7:11;
    for(let i=-count;i<=count;i++){
      const x=4.6*i/count,end=Math.min(4.675,Math.max(Math.abs(x),3.663-.62*Math.abs(x)));
      g.box([x,4.864,(end+5.021)/2],[.089,.16,5.021-end],vermilion);
    }
    for(let i=start;i<g.parts.length;i++)g.parts[i].rotateY(j*pi/2);
  }
  // PavilionWindow and the walking frame share the screen's origin.
  for(let i=first;i<g.parts.length;i++)g.parts[i].translate(0,-.6,-1.1);
}
