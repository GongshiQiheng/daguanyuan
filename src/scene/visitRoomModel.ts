import {DoubleSide,Mesh,MeshStandardMaterial} from 'three';
import {VisitBatch,teaBoard} from './visitRoomBatch';
import {visitBedding,visitBlind} from './visitRoomLinen';
import {visitRoomFinish} from './visitRoomFinish';

// A temporary three-sided set for chapter 77. Both papered windows
// have a solid backing, even before the real garden finishes streaming.
function shell(g:VisitBatch){
  const wall=0xb2a48b,timber=0x5f4433;
  g.block('floor',0x89735d,0,-.055,1.018,4.474,.11,6.42);
  g.block('wood',0x4b382f,0,2.747,1.018,4.47,.094,6.42);
  g.block('clay',wall,0,1.35,-2.11,4.45,2.72,.12);
  g.block('brick',0x625950,0,.128,-2.043,4.24,.257,.065);
  g.block('wood',timber,0,2.397,-1.996,4.25,.129,.158);
  for(const s of [-1,1]){
    g.block('clay',wall,2.18*s,1.35,1.018,.12,2.72,6.42);
    g.block('brick',0x675b50,2.109*s,.128,1.018,.067,.257,6.42);
    g.block('post',timber,2.031*s,1.212,-1.965,.161,2.424,.164);
    g.block('wood',timber,2.055*s,2.466,1.018,.156,.154,6.42);
  }
  for(const z of [-1.551,-.336,.831,2.109])g.block('wood',0x614734,0,2.587,z,4.27,.19,.163);
  for(const x of [.879,1.947])g.block('post',0x593e30,x,1.025,-1.983,.109,2.051,.121);
  g.block('wood',0x61412b,1.418,2.085,-1.981,1.23,.127,.144);
  g.block('wood',0x61412b,1.418,.039,-1.949,1.055,.078,.175);
  g.block('plain',0x2f261f,1.418,1.032,-2.002,1.013,2.016,.068);
  visitBlind(g);
}

function paper(g:VisitBatch){
  // Sun from the long side window. Its six lights and three rows are
  // projected onto the opposite wall and bedding by visitRoomFinish.
  const wood=0x69472d;
  g.block('paper',0xe0c08f,-2.11,1.6,.43,.021,1.18,1.88);
  for(let i=0;i<=6;i++){
    g.block('post',wood,-2.071,1.6,-.51+i*1.88/6,.067,1.282,i%6?.028:.073);
  }
  for(let j=0;j<=3;j++){
    g.block('wood',wood,-2.074,1.01+j*1.18/3,.43,.046,j%3?.037:.079,1.946);
  }
  g.block('wood',0x715039,-2.04,.961,.43,.217,.063,2.014);

  // A much smaller, patched paper panel above the bedding.
  g.block('paper',0xc3ac88,-1.308,1.562,-2.027,1.036,.956,.024);
  for(let i=0;i<=4;i++){
    g.block('post',wood,-1.826+i*.259,1.562,-1.986,i%4?.029:.073,1.03,.064);
  }
  for(let j=0;j<=3;j++)g.block('wood',wood,-1.308,1.084+j*.956/3,-1.993,1.073,j%3?.036:.078,.042);
  g.block('wood',0x74523b,-1.308,1.012,-1.952,1.211,.073,.247);
  g.block('paper',0xa0825b,-1.183,1.249,-2.011,.109,.146,.003);
  g.block('paper',0xb19168,-1.637,1.589,-2.01,.127,.063,.004);
  const brown=0x624630;
  g.turn(-1.68,1.047,-1.914,[
    [.059,0,0x2c231f],[.072,.017,brown],[.104,.116,0x795439],[.091,.166,brown],
    [.059,.184,0x553322],[.056,.21,brown],[.073,.22,0x936742],[.05,.223,brown],[.035,.178,0x211917],[0,.153,0x211917],
  ]);
}

