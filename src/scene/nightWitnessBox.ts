import {witnessPoints} from './nightWitnessMarks';
import {brass,bronze,cedar,gold,rose,tau,walnut,type WitnessBatch,type WitnessShade} from './nightWitnessTools';

const [cx]=witnessPoints.box;
const z=.45,front=.752;
const hinge=.145,angle=.244,s=Math.sin(angle),c=Math.cos(angle);

// Each return curves down the front of a compressed fold. The back
// tucks into the chest below the slope of the partly raised lid.
function folds(g:WitnessBatch){
  const tints=[0x604672,0xd39656,0xaf5360,0x885171,0x528580,0xc77155];
  for(let j=0;j<6;j++){
    const left=j<3,layer=j%3;
    const x=cx+(left?-.223:.222)+.011*Math.cos(2.17*j),w=(left?.445:.478)-.019*layer;
    const hem=.756+.011*Math.cos(j*3.5);
    const side=[[.329,-.02,.61],[.37,.001,.82],[.573,0,.78],[hem-.048,.001,.79],
      [hem-.014,.007,.85],[hem,.019,1.1],[hem-.004,.032,1],[hem-.018,.04,.94],
      [hem-.06,.044,.89],[.554,.041,.704],[.371,.04,.57],[.329,.015,.41]];
    g.grid(g.low?13:22,side.length-1,(u,_v,_i,k)=>{
      const [pz,lift,tone]=side[k],t=(u-.5)*2;
      const swell=.0017*Math.sin(8*t+j)+.0026*Math.cos(13*t+3*j);
      const tuck=!left&&layer===2?.014*Math.sin(Math.PI*u):0;
      const height=Math.min(.548+(pz-.145)*.228,.539+layer*.043+lift)-tuck;
      const y=height-.026*Math.pow(Math.abs(t),8)+swell;
      g.point('quilt',tints[j],x+t*w*.5,y,pz+.008*Math.sin(4*t+j)-.019*t*t,tone,u,k*.079);
    });
  }
  // A loose cuff has escaped the lid. Its broad border bends over the
  // rounded wood and then hangs clear of the clasp and the right pull.
  const path=[
    [.589,.626],[.637,.643],[.697,.665],[.743,.675],[.763,.672],[.777,.656],
    [.782,.628],[.782,.566],[.775,.511],[.784,.436],[.787,.402],[.789,.379],
    [.788,.37],[.784,.367],[.781,.373],[.777,.398],
  ];
  g.grid(g.low?18:28,path.length-1,(u,_v,_i,j)=>{
    const [pz,py]=path[j],fall=Math.max(0,Math.min(1,(.681-py)*3.74));
    const fold=.011*Math.sin(13*u+fall)+.004*Math.cos(27*u+fall*3);
    g.point('quilt',0x437c77,cx+.244+(u-.5)*.247-.031*fall,
      py+.003*u+.035*fall*u+.37*fold*(1-fall),pz+fold*fall+.011*Math.cos(u*5),
      .85+10*fold-.23*(j>12?1:0),u,j*.071);
  });
}

function lid(g:WitnessBatch){
  // Same dimensions as chamber.glb. Raise the front fourteen degrees.
  const board=(tone:number,a:number,b:number,w:number,h:number,d:number,r:number)=>
    g.board(tone,cx,.55+a*c+b*s,hinge+b*c-a*s,w,h,d,r,angle);
  board(0x552521,.008,.308,1.099,.025,.597,.004);
  board(cedar,.033,.308,1.115,.039,.617,.007);
  board(0x792b22,.073,.308,1.105,.054,.61,.011);
  board(0x8a3424,.102,.308,1.066,.012,.568,.004);
  // The old brass straps run continuously across the top and lip.
  for(const side of [-1,1]){
    const x=cx+side*.399;
    const path=[[.003,.618],[.048,.618],[.091,.612],[.103,.602],[.109,.58],
      [.109,.032],[.101,.011],[.044,.003],[.004,.003]];
    g.grid(4,path.length-1,(u,_v,_i,j)=>{
      const [a,b]=path[j];
      g.point('brick',brass,x+.078*(u-.5),.55+c*a+s*b,hinge+c*b-s*a,
        u>.1&&u<.9?.91:1.35);
    });
    for(const b of [.556,.348,.076]){
      g.jewel(gold,x,.55+.11*c+b*s,hinge+b*c-.11*s,.011,.007,.012);
    }
    g.jewel(gold,x,.55+.052*c+.618*s,hinge+.618*c-.052*s,.011,.01,.006);
  }
}

