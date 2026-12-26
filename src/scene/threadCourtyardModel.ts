import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three';
import {VisitBatch} from './visitRoomBatch';
import {orchardFinish} from './gateBlossom';
import {bananaPots,courtyardPlants,vase} from './threadCourtyardGreen';
import {courtyardFinish} from './threadCourtyardFinish';

const walnut=0x72402a,edge=0x9f6244,ink=0x44332b,bronze=0xb8945b;

// One bay of pierced wood with a narrow border. The inner range has
// a paper backing; the outer screens look into shadow under the eaves.
function windowBay(g:VisitBatch,x:number,y:number,z:number,w:number,h:number,inside:boolean){
  const wood=inside?0x643a2c:0x563124;
  g.block('plain',inside?0xb8aa88:0x46514b,x,y,z,w,h,.036);
  const rail=(dx:number,dy:number,width:number,height:number,depth:number,tint=wood)=>
    g.block(height>width?'post':'wood',tint,x+dx,y+dy,z+depth/2+.016,width,height,depth);
  for(const s of [-1,1]){
    rail(0,s*h*.5,w+.117,.098,.11);
    rail(s*w*.5,0,.08,h,.097);
    rail(0,s*(h*.5-.114),w,.021,.047,edge);
    rail(s*(w*.5-.112),0,.023,h,.051,edge);
    rail(0,s*(h*.5-.167),w-.232,.026,.053);
    rail(s*(w*.5-.173),0,.025,h-.259,.052);
  }
  const count=inside?7:5;
  for(let i=1;i<count;i++)rail((i/count-.5)*(w-.341),0,.033,h-.348,.064);
  for(let i=-1;i<=1;i++)rail(0,(h-.34)*.248*i,w-.35,.024,.054);
}

function gate(g:VisitBatch){
  // Both levels of the underlying courtyard use the same 24-sided gate
  // at (0,1.53,-3). This fitted stone facing spans the early shell too.
  const profile=[
    [1.999,-3.289,0x4c5151],[1.999,-2.692,0x636965],[1.971,-2.65,0x928d79],
    [1.934,-2.65,0x77786b],[1.912,-2.679,0x525b59],[1.77,-2.679,0x676f68],
    [1.748,-2.642,0x919284],[1.703,-2.642,0x767b6d],[1.663,-2.687,0x595e58],
    [1.663,-3.283,0x404842],[1.706,-3.306,0x77796d],[1.999,-3.289,0x575d56],
  ];
  g.grid(g.low?64:96,profile.length-1,(u,_v,_i,j)=>{
    const [r,z,c]=profile[j],a=2*Math.PI*u;
    g.point('brick',c,r*Math.sin(a),1.53+r*Math.cos(a),z);
  },true);

  for(const s of [-1,1]){
    // Fill the spandrel to the plaster wall, stopping behind the stone.
    g.grid(1,26,(u,v)=>{
      const y=2.338*v,limit=Math.sqrt(1.93**2-(y-1.53)**2);
      g.point('clay',0xd6c6a8,s*(u?5.17:limit),y,-2.735,.77+.23*v);
    });
    g.block('table',0x787165,3.103*s,.157,-2.657,4.129,.324,.188);
    g.block('table',0x958971,3.235*s,.338,-2.638,3.847,.056,.245);
    g.block('wood',0x533426,s*3.548,2.281,-2.686,3.304,.088,.21);
    g.block('plain',bronze,s*3.548,2.235,-2.61,3.299,.021,.102);
    windowBay(g,3.134*s,1.512,-2.67,1.93,1.216,false);
    g.block('wood',walnut,3.132*s,.803,-2.583,2.18,.087,.242);
    g.block('post',ink,s*4.363,1.326,-2.548,.178,2.196,.215);
    // Recessed warm paper and timber casing along the distant hall.
    windowBay(g,3.237*s,2.462,-20.074,3.024,2.681,true);
    g.block('wood',ink,s*3.243,.874,-20.016,3.183,.427,.151);
    g.block('post',walnut,s*1.63,2.683,-19.936,.251,4.517,.36);
    g.block('table',0x847b6c,1.63*s,.494,-19.929,.394,.258,.424);
    g.block('plain',bronze,s*1.63,4.123,-19.926,.263,.041,.39);
  }
  g.block('wood',ink,0,4.224,-19.977,10.03,.373,.389);
  g.block('plain',bronze,0,4.14,-19.768,10.035,.033,.051);
  // The east-bound road in both garden LODs ends halfway under the
  // company. Join that landing to the earth 14 cm lower on its west
  // side. The new paving clears the road but stays below the +12 mm
  // contact shadow and +35 mm focus ring. Its riser follows a joint.
  g.block('floor',0xaaa794,0,-.063,-1.614,8.36,.18,2.452);
  g.block('floor',0xa49f8c,0,-.086,1.74,8.36,.182,4.28);
  g.block('floor',0x918e7c,0,-.044,-4.226,2.871,.106,2.78);
  g.block('floor',0xa5a493,0,-.116,-11.73,6.138,.11,12.24);
  for(const [x,z] of bananaPots){
    g.turn(x,-.072,z,[
      [.294,0,ink],[.302,.056,0x69554b],[.28,.074,ink],[.356,.422,0x65574e],[.39,.447,0x74674d],
      [.39,.49,0x876e52],[.329,.504,0x998765],[.311,.461,ink],[0,.461,0x392e24],
    ],10);
  }
}

