import {BoxGeometry,CylinderGeometry,LatheGeometry,Vector2,TorusGeometry} from 'three';
import {lanterns} from './teaLight';
import {coloredParts} from '../repertory/coloredParts';
import type {Vec3} from '../data/types';

const pi=Math.PI;
const red='#852e21',brass='#c29352',oldGold='#896341',lacquer='#642821';

// Behind the stone ring, set a timber frame within the opening. Leave
// the centre clear for the moving leaves in chapter 27. In chapter 26
// the inside shot also needs the retaining bar and its metal sockets.
export function doorJoinery(locked=true){
  const {add,quill,feather,bake}=coloredParts();
  const box=(tone:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    add(new BoxGeometry(w,h,d).translate(x,y,z),tone);
  };
  const ring=(tone:string,x:number,y:number,z:number,r:number,gauge:number)=>{
    add(new TorusGeometry(r,gauge,6,24).translate(x,y,z),tone);
  };
  const centre=1.537;
  // Close the two slivers of daylight between the circular ring of
  // stone and the straight ends of the two courtyard walls.
  for(const s of [-1,1])for(let i=0;i<30;i++){
    const x=1.209+i*.0281;
    const span=Math.sqrt(Math.max(0,1.935**2-x*x));
    const top=centre+span,base=centre-span;
    const wall=(y:number,h:number,c:string)=>{
      if(h>.001)box(c,s*x,y,-.026,.0284,h,.446);
    };
    if(top<2.506)wall((2.506+top)/2,2.508-top,'#d4cab4');
    wall((base-.187)/2,base+.187,'#aba699');
  }
  // The radius is measured from the local sill, not the courtyard soil.
  for(let i=0;i<34;i++){
    const x=(i-16.5)*.1039,h=Math.sqrt(Math.max(0,1.751**2-x*x));
    const top=centre+h,low=Math.max(-.012,centre-h);
    const y0=locked||Math.abs(x)>1.039?low:2.365;
    if(top<=y0)continue;
    const y=(top+y0)/2;
    const tone=['#863632','#803526','#79332b','#763324','#803b2e'][i%5];
    box('#54281f',x,y,-.183,.1043,top-y0,.067);
    box(tone,x,y,-.122,.102,top-y0,.121);
    box('#a04c34',x-.049,y,-.218,.003,top-y0,.006);
  }
  // The door leaves and the two knockers themselves are shared with
  // the playhouse. These little uprights only bridge the outer gap.
  box(lacquer,0,2.398,-.032,2.238,.162,.16);
  for(const side of [-1,1]){
    box('#702c20',side*1.089,1.244,-.025,.099,2.34,.16);
    box('#b0773c',side*1.12,1.287,.057,.011,2.19,.004);
    box('#963e26',side*1.118,1.19,-.169,.153,2.356,.122);
    if(!locked)continue;
    box('#572419',side*.924,1.535,-.226,.113,2.671,.065);
    box('#5e2418',side*.052,1.532,-.238,.087,3.342,.075);
    for(const y of [.59,1.21,2.159,2.611]){
      const width=Math.sqrt(1.669**2-(y-centre)**2);
      box('#682a1f',side*width*.5,y,-.238,width-.015,.113,.087);
      box('#9b4d31',side*width*.5,y+.052,-.284,width-.015,.009,.011);
      for(let i=0;i<7;i++){
        const x=(.075+i*.145)*width;
        feather(oldGold,[x*side,y,-.292],[.016,.017,.008],0,0,7);
      }
    }
    for(const x of [.263,.821]){
      box('#674325',side*x,1.195,-.318,.075,.233,.096);
      box('#af7c43',side*x,1.195,-.359,.07,.197,.024);
      for(const y of [1.126,1.267])feather('#e1b56b',[x*side,y,-.38],[.015,.014,.009],0,0,7);
    }
    ring(oldGold,side*.214,1.56,-.248,.086,.012);
    feather('#bc8248',[side*.214,1.56,-.25],[.062,.075,.037]);
    ring(brass,side*.214,1.482,-.299,.072,.011);
  }
  if(locked){
    box('#57281e',0,1.196,-.312,1.995,.081,.066);
    box('#a66834',0,1.234,-.345,1.996,.007,.013);
  }
  box('#5a3622',0,.021,-.049,2.055,.051,.12);

  // The centre of the outer sill is already raised in the courtyard GLB.
  // Continue it on the inner side, and into the flower shade on the right.
  for(const side of [-1,1]){
    const count=side>0?7:5;
    for(let i=0;i<count;i++)for(let row=0;row<4;row++){
      const x=(i-(count-1)/2)*.711;
      box((i+row)%3?'#9f9f94':'#94968a',x,-.078,side*(.248+row*.564),.709,.156,.561);
    }
  }
  for(const [x,y,z] of lanterns){
    const side=Math.sign(z);
    // A short mortised bracket and a small hanging hook.
    box(lacquer,x,y+.295,side*.299,.064,.055,.743);
    box(brass,x,y+.295,side*.646,.072,.066,.038);
    quill(red,[x,y+.078,side*.22],[x,y+.287,side*.514],.029,.025);
    quill(oldGold,[x,y+.232,z],[x,y+.321,z],.008);
    feather(oldGold,[x,y+.214,z],[.038,.045,.038]);
    for(const s of [-1,1]){
      add(new CylinderGeometry(.126,.126,.066,12).translate(x,y+s*.19,z),lacquer);
      for(const d of [.166,.21]){
        add(new CylinderGeometry(.131,.131,.012,12).translate(x,y+s*d,z),brass);
      }
    }
    for(let i=0;i<12;i++){
      const theta=pi*i/6;
      const rib=(r:number,h:number):Vec3=>[x+r*Math.sin(theta),y+h,z+r*Math.cos(theta)];
      for(const s of [-1,1]){
        quill('#7d4025',rib(.121,s*.164),rib(.171,s*.097),.007,.006);
        quill('#943f23',rib(.171,s*.097),rib(.177,0),.006,.005);
      }
      if(i%3===1)feather('#df5931',rib(.12,-.24),[.012,.049,.011],0,0,6);
    }
    quill('#a62c14',[x,y-.244,z],[x,y-.405,z],.011,.033);
    feather('#cd4522',[x,y-.26,z],[.032,.041,.032]);
    feather(brass,[x,y-.296,z],[.026,.016,.026]);
    for(let k=0;k<9;k++){
      const a=k*2.4;
      quill(k%3?'#b42013':'#e45429',[x,y-.3,z],[x+.033*Math.sin(a),y-.456+.011*Math.sin(k),z+.033*Math.cos(a)],.007,.005);
    }
  }
  const wood=bake();
  for(const [x,y,z] of lanterns){
    const profile=[[.111,-.168],[.168,-.1],[.175,0],[.168,.1],[.111,.168]];
    add(new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),12).translate(x,y,z),'#fff1b6');
  }
  return {wood,silk:bake()};
}