function metalwork(g:WitnessBatch){
  for(const side of [-1,1]){
    const x=cx+.399*side;
    g.block('brick',brass,x,.318,front,.079,.443,.009);
    for(const sign of [-1,1])g.block('brick',bronze,x+sign*.03,.32,front+.005,.002,.43,.002);
    for(const py of [.133,.247,.468,.512])g.jewel(gold,x,py,front+.006,.009,.009,.005);
    g.jewel(bronze,x,.398,.764,.034,.034,.011,'brick',10);
    g.jewel(gold,x,.398,.773,.021,.021,.018,'brick',9);
    g.ring(x,.35,.788,.046,.053,.007,0xaf7737);
    for(const py of [.109,.486]){
      const end=cx+.543*side;
      g.block('brick',brass,end-.049*side,py,front-.001,.109,.073,.009);
      g.block('brick',brass,end+.002*side,py,front-.062,.009,.073,.129);
      for(const px of [.02,.081])g.jewel(gold,end-side*px,py,front+.004,.008,.008,.004);
      for(const pz of [.032,.104])g.jewel(gold,end+side*.008,py,front-pz,.004,.008,.008);
    }
  }
  // A worn, lobed escutcheon with a free hasp. No padlock on a chest
  // that has just been examined.
  const y=.425;
  g.grid(g.low?32:48,3,(u,_v,_i,j)=>{
    const a=u*tau,r=(.091+.008*Math.cos(4*a)-.005*Math.cos(8*a))*[1,1,.927,0][j];
    g.point('brick',brass,cx+Math.sin(a)*r,y+Math.cos(a)*r,front+[0,.01,.013,.013][j],
      [.72,.92,1.37,.83][j]);
  },true);
  g.ring(cx,y,.766,.066,.066,.0025,bronze);
  for(const sign of [-1,1]){
    g.jewel(gold,cx+sign*.073,y,.767,.007,.007,.005);
    g.block('brick',bronze,cx+.014*sign,y,.783,.008,.038,.036);
  }
  g.rod(gold,[cx-.023,y,.795],[cx+.023,y,.795],.008);
  g.block('brick',brass,cx,.74,.741,.076,.066,.011);
  g.rod(bronze,[cx-.041,.723,.754],[cx+.041,.723,.754],.009,.009,8);
  for(const side of [-1,1]){
    g.block('brick',gold,cx+side*.015,.677,.758,.013,.087,.009);
    g.jewel(gold,cx+.023*side,.757,.746,.006,.006,.004);
  }
  g.ring(cx,.63,.76,.028,.037,.006,gold);
}

export function witnessBox(g:WitnessBatch,shade:WitnessShade){
  // Chamber lockbox: 1.092 x .654 m, upper rim at .55 m.
  g.board(walnut,cx,.04,z,1.087,.08,.597,.009);
  g.board(rose,cx,.092,z,1.092,.035,.598,.006);
  g.block('wood',0x8f3921,cx,.31,z,1.08,.431,.588);
  g.board(cedar,cx,.52,z,1.092,.049,.599,.006);
  g.block('wood',0x371d1b,cx,.542,z,1.038,.009,.548);
  for(const side of [-1,1]){
    g.block('post',0x6e2e23,cx+side*.522,.304,front-.007,.034,.421,.008);
    g.block('wood',0x60251b,cx,.312+side*.18,front-.006,1.03,.021,.009);
  }
  metalwork(g);folds(g);lid(g);
  shade.add(cx,.003,z,.975,.591,.74);
  for(const x of [-.379,0,.379])shade.add(cx+x,.003,z,.401,.428,.64);
}
