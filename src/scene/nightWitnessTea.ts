import {witnessLamp,witnessPoints,witnessTable} from './nightWitnessMarks';
import {blue,brass,bronze,cream,gold,jade,rose,tau,walnut,type WitnessBatch,type WitnessShade} from './nightWitnessTools';

const {x,y,z,w,d}=witnessTable;

function teaStand(g:WitnessBatch,shade:WitnessShade){
  const a=w*.5-.048,b=d*.5-.048;
  g.board(walnut,x,y-.029,z,w,.053,d,.007);
  g.board(0x83452d,x,y-.005,z,w-.041,.01,d-.041,.003);
  for(const side of [-1,1]){
    const dx=x+side*a,dz=z+side*b;
    g.block('wood',rose,x,y-.086,dz,2*a,.068,.025);
    g.block('wood',rose,dx,y-.086,z,.024,.068,2*b);
    g.block('wood',walnut,dx,.099,z,.024,.033,2*b);
    g.block('brick',brass,x,y-.116,dz+side*.015,2*a,.004,.005);
    g.block('brick',brass,x,y+.0003,dz+side*.018,2*a+.04,.001,.0026);
    g.block('brick',brass,dx+side*.018,y+.0003,z,.0026,.001,2*b+.034);
    for(const sign of [-1,1]){
      const p=x+a*sign;
      g.block('post',walnut,p,.207,dz,.042,.405,.043);
      g.block('post',0x703621,p,.021,dz,.053,.042,.054);
      g.block('brick',brass,p,.047,dz,.045,.008,.046);
      g.rod(0x6f2c1b,[p,.241,dz],[p-sign*.097,.365,dz],.017,.024,8);
      shade.add(p,.002,dz,.081,.083,.87);
    }
  }
  g.block('wood',walnut,x,.115,z,2*a,.024,.021);
  shade.light(x-.028,.001,z-.033,.85,.77,.174);
  shade.add(x,.003,z,.469,.364,.61);
}

// The same eight rails and lacquer cap as the poetry society's silk
// lantern. In a close view the thin paper spans between the actual ribs.
function lantern(g:WitnessBatch,shade:WitnessShade){
  const [px,py,pz]=witnessLamp;
  g.vessel('wood',px,y,pz,[
    [.088,0,walnut],[.106,.008,rose],[.11,.019,walnut],[.108,.027,rose],[.086,.032,rose],
    [.073,.036,brass],[.059,.069,0xab3820],[.066,.078,walnut],[.096,.081,rose],
    [.106,.09,walnut],[.104,.098,rose],[0,.098,walnut],
  ],8);
  g.vessel('paper',px,py,pz,[[.091,-.119,cream],[.091,.115,cream]],8);
  for(let i=0;i<8;i++){
    const a=i*tau/8,dx=px+.091*Math.sin(a),dz=pz+.091*Math.cos(a);
    g.rod(0x7d2f1b,[dx,py-.122,dz],[dx,py+.12,dz],.0053,.0053,7);
    for(const h of [-.102,.101])g.rod(gold,[dx,py+h-.002,dz],[dx,py+h+.002,dz],.0067,.0067,8);
  }
  for(const s of [-1,1]){
    g.vessel('brick',px,py+s*.126,pz,[
      [.089,-.01,bronze],[.108,-.007,brass],[.109,-.004,gold],[.109,.003,brass],
      [.108,.006,gold],[.089,.009,bronze],
    ],8);
  }
  g.vessel('wood',px,py+.107,pz,[
    [0,0,walnut],[.096,0,rose],[.106,.019,walnut],[.099,.033,rose],
    [.069,.041,0x9e3a23],[.053,.064,rose],[.043,.067,brass],[0,.067,rose],
  ],8);
  g.ring(px,.865,pz,.025,.026,.0038,brass);
  g.jewel(gold,px,.841,pz,.014,.009,.014,'brick',9);
  shade.add(px,y+.0013,pz,.154,.141,.69);
  shade.light(px,py,pz+.103,.227,.259,.091,true);
}

function steamingTea(shade:WitnessShade,x:number,y:number,z:number){
  // Two quiet, nearly transparent curls; no perpetual animation clock.
  for(const s of [-1,1]){
    for(let i=0;i<16;i++)for(const edge of [-1,1])for(const [k,u] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
      const t=(i+k)/16,h=.098+.014*s;
      const p=s*.018+.009*Math.sin(7*t+s)+.007*t;
      shade.points.push(x+p+edge*u*(.005+.006*t),y+h*t,z+.01*Math.sin(t*6.2+s));
      shade.tones.push(.934,.819,.69,u?0:.172*Math.sin(Math.PI*t)*(1-.73*t));
    }
  }
}

function teacup(g:WitnessBatch,shade:WitnessShade){
  const [px,,pz]=witnessPoints.cup,n=g.low?32:56;
  // Eight-petal saucer with a cobalt line under the gilt lip.
  g.vessel('reed',px,y,pz,[
    [.041,0,0x709382],[.043,.006,jade],[.068,.01,0x99b6a0],[.097,.023,jade],[.102,.027,blue],
    [.105,.03,gold],[.105,.032,brass],[.102,.032,cream],[.096,.03,0xb3ccb7],
    [.074,.019,jade],[.069,.018,blue],[.067,.017,0xc2d2ae],[.047,.013,jade],[0,.013,0x739d8d],
  ],n,.038,0);
  const foot=y+.014;
  g.vessel('reed',px,foot,pz,[
    [.029,0,blue],[.03,.004,cream],[.031,.01,0xc6b18e],[.037,.012,blue],
    [.043,.016,cream],[.051,.023,cream],[.058,.034,cream],[.063,.049,cream],[.066,.062,cream],
    [.067,.066,blue],[.0675,.068,cream],[.068,.071,gold],[.067,.073,gold],
    [.064,.073,cream],[.063,.069,cream],[.062,.064,blue],[.061,.059,cream],
    [.059,.049,cream],[.054,.035,cream],[.043,.023,cream],[0,.021,0xb3a787],
  ],n,0,12);
  // Keep the dark meniscus just inside the porcelain, below the rim.
  g.vessel('clay',px,foot,pz,[
    [.0596,.053,0x70400d],[.0589,.051,0xd78928],[.055,.05,0xb86714],
    [.049,.05,0x975122],[.038,.05,0xc46c1f],[0,.05,0x7f3f1b],
  ],n);
  for(const [dx,dz,angle] of [[-.032,.016,.38],[-.025,.023,.79],[.031,-.026,1.36]]){
    const c=Math.cos(angle),s=Math.sin(angle);
    g.grid(6,2,(u,v)=>{
      const t=(u-.5)*.019,r=Math.sin(u*Math.PI),w=(v-.87)*.0048*r;
      g.point('plain',v===.5?0x938141:0x655126,px+dx+t*c-w*s,.5194+.0006*r,pz+dz+t*s+w*c);
    });
  }
  shade.add(px,y+.0015,pz,.151,.137,.8);
  shade.add(px,foot+.001,pz,.075,.079,.53);
  steamingTea(shade,px,.52,pz);
}
export function witnessTea(g:WitnessBatch,shade:WitnessShade){
  teaStand(g,shade);lantern(g,shade);teacup(g,shade);
}