function stand(g:VisitBatch,x:number,z:number,w:number,d:number,top:number){
  const h=top-.094;
  for(const side of [-1,1]){
    const a=w*.5-.086,b=d*.5-.075;
    for(const s of [-1,1]){
      const dx=x+s*a,dz=z+side*b;
      g.block('post',walnut,dx,h*.5+.023,dz,.059,h,.059);
      g.block('post',ink,dx,.062,dz,.079,.071,.079);
      g.block('plain',bronze,dx,h-.093,dz,.065,.012,.066);
    }
    g.block('wood',walnut,x,h-.024,z+side*b,w-.177,.091,.048);
    g.block('wood',walnut,x+side*a,h-.024,z,.049,.091,d-.167);
    g.block('wood',0x623925,x+side*a,.147,z,.045,.044,d-.15);
  }
  g.block('wood',ink,x,h+.03,z,w-.052,.044,d-.051);
  g.block('wood',edge,x,h+.051,z,w,.027,d);
  g.block('table',0xb4aa8e,x,top-.015,z,w-.019,.03,d-.023);
}

function desk(g:VisitBatch){
  const [x,z]=vase;
  stand(g,x,z,.477,.444,.362);
  g.turn(x,.362,z,[
    [.087,0,0x4f594d],[.09,.011,0xa49063],[.08,.029,0x779282],[.13,.087,0x588977],
    [.151,.163,0x79a78d],[.145,.22,0xadc4a7],[.107,.276,0x91ab95],[.061,.304,0x689180],
    [.056,.359,0x90a992],[.069,.377,0x99956a],[.068,.383,0xc7b385],[.058,.383,0x52665a],
    [.051,.335,0x345147],[0,.328,0x20332b],
  ]);
  stand(g,.967,-1.307,1.139,.658,.797);
  // Two leaves slightly lifted at the fold. The marks are impressions
  // of ink and a seal, not a legible or attributed line of the novel.
  for(const [cx,cz,a,y] of [[.977,-1.196,.23,.8],[.785,-1.229,-.137,.81]]){
    g.grid(5,4,(u,v)=>{
      const l=(u-.5)*.39,t=(v-.5)*.309,corner=Math.max(0,u+v-1.51);
      g.point('paper',0xf3dbad,cx+l*Math.cos(a)-t*Math.sin(a),y+.119*corner**2+.011*Math.abs(u-.5),
        cz+l*Math.sin(a)+t*Math.cos(a),1,u,v);
    });
  }
  // The small box and draw lots remain after the society has dispersed.
  g.block('wood',walnut,.666,.853,-1.535,.411,.112,.127);
  g.block('wood',ink,.666,.91,-1.535,.379,.014,.094);
  g.block('plain',bronze,.666,.856,-1.467,.053,.031,.008);
  for(let i=0;i<6;i++){
    const h=.042+.059*Math.sin(2.13*i)**2;
    g.block('wood',0xe0b575,.519+.055*i,.915+h*.5,-1.519,.047,h,.028);
  }
  g.turn(1.318,.797,-1.434,[
    [.067,0,ink],[.073,.022,edge],[.071,.168,0x8c5740],[.079,.178,bronze],[.068,.184,bronze],
    [.061,.173,ink],[0,.152,0x241f19],
  ]);
  for(let i=0;i<5;i++){
    const a=i*2.399,dx=.077*Math.cos(a),dz=.064*Math.sin(a),h=1.117+.051*Math.sin(i+1.263);
    const x=1.318+dx,z=-1.434+dz;
    g.rod(i%2?ink:0xb38a56,[1.318,.94,-1.434],[x,h,z],.0078);
    g.rod(0xe4d5bd,[x,h,z],[x+dx*.215,h+.043,z+dz*.215],.009,.001);
  }
  g.block('table',0x423f38,1.345,.814,-1.124,.194,.034,.134);
  g.block('plain',0x221f19,1.345,.832,-1.126,.158,.006,.106);
  g.rod(0xb6945c,[1.24,.845,-1.064],[1.494,.832,-1.216],.008);
  g.rod(ink,[1.24,.845,-1.064],[1.19,.848,-1.033],.009,.001);
}

export function threadCourtyard(low:boolean){
  const batch=new VisitBatch(low);
  gate(batch);desk(batch);
  const root=new Group();
  const objects=[batch.bake(),courtyardPlants(low)].map((geometry,i)=>{
    const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.91});
    material.onBeforeCompile=i?orchardFinish:courtyardFinish;
    const mesh=new Mesh(geometry,material);
    mesh.name=i?'thread-white-blossoms':'thread-qiushuangzhai';
    mesh.receiveShadow=true;
    root.add(mesh);
    return mesh;
  });
  return {root,objects,dispose(){for(const m of objects){m.geometry.dispose();m.material.dispose()}}};
}
