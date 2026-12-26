import {blue,brass,bronze,cream,gold,rose,tau,walnut,
  type WitnessBatch,type WitnessShade} from '../nightWitnessTools';
import {fallen} from './returnYardFlowers';

export const workTop=.62;
const y=workTop;

export function workStand(g:WitnessBatch,shade:WitnessShade,night:boolean){
  shade.add(0,.002,0,.605,.38,.45);
  shade.add(night?.46:.66,.002,-.46,.72,.43,night?.24:.31);
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      const x=i*.338,z=j*.184;
      shade.add(x,.002,z,.088,.077,.71);
      g.turn(x,0,z,[[.043,0,walnut],[.044,.026,rose],[.035,.037,gold],[.029,.08,rose],
        [.023,.31,0x914427],[.035,.472,rose],[.041,.494,walnut],[.04,.57,rose]],8);
    }
    g.block('wood',rose,0,.51,i*.184,.676,.081,.044);
    g.block('wood',walnut,i*.338,.51,0,.054,.08,.363);
    g.block('wood',rose,i*.338,.145,0,.035,.036,.37);
    g.block('wood',0xbd7d43,0,.542,i*.207,.627,.009,.007);
    g.rod(rose,[i*.342,.363,.184],[i*.235,.481,.184],.02);
  }
  g.board(walnut,0,.56,0,.754,.039,.426,.008);
  g.board(0x984225,0,.596,0,.83,.048,.496,.009);
  g.board(0xe4bc78,0,.566,0,.784,.009,.45,.003);
}

function basket(g:WitnessBatch,shade:WitnessShade,x:number,filled:boolean){
  shade.add(x,y+.001,0,.202,.187,.62);
  g.turn(x,y,0,[[.126,0,bronze],[.132,.019,brass],[.154,.125,gold],[.16,.129,bronze],
    [.16,.149,gold],[.144,.149,gold],[.14,.14,bronze],[.134,.114,0x714022],[.121,.022,walnut],[0,.022,walnut]]);
  for(let i=0;i<16;i++){
    const a=i*tau/16,c=Math.cos(a),s=Math.sin(a);
    g.rod(0xce914c,[x+c*.131,y+.015,s*.131],[x+c*.156,y+.136,s*.156],.005);
  }
  for(const h of [.054,.083,.112]){
    const r=.133+h*.2;
    g.turn(x,y,0,[[r,h,bronze],[r+.001,h+.005,0xf3ca82]]);
  }
  if(!filled)return;
  for(const [dx,z,c,h] of [[-.066,0,0xc12c4f,.194],[.053,-.044,0x4fa499,.223],[.029,.061,cream,.177]]){
    g.turn(x+dx,y,z,[[.041,.029,c],[.042,h,c],[.049,h+.002,gold],[.049,h+.016,cream],[0,h+.016,brass]],12);
  }
  g.rod(0xe9ad65,[x-.054,y+.052,-.062],[x-.117,y+.34,-.022],.006,.003);
}

// The hoop carried in the day view rests face up on the covered work
// at night. The little silk lamp has no emission or light of its own.
export function needlework(g:WitnessBatch,shade:WitnessShade,night:boolean){
  const x=-.163,z=.021;
  basket(g,shade,x,!night);
  if(night){
    g.turn(x,y+.149,0,[[.157,0,brass],[.156,.018,gold],[.136,.026,cream],
      [.137,.046,rose],[.124,.046,bronze],[.123,.043,cream],[0,.043,cream]]);
    g.rod(0x327765,[x-.091,y+.2,.063],[x+.039,y+.2,-.018],.006);
    for(let i=0;i<5;i++){
      const a=tau*i/5;
      g.jewel(0xd52d58,x+.039+.022*Math.sin(a),y+.198,-.018+.024*Math.cos(a),.017,.004,.016);
    }
  }else{
    g.jewel(0xc9334a,.036,y+.038,.123,.077,.043,.05);
    g.rod(cream,[.035,y+.045,.123],[.091,y+.145,.112],.003,.001);
  }
  const lamp=.214;
  shade.add(lamp,y+.002,z,.141,.146,.49);
  g.vessel('paper',lamp,y,z,[[.11,0,walnut],[.108,.024,rose],[.076,.038,brass],
    [.076,.079,bronze],[.112,.135,0xdec497],[.115,.218,cream],[.079,.286,0xe8d8b9],
    [.089,.292,bronze],[.093,.312,rose],[.056,.322,brass],[.044,.339,bronze],[0,.339,walnut]],
  g.low?16:32,.058);
  for(let i=0;i<8;i++){
    const a=i*tau/8,c=Math.cos(a),s=Math.sin(a);
    g.rod(bronze,[lamp+c*.082,y+.078,z+s*.082],[lamp+c*.126,y+.153,z+s*.126],.004);
    g.rod(bronze,[lamp+c*.126,y+.153,z+s*.126],[lamp+c*.121,y+.222,z+s*.121],.004);
    g.rod(bronze,[lamp+c*.121,y+.222,z+s*.121],[lamp+c*.085,y+.296,z+s*.085],.004);
  }
  g.ring(lamp,y+.365,z,.047,.038,.005,gold);
}