function stove(g:VisitBatch){
  // A cold clay hearth. The black kettle has already been carried to
  // the bedside in this shot. Its soot ring and a few sticks remain.
  const brick=0x65584d;
  g.block('clay',0x8d7963,.442,.32,-1.628,.672,.64,.766);
  g.block('brick',brick,.442,.096,-1.636,.689,.192,.809);
  g.block('clay',0x756557,.442,.65,-1.626,.712,.102,.771);
  g.block('plain',0x241e1c,.433,.307,-1.233,.289,.28,.027);
  for(const x of [.258,.606])g.block('brick',brick,x,.301,-1.209,.079,.316,.13);
  g.block('brick',brick,.433,.474,-1.206,.474,.075,.138);
  g.block('brick',0x4c4541,.433,.164,-1.18,.473,.05,.172);
  g.turn(.415,.699,-1.581,[
    [.192,0,0x654f38],[.181,.026,0x46382c],[.167,.031,0x2a2623],[.138,.023,0x211d18],[.137,.003,0x372a22],[0,.003,0x241d18],
  ]);
  for(let i=0;i<7;i++){
    const x=.543+.032*i,y=.018+.039*(i%3);
    g.rod(i%2?0x5a3f28:0x816341,[x,y,-1.205],[x-.113+.094*Math.sin(i*1.72),.018+.041*(i%2),-.735-.069*Math.cos(i)],.026,.017);
  }
}

function furniture(g:VisitBatch,table:boolean){
  const x=table?teaBoard.x:.43,z=table?teaBoard.z:.08;
  const w=table?teaBoard.width:.315,d=table?teaBoard.depth:.31;
  const top=table?.705:.48,level=top-.034;
  const tone=table?0x865839:0x734c31;
  const a=w*.5-.039,b=d*.5-.036;
  // The top has a continuous bearing surface. Round over the worn edges
  // without opening a geometric gap beneath the vessel or sitter.
  const rings=[[.0,-.034,.57],[.006,-.028,.81],[.006,-.007,.93],[.003,-.002,1.17],
    [0,0,1.089],[-.009,0,1],[-.012,0,1]];
  const arc=g.low?3:5;
  g.grid(4*arc,rings.length-1,(_u,_v,i,j)=>{
    const [offset,h,light]=rings[j],k=Math.floor(i/arc);
    const t=(k+i%arc/(arc-1))*Math.PI*.5;
    const dx=(k===0||k===3?1:-1)*(w*.5-.018)+(.012+offset)*Math.cos(t);
    const dz=(k<2?1:-1)*(d*.5-.018)+(.012+offset)*Math.sin(t);
    g.point(table?'table':'wood',tone,x+dx,top+h,z+dz,light);
  },true);
  g.block(table?'table':'wood',tone,x,top-.017,z,w-.036,.034,d-.036);
  for(const side of [-1,1]){
    g.block('wood',0x694627,x,level-.031,z+side*b,2*a,.064,.024);
    g.block('wood',0x614028,x+side*a,level-.031,z,.026,.064,2*b);
    g.block('wood',0x61412e,x+side*a,.162,z,.024,.037,2*b);
    for(const s of [-1,1]){
      g.block('post',tone,x+s*a,level/2,z+side*b,.036,level,.037);
      g.block('plain',0x4e3427,x+s*a,level-.029,z+side*(b+.019),.014,.022,.004);
    }
  }
  g.block('wood',0x533323,x,.153,z,2*a,.026,.018);
}

export function visitRoom(low:boolean){
  const g=new VisitBatch(low);
  shell(g);paper(g);stove(g);
  visitBedding(g);furniture(g,true);furniture(g,false);
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.927});
  material.onBeforeCompile=visitRoomFinish;
  const mesh=new Mesh(g.bake(),material);
  mesh.name='outside-room-077';
  mesh.receiveShadow=true;
  return {mesh,dispose(){mesh.geometry.dispose();material.dispose()}};
}
