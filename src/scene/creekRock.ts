import {DoubleSide,Group,MathUtils,Mesh,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {carvedRockGeometry} from './rockery';
import {gardenInk,type GardenInk} from './gardenInk';
import {weatherRock} from './stonePatina';

const up=new Vector3(0,1,0);
const origin=new Vector3(-1.441,0,.05);
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);

// Chapter 76 only says that the voice comes from behind a rock outside
// the rail. The forked peak, wind holes and low, wet ledges are staging.
// Carve at three times life size to bring the same weathering used for
// the main rock garden down to centimetres on this single upright stone.
function limestone(){
  const shape=carvedRockGeometry({
    pitch:.0935,
    stone:[
      [-.16,.206,.142,1.368,.882,.714,-.08],
      [.076,1.237,.014,1.119,1.337,.687,.113],
      [-.59,1.549,.081,.824,1.019,.492,.224,.051],
      [.491,2.912,-.011,.695,1.899,.621,-.013,.037],
      [-.241,2.494,.026,.823,.681,.609,-.376],
      [-.811,3.173,.131,.514,1.091,.478,.102],
      [-.627,4.044,.036,.686,.704,.593,.332],
      [.179,4.391,.084,.957,.862,.614,-.181,.042],
      [.804,4.446,.103,.432,.69,.431,-.229],
      [.265,5.065,.159,.502,.702,.37,-.312],
      [-.52,5.08,-.069,.346,.469,.297,-.48],
      [-.961,.594,.544,.569,.568,.361,.081],
      [.656,.395,.536,.599,.549,.365,.45],
    ],
    carve:[
      // Keep the right face solid where the listener waits to emerge.
      [-.428,3.269,.038,.356,.593,1.52,.241],
      [-.196,1.465,.146,.277,.394,1.456,-.349],
      [-.857,2.297,-.117,.421,.263,1.243,-.443],
      [-.526,4.593,.291,.218,.203,1.245,-.526],
      [.237,4.512,.691,.566,.336,.369,-.723],
      [.729,3.406,.719,.503,.527,.441,.225],
      [.508,1.589,.703,.244,.58,.295,.423],
      [-1.216,1.162,.54,.514,.366,.414,-.491],
      [-.27,.67,.802,.401,.265,.298],
      [.016,5.367,-.316,.153,.494,.442,.285],
    ],
  });
  shape.scale(1/3,1/3,1/3).translate(...origin.toArray());
  // The shoulder hides the approaching hands. Tuck the foot back so
  // Daiyu's embroidered hem clears it as she turns towards the voice.
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+.085*MathUtils.smoothstep(p.getY(i),.27,.922));
  shape.computeVertexNormals();shape.computeBoundingBox();shape.computeBoundingSphere();
  const skin=new MeshStandardMaterial({name:'creek-limestone',vertexColors:true,color:'#aca99c',side:DoubleSide,roughness:.94});
  weatherRock(skin);
  const rock=new Mesh(shape,skin);
  rock.castShadow=true;rock.receiveShadow=true;
  rock.name='creek-pierced-rock';
  return rock;
}

// Each arching frond grows from a fissure on the finished rock mesh.
function fern(g:GardenInk,root:Vector3,size:number){
  const {between,petal,stalk}=g;
  for(let i=0;i<6;i++){
    const length=size*between(.58,1.19),angle=between(.125,.66)+i*.451;
    const axis=v(Math.cos(angle),0,Math.sin(angle));
    const across=axis.clone().cross(up).normalize();
    const rise=between(.841,1.334),bend=between(.947,1.641);
    let p=root;
    for(let j=1;j<=8;j++){
      const t=j/8;
      const q=root.clone().addScaledVector(axis,length*t).addScaledVector(up,length*t*(rise-bend*t));
      stalk('#658057',p,q,.0031-.0019*t,.0028-.0019*t,4);
      if(j>1)for(const side of [-1,1]){
        const reach=length*(.173-.13*t);
        const tip=q.clone().addScaledVector(across,reach*side).addScaledVector(axis,.098*length);
        tip.y+=reach*(.55-.73*t);
        petal(j%3?'#80a157':'#a8ae69',q,tip,up,reach*.271,.004,0);
      }
      p=q;
    }
  }
}

