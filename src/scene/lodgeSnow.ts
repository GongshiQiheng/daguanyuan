import * as T from 'three';
import type {Inlay} from '../repertory/inlay';
import {gardenInk,type GardenInk} from './gardenInk';

const pi=Math.PI;
const ice='#dce7e6',slate='#7e9298',wood='#693e24',straw='#bc935a';
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const fade=(x:number)=>T.MathUtils.smoothstep(x,0,1);

// A swept path curves out from the door round the raised beds. The wash is
// kept within 4 mm of the original yard, under the character contact shadow.
export function snowCover(compact:boolean){
  const g=new T.PlaneGeometry(20,13,compact?58:102,compact?39:69).rotateX(-pi/2).translate(2,0,3);
  const {position,uv}=g.attributes;
  const color=new T.Color(),clean=new T.Color('#e1ebee'),shade=new T.Color('#a6bbcc'),worn=new T.Color('#89938e');
  const rgb:number[]=[],{rand}=gardenInk(49013);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),u=Math.max(0,Math.min(1,(z+2.33)/4));
    const route=6.07*Math.sin(u*pi*.5)+.11*Math.sin(z*2);
    const ripples=.09*Math.sin(x*4.3+z*2.5)+.086*Math.cos(x*2.27-z*4.85);
    const track=1-fade((Math.abs(x-route)+ripples-.43)/1.07);
    const hem=1-fade((z+3.08)/2.65);
    const shadeAmount=.21+.157*Math.sin(.85*x+z)+.09*Math.cos(x*2.1-z*1.3)+.48*hem;
    const faded=fade(Math.min(x+8,12-x,z+3.5,9.5-z)/1.3);
    const flecks=.916+.105*rand()+.29*ripples;
    color.copy(clean).lerp(shade,Math.max(.03,shadeAmount)).lerp(worn,(.14+.23*rand())*track);
    rgb.push(color.r*flecks,color.g*flecks,color.b*flecks,faded);
    position.setY(i,.0817+.00071*rand());uv.setXY(i,x*.31,z*.34);
  }
  g.computeVertexNormals();g.setAttribute('color',new T.Float32BufferAttribute(rgb,4));
  // Fine crystals catch the light over the larger, wind-swept tonal bands.
  const pixels=new Uint8Array(96*96*4);
  for(let i=0;i<pixels.length;i+=4){
    const n=184+Math.floor(71*rand());
    pixels.set([n,n,n,255],i);
  }
  const map=new T.DataTexture(pixels,96,96);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({map,roughness:.89,vertexColors:true,transparent:true,depthWrite:false});
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.name='swept-yard';m.renderOrder=-3;
  return m;
}

function reeds(g:GardenInk,x:number,z:number,height:number,compact:boolean){
  const {between:b,blade,stalk}=g;
  for(let j=0;j<(compact?6:12);j++){
    const a=j*2.4,r=b(.082,.31),h=b(.25,.78)*height;
    const root=v(x+b(-.209,.209),.087,z+b(-.117,.117));
    const tip=root.clone().add(v(r*Math.cos(a),h,r*Math.sin(a)));
    blade(j%2?'#938249':'#b3a779',root,tip,.027,.17,.21,.45,3);
    if(j%3)continue;
    const head=root.clone().add(v(b(-.11,.11),height*b(.79,1.09),b(-.12,.12)));
    stalk('#826441',root,head,.009,.003,4);
    for(let i=0;i<8;i++){
      const p=head.clone().add(v(-.014*i,.026*i,0));
      blade(i%2?'#c6aa7a':'#e5d4ad',p,p.clone().add(v(-.091+.037*(i%2),.089,.047*Math.sin(i))),.019,.014,i*.59,.71,2);
    }
  }
}

// The reed-fringed lodge in chapter 49. Follow the bank just outside
// the covered terrace, leaving the stairs and the path in front clear.
export function reedBank(g:GardenInk,compact:boolean){
  for(const sign of [-1,1])for(const [x,z,h] of [[3.93,.072,.96],[4.32,.31,1.48],[4.83,-.21,1.18],
    [5.66,.07,1.45],[6.162,.287,1.132],[6.83,-.203,1.57],[7.22,.267,.715]]){
    reeds(g,x*sign,z,h,compact);
    g.stone('#c2d3d5',x*sign,.103,z,.448,.131,.359,.133,6);
  }
}

