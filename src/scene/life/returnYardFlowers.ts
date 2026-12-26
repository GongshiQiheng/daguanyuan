import {blue,cream,tau,type Point,type WitnessBatch,type WitnessShade} from '../nightWitnessTools';

// A few open, cupped corollas stand out against the screen lattice.
// The lean of each flower is built into its points, so no little meshes
// or separate transparent billboards are needed for the branches.
function bloom(g:WitnessBatch,[x,y,z]:Point,r:number,tilt:number,roll:number){
  const c=Math.cos(tilt),s=Math.sin(tilt);
  for(let i=0;i<5;i++){
    const a=i*tau/5+roll,dx=Math.cos(a),dy=Math.sin(a);
    g.grid(g.low?5:6,g.low?5:6,(u,v)=>{
      const across=(u-.5)*2,lip=Math.sin(Math.PI*v);
      const w=across*r*(.04+.48*v+.3*lip);
      const l=r*v*(.973-.235*across**2+.041*Math.cos(13*u+3*i)+.067*Math.sin(i*2.4+roll));
      const t=dy*l+dx*w,d=r*(.35*v+.15*across**2+.13*lip*across+.04*Math.sin(17*u)*v);
      const tint=v<.22?0x932347:v<.44?0xe54e72:v<.72?0xff879e:i%2?0xffacc0:0xffc7b9;
      g.point('plain',tint,x+dx*l-dy*w,y+c*t+s*d,z+c*d-s*t,.84+.23*v);
    });
  }
  const stem:Point=[x,y+s*r*.58,z+c*r*.58];
  g.rod(0xf39a6d,[x,y,z],stem,.075*r,.036*r);
  g.jewel(0xffcf66,...stem,r*.12,r*.11,r*.11);
}

function leaf(g:WitnessBatch,[x,y,z]:Point,a:number,size:number,lift:number,dry:boolean){
  const c=Math.cos(a),s=Math.sin(a);
  g.grid(4,g.low?5:8,(u,v,_i,j)=>{
    const t=2*u-1,arch=Math.sin(v*Math.PI),w=t*size*arch*(j%2?.37:.46);
    const l=size*(v-.11*Math.abs(t)*arch);
    g.point('plain',dry?0x948148:a>4?0x598351:0x376442,
      x+l*c-w*s,y+lift*v+size*(arch*(.25+.14*Math.abs(t))-.22*v*v),z+l*s+w*c,
      .63+.35*v+.27*Math.abs(t));
  });
}

export function hibiscus(g:WitnessBatch,shade:WitnessShade,lost:boolean){
  const x=.47,z=-.524,teal=0x558986,edge=0xcee0bc;
  shade.add(x,.002,z,.37,.32,.62);
  g.vessel('clay',x,0,z,[
    [.15,0,blue],[.154,.032,blue],[.134,.041,edge],[.166,.061,teal],
    [.201,.152,0x8caf9e],[.211,.226,teal],[.211,.249,blue],[.231,.253,edge],
    [.233,.28,edge],[.207,.282,cream],[.197,.263,teal],[.192,.239,0x553625],[0,.24,0x42281c],
  ],g.low?24:40,.036);
  const foot:Point=[x,.23,z],base:Point=[.433,.553,-.479],fork:Point=[.507,.806,-.543];
  g.rod(0x62402d,foot,base,.037,.028,8);
  g.rod(0x745235,base,fork,.031,.019,7);
  const limbs:[Point,Point,Point,number,number][]=[
    [fork,[.349,1.121,-.485],[.464,1.46,-.44],.129,.21],
    [base,[.259,.951,-.47],[-.028,1.212,-.334],.127,.47],
    [fork,[.685,.933,-.523],[.785,1.133,-.351],.108,.65],
    [fork,[.55,1.03,-.594],[.669,1.347,-.631],.063,.33],
    [base,[.274,.713,-.366],[.188,.923,-.303],.057,.19],
  ];
  for(const [i,[start,joint,end,r,tilt]] of limbs.entries()){
    g.rod(0x6d4d2e,start,joint,.016,.01);
    g.rod(0x7f6237,joint,end,.011,.005);
    for(let j=0;j<(i===0?6:7);j++){
      const a=j*2.38+i*1.42,p=j<3?start:joint,q=j<3?joint:end,v=j<3?.31+j*.23:(j-3)*.23+.065;
      const mark:Point=[p[0]+v*(q[0]-p[0]),p[1]+v*(q[1]-p[1]),p[2]+v*(q[2]-p[2])];
      leaf(g,mark,a,.144+.088*Math.sin(a*3)**2,.071*Math.cos(a*4)+(lost?-.056:.033),lost&&j%3===0);
    }
    if(i<3&&(!lost||i===1))bloom(g,end,r,tilt,1.2*i);
    else{
      g.jewel(0x556a39,...end,.027,.034,.024);
      if(!lost)g.jewel(0xed8992,end[0],end[1]+.035,end[2],.031,.05,.032);
    }
  }
}

export function fallen(g:WitnessBatch,x:number,y:number,z:number,a:number,r:number){
  const c=Math.cos(a),s=Math.sin(a);
  g.grid(4,4,(u,v)=>{
    const t=u-.5,w=t*r*(.16+.76*Math.sin(v*2.6)),l=v*r*(1-t*t);
    g.point('plain',v<.38?0xc52d57:0xffb0af,x+c*l-s*w,y+.003+r*(.32*t*t+.24*v**3),z+s*l+c*w);
  });
}