function sedge(g:GardenInk,root:Vector3,size:number,bloom:boolean){
  const {between,blade,stalk}=g;
  for(let i=0;i<15;i++){
    const angle=2.4*i+between(-.11,.16),r=between(.249,.659)*size;
    const axis=v(Math.cos(angle),0,Math.sin(angle));
    const p=root.clone().addScaledVector(axis,.062*size);
    const tip=p.clone().addScaledVector(axis,r).addScaledVector(up,(size-r)*between(.38,1.13));
    blade(i%4===0?'#b8ac6b':i%3?'#75964d':'#527d62',p,tip,between(.012,.031)*size,
      between(.112,.237)*size,between(-.731,.791),.22);
  }
  if(!bloom)return;
  for(let j=0;j<3;j++){
    const axis=v(between(-.8,.7),0,between(.05,.5));
    const length=size*between(.866,1.373);
    const head=root.clone().addScaledVector(axis,length*.594).addScaledVector(up,length);
    stalk('#a1935e',root,head,.0033,.0016,5);
    for(let i=0;i<11;i++){
      const t=i/10;
      const a=head.clone().addScaledVector(axis,.127*length*t).addScaledVector(up,.12*length*t);
      const tip=a.clone().addScaledVector(axis,.153*size).addScaledVector(up,.131*length);
      tip.x+=.047*size*Math.sin(2.4*i);tip.z+=.037*size*Math.cos(2.4*i);
      blade(i%2?'#c5af84':'#e9dabc',a,tip,.009*size,.013,2.41*i,.61,2);
    }
  }
}

export function creekRock(garden:boolean){
  const root=new Group(),rock=limestone();
  const ink=gardenInk(76001);
  // The west edge of the garden path is a raised sill. The corresponding
  // playhouse is a single level with an existing boulder on the far bank.
  const sill=garden?.195:.003;
  const ray=new Raycaster();
  for(const [x,y,size] of [[-1.757,.438,.28],[-1.297,.762,.173],[-1.581,1.297,.137]]){
    ray.set(v(x,y,.75),v(0,0,-1));
    const hit=ray.intersectObject(rock,false)[0];
    if(hit)fern(ink,hit.point.add(v(0,0,-.014)),size);
  }
  for(const [x,z,r] of [[-2.026,.097,.156],[-1.832,.313,.137],[-1.638,.337,.085],
    [-1.446,.344,.078],[-1.318,.316,.11],[-1.244,.247,.059]]){
    const floor=x< -1.36?sill:garden&&z>.28?.069:0;
    ink.stone('#8f987b',x,floor+.025,z,r,.8*r,r*.78,ink.between(0,3),10);
    for(let j=0;j<5;j++){
      const a=2.39*j;
      const d=ink.between(.022,.045);
      ink.stone('#727963',x+r*1.04*Math.cos(a),floor+.002,z+r*.82*Math.sin(a),d,d*.74,d*.8,2.3*j,7);
    }
  }
  sedge(ink,v(-1.932,sill-.018,.184),.433,true);
  sedge(ink,v(-1.732,sill-.018,.381),.298,false);
  sedge(ink,v(-1.443,sill-.018,.361),.228,true);
  sedge(ink,v(-1.241,-.012,.207),.236,false);
  const leaves=new Mesh(ink.bake(),new MeshStandardMaterial({side:DoubleSide,roughness:.924,vertexColors:true}));
  leaves.name='creek-sedge-and-ferns';leaves.receiveShadow=true;
  root.add(rock,leaves);
  return {root,rock,leaves,dispose(){
    for(const m of [rock,leaves]){m.geometry.dispose();m.material.dispose()}
  }};
}