function drifts(g:GardenInk,compact:boolean){
  const {between:b,stone,stalk,blade}=g;
  // The three planted furrows remain visible under irregular mounds.
  for(const row of [2,5,8]){
    for(let x=compact?-2.31:-6.82;x<3.49;x+=b(.49,.673)){
      if(Math.abs(x)<1.87&&row>2)continue;
      stone('#c8d9dd',x,.195,row,.581,.171,.965,b(-.05,.05),compact?6:8);
      stone(ice,x,.326,row+b(-.135,.135),b(.41,.695),b(.129,.229),b(.47,.723),b(-.2,.2),compact?6:8);
      for(let i=0;i<3;i++){
        const p=v(x+b(-.34,.34),.276,row+b(-.35,.35));
        blade('#8e7d4c',p,p.clone().add(v(b(-.14,.14),b(.186,.368),b(-.094,.094))),.024,.079,.37,.57,3);
      }
    }
  }
  // Dried stems and a low tied hurdle on either side of the walking corridor.
  for(const [x,z,dx,dz,n] of [[3.654,1.307,.021,.588,7],[8.954,-2.36,.18,.623,7]]){
    let last=v(x,0,z);
    for(let i=0;i<n;i++){
      const p=v(x+i*dx,.077,z+i*dz),h=b(.522,.661);
      const top=p.clone().add(v(b(-.048,.048),h,b(-.076,.076)));
      stalk(wood,p,top,.027,.021,7);
      stone(ice,top.x,top.y,top.z,.05,.031,.051,.21,5);
      stone(i%3?ice:'#adbec3',p.x,.105,p.z,b(.18,.31),b(.086,.182),.452,.3,6);
      if(i){
        for(const y of [.197,.414]){
          const start=last.clone().add(v(.032,y,0)),end=p.clone().add(v(.03,y,0));
          stalk(straw,start,end,.018,.018,6);
          if(y>.4)stalk(ice,start.add(v(0,.023,0)),end.add(v(0,.023,0)),.012,.011,5);
        }
        stalk('#94683f',last.clone().add(v(.012,.109,0)),p.clone().add(v(.018,.419,0)),.012,.012,5);
      }
      if(i%2===0)reeds(g,p.x-.219,p.z,b(.541,1.069),compact);
      last=p;
    }
  }
  for(const [x,z] of [[-.97,.727],[2.06,.632],[7.93,-1.261],[8.486,-.55],[10.31,2.97],[3.823,5.93]]){
    reeds(g,x,z,b(.475,1.14),compact);
    stone(ice,x,.092,z,.27,.096,.344,.03,6);
  }
}

function eaves(g:Inlay,ink:GardenInk,compact:boolean){
  const {between:b,stone,stalk}=ink;
  g.box([0,3.509,-2.838],[14.472,.138,.189],wood);
  for(let j=-8;j<=8;j++){
    const x=.801*j;
    stalk(wood,v(x,3.40,-3.713),v(x,3.546,-2.795),.067,.053,6);
  }
  for(let j=-18;j<=18;j++){
    const x=j*.391;
    const h=b(.099,.192);
    stone('#d1e0e3',x,3.702,-2.773,.441,h,.216,b(-.16,.16),compact?6:8);
    if(j%3===0){
      const start=v(x,3.689,-2.674);
      stalk('#b6cfd9',start,start.clone().add(v(0,-b(.142,.353),.002)),.032,.003,6);
    }
    for(let k=0;k<(compact?2:5);k++){
      const px=x+.073*k;
      stalk(k%2?straw:'#986a3d',v(px,3.618,-2.868),v(px+.042,3.53-b(.028,.124),-2.718),.019,.015,4);
    }
  }
  for(const side of [-1,1]){
    const x=side*4.31;
    for(let i=0;i<10;i++)g.box([x,3.09-.037*i,-3.513],[2.77,.032,.049],i%2?'#9c723e':'#b78b4b');
    g.add(new T.CylinderGeometry(.066,.066,2.955,10),wood,[x,2.748,-3.503],[0,0,pi/2]);
    for(const s of [-1,1])g.box([x+s*.956,2.95,-3.465],[.026,.513,.035],'#503521');
    for(const px of [2.16,6.459]){
      stone('#b7cacc',side*px,.093,-2.992,.33,.118,.278,.058,7);
      stone(ice,side*(px+.11),.168,-3.097,.417,.118,.222,.01,6);
    }
  }
  // Peeking into the central bay should reveal a second layer of timber
  // rather than a blank wall behind the entrance.
  for(let i=-5;i<=5;i++)g.box([i*.291,1.761,-9.61],[.037,2.394,.042],wood);
  for(let j=0;j<6;j++)g.box([0,1.141+j*.319,-9.566],[3.104,.036,.047],wood);
  g.box([0,1.754,-9.655],[3.012,2.355,.039],'#d7b780');
  // Rolled blinds at the lintel and irregular straw on the broad roof face.
  for(let i=-19;i<=19;i++){
    const x=i*.367;
    if(i%3!==0){
      stalk('#b1ab88',v(x,4.524,-4.157),v(x+.077,3.816,-2.801),.012,.021,4);
    }
  }
}