export function tiedParcel(g:WitnessBatch,shade:WitnessShade,night:boolean){
  basket(g,shade,.207,false);
  if(night)return;
  const x=-.161;
  shade.add(x,y+.002,0,.259,.225,.45);
  for(const [i,c] of [0x754344,0xe4bd8a,0xb75350].entries()){
    g.board(c,x+(i===1?.012:-.01),y+.035+i*.062,0,.406-.014*i,.072,.336-.015*i,.025);
  }
  // An old cloth gathered up around the folded work, with uneven ends
  // tucked into a small knot. Keep the layers visible on either side.
  const path=[[.154,.007,.165],[.177,.068,.136],[.166,.167,.114],
    [.14,.197,.095],[.081,.212,.058],[.018,.239,.033],[-.043,.22,.073],
    [-.141,.193,.113],[-.172,.124,.141],[-.155,.012,.151]];
  g.grid(12,path.length-1,(u,_v,_i,j)=>{
    const [z,h,w]=path[j],t=2*u-1,ripple=.006*Math.cos(14*t+j*.16);
    g.point('linen',Math.abs(t)>.96?0xb4d1bf:0x437d82,x+t*w+.03*Math.sin(j*.61),
      y+h+(j>2&&j<8?ripple:0),z+(j<=2||j>=8?ripple:0),1+ripple*36);
  });
  g.jewel(0x648e8a,x+.013,y+.233,.018,.043,.031,.034);
  for(const s of [-1,1]){
    g.grid(4,5,(u,v)=>{
      const t=u-.5;
      g.point('linen',u===0?0xafd0b6:0x508887,x+.015+s*(v*.124+t*.029),
        y+.229+.042*Math.sin(3.8*v)-.038*v+t*.018,.01+s*(v*.068+t*(.037+.043*v)),.79+.46*u);
    });
  }
}

export function returnedTea(g:WitnessBatch,shade:WitnessShade,night:boolean){
  const h=y+.049;
  shade.add(0,y+.002,0,.338,.206,.54);
  g.board(walnut,0,y+.02,0,.578,.04,.382,.014);
  g.board(0xb54528,0,h-.006,0,.541,.012,.351,.005);
  for(const s of [-1,1]){
    g.block('wood',rose,0,h+.008,s*.178,.559,.042,.016);
    g.block('wood',gold,0,h+.024,s*.188,.548,.005,.004);
    g.block('wood',rose,.28*s,h+.011,0,.016,.044,.37);
  }
  // She is holding the cup in daylight. Only the matched porcelain stand
  // and cover are laid out. After the service is put away a ring remains.
  const x=-.088;
  if(night){
    g.turn(x,h+.001,0,[[.055,0,0x702e1f],[.066,0,0xda8959]]);
    return;
  }
  shade.add(x,h+.001,0,.139,.126,.61);
  g.turn(x,h,0,[[.063,0,blue],[.063,.031,cream],[.111,.042,cream],[.114,.062,blue],
    [.11,.068,cream],[.076,.046,cream],[.05,.053,blue],[.046,.065,cream],[.039,.068,blue],[.035,.038,cream],[0,.038,cream]]);
  g.turn(.116,h,0,[[.069,0,blue],[.068,.015,cream],[.057,.031,cream],[.036,.043,blue],
    [.014,.045,cream],[.012,.062,cream],[.022,.072,blue],[.023,.079,cream],[0,.08,cream]]);
}

export function leftBehind(g:WitnessBatch,shade:WitnessShade,elegy:boolean){
  if(elegy){
    const folds=[[.12,-.168,y+.006],[.056,.104,y+.011],[-.027,.236,y+.011],
      [-.03,.26,y+.001],[-.058,.266,y-.084],[-.104,.28,y-.242],[-.104,.28,y-.259],[-.108,.279,y-.279]];
    g.grid(g.low?14:23,folds.length-1,(u,_v,_i,j)=>{
      const [x,z,h]=folds[j],wave=.01*Math.sin(u*17+j*.31),front=j>2;
      g.point('linen',j===6||u<.053||u>.947?0xefaf68:0xc92731,
        x+(u-.5)*.303,h+(front?(u-.5)*.064:wave+.01),z+(front?wave+.011:0),.93+wave*14);
    });
    fallen(g,.066,y+.031,.052,.48,.065);
  }
  const count=elegy?7:19;
  for(let i=0;i<count;i++){
    const a=i*2.399,x=.395*Math.sin(a)-.08,z=.467+.238*Math.cos(a*3.5);
    fallen(g,x,0,z,a,.058+.026*Math.sin(i)**2);
    shade.add(x+.023*Math.cos(a),.002,z+.023*Math.sin(a),.066,.045,.25);
    if(!elegy&&i<7)fallen(g,x*.53,y,(z-.467)*.69,-a,.072);
  }
}