function farmersTools(g:Inlay,ink:GardenInk,compact:boolean){
  // A collecting basket and a leaning broom, set just off the stone step.
  const x=2.963,z=-2.387;
  g.add(new T.LatheGeometry([[.19,0],[.226,.072],[.286,.364],[.261,.366],[.193,.081],[.001,.069]]
    .map(([r,y])=>new T.Vector2(r,y)),20),'#926339',[x,.081,z]);
  for(let i=0;i<9;i++){
    g.add(new T.TorusGeometry(.214+i*.009,.009,4,18),straw,[x,.15+i*.037,z],[pi/2,0,0]);
  }
  const {stalk,stone,between:b}=ink;
  const base=v(x+.325,.1,z-.044),knee=base.clone().add(v(-.085,.549,-.39)),tip=v(x-.378,1.647,-3.807);
  stalk(wood,knee,tip,.025,.019,7);
  for(let i=0;i<21;i++)stalk(i%3?'#a2703b':'#c99a4f',knee,base.clone().add(v(b(-.157,.17),0,b(-.033,.034))),.018,.013,4);
  for(const s of [-1,1])stone(ice,x+s*.199,.103,z+.079,.23,.119,.277,.1,6);
  for(let k=0;k<14;k++)stone(slate,x-.052+k*.043,.084,z+b(.322,.63),.026,.012,.022,.237,5);
  // Bare plum branches carry small pockets of snow, never a solid canopy.
  const path=[v(9.76,.066,-2.01),v(9.474,.747,-1.923),v(9.54,1.473,-1.906),v(9.002,2.165,-1.78),v(8.671,2.791,-1.56)];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],p=path[i];stalk('#50382d',a,p,.152-.025*i,.134-.024*i,8);
    for(let j=0;j<3;j++){
      const side=(i+j)%2?1:-1;
      const elbow=p.clone().add(v(b(.278,.619)*side,b(.154,.658),b(-.47,.348)));
      const end=elbow.clone().add(v(b(.478,.953)*side,b(.097,.46),b(-.251,.486)));
      stalk('#60402d',p,elbow,.046,.026,6);
      stalk('#73503a',elbow,end,.029,.009,6);
      if(j!==0){
        const q=elbow.clone().lerp(end,.369);
        stone(ice,q.x,q.y+.041,q.z,.192,.047,.069,.147,6);
      }
      for(let k=0;k<(compact?3:7);k++){
        const fork=elbow.clone().lerp(end,k/(compact?3:7));
        const tip=fork.clone().add(v(b(-.202,.176),b(.13,.464),b(-.123,.206)));
        stalk('#533426',fork,tip,.009,.003,4);
        if(k%2===0)stone('#b62a3b',tip.x,tip.y,tip.z,.03,.031,.023,.42,5);
      }
    }
  }
  stone('#bdcfd5',9.672,.126,-1.965,.634,.358,.664,.642,8);
}

export function farmstead(g:Inlay,ink:GardenInk,compact:boolean){
  drifts(ink,compact);
  eaves(g,ink,compact);
  farmersTools(g,ink,compact);
}
