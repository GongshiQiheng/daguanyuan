import * as T from 'three';
import {Inlay} from '../repertory/inlay';
import {gardenInk,type GardenInk} from './gardenInk';
import {farmstead,reedBank,snowCover} from './lodgeSnow';
import type {Vec3} from '../data/types';

const pi=Math.PI,tau=2*pi,oak='#67402a',bark='#4b2e22',brass='#c4904c',cane='#b7874a';
const sides=[-1,1];
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const floor=.53;

// The surveyed back wall is at -7.07, rice paper at -7.21 and ceiling at
// 3.07. Line the existing reveals from within; never close the front doors.
function bambooWindows(g:Inlay,compact:boolean){
  const z=-7.004;
  for(const x of [-5.333,0,5.333]){
    for(const h of [1.292,2.944])g.box([x,h,z],[2.924,.085,.141],oak);
    g.box([x,1.248,z+.071],[2.96,.031,.103],cane);
    for(const side of sides)g.box([x+side*1.35,2.107,z],[.093,1.777,.127],oak);
    for(let i=-5;i<=5;i++){
      const wide=(i+2)%4===0||i===0;
      g.box([x+i*.223,2.108,z-.067],[wide?.041:.017,1.603,.029],wide?'#775037':'#956e40');
    }
    for(let j=0;j<7;j++){
      g.box([x,1.454+j*.22,z-.048],[2.685,j===0||j===6?.037:.019,.026],'#86603c');
    }
    // A woven reed blind rolled up under the beam, tied in two places.
    const rows=x===0?8:13;
    g.box([x,2.954-rows*.016,z+.08],[2.757,.032*rows,.027],'#7f5b31');
    for(let j=0;j<rows;j++)g.box([x,2.935-j*.032,z+.097],[2.76,.025,.024],j%3?'#b38852':'#bf9b65');
    for(const s of sides){
      for(const offset of [.37,1.09])g.box([x+s*offset,2.957-rows*.016,z+.111],[.014,.032*rows,.012],bark);
      g.box([x+s*1.09,2.953-rows*.032,z+.154],[.032,.121,.032],oak);
      if(!compact)g.line([[x+s*1.084,2.937,z+.14],[x+s*1.096,2.763,z+.22],[x+s*1.097,2.699,z+.148]],.004,cane);
    }
    g.add(new T.CylinderGeometry(.058,.058,2.85,10),cane,[x,2.943-rows*.032,z+.106],[0,0,pi/2]);
  }
  for(let i=-2;i<=2;i+=1){
    const x=(i+.5)*5.33;
    if(Math.abs(x)>7.3)continue;
    g.box([x,1.765,z],[.112,2.47,.088],oak);
    g.box([x,3.002,-5.002],[.151,.123,4.06],bark);
    g.box([x,2.92,z+.066],[.24,.12,.186],cane);
  }
  for(const y of [.608,2.996])g.box([0,y,-7.011],[15.52,.142,.096],bark);
  g.box([0,2.91,-6.964],[15.52,.025,.038],cane);
}

function stand(g:Inlay,x:number,z:number,w:number,d:number,h:number){
  g.box([x,h-.027,z],[w,.054,d],oak,.009);
  g.box([x,h-.059,z],[w-.042,.014,d-.04],cane);
  g.box([x,h-.1,z],[w-.119,.08,d-.124],bark);
  for(const s of sides){
    const px=x+s*(w*.5-.075);
    for(const t of sides)g.box([px,(h+floor)/2-.035,z+t*(d*.5-.077)],[.054,h-floor-.07,.055],oak);
    g.box([px,floor+.156,z],[.029,.028,d-.1],bark);
  }
  g.box([x,floor+.173,z],[w-.119,.032,.043],oak);
}

function vessel(g:Inlay,p:Vec3,c:string,profile:[number,number][]){
  g.add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),18),c,p);
}

function petals(ink:GardenInk,at:T.Vector3,size:number){
  for(let j=0;j<5;j++){
    const a=j*tau/5;
    ink.blade(j%2?'#c52738':'#eb4952',at,at.clone().add(v(size*Math.sin(a),size*Math.cos(a),.016)),size*.42,.004,a,.65,2);
  }
  ink.stone('#ffc168',at.x,at.y,at.z+.012,.012,.012,.012,.02,5);
}

// One restrained spray against the clay wall. Keep the opposite side free
// for the larger branch which Baoyu brings in during the moving scene.
function plum(g:Inlay,ink:GardenInk,compact:boolean){
  const x=-2.61,z=-6.573;
  stand(g,-2.725,z,1.86,.593,1.195);
  vessel(g,[x,1.195,z],'#739892',[[.081,0],[.087,.04],[.157,.18],[.151,.264],[.058,.347],[.047,.417],[.064,.451],[.043,.451]]);
  for(const [h,r] of [[1.23,.088],[1.47,.144],[1.63,.059]])g.add(new T.TorusGeometry(r,.006,4,20),'#35566a',[x,h,z],[pi/2,0,0]);
  const root=v(x,1.543,z);
  const knots=[root,v(-2.57,1.835,z),v(-2.749,2.061,z+.012),v(-2.95,2.155,z-.023),v(-3.192,2.465,z+.118)];
  for(let i=1;i<knots.length;i++)ink.stalk('#57332a',knots[i-1],knots[i],.03-.004*i,.023-.004*i);
  const tips=[[-2.104,2.053],[-2.526,2.552],[-3.327,2.279],[-3.079,2.787],[-2.161,2.422],[-3.471,2.581]];
  for(const [i,[px,y]] of tips.entries()){
    const a=knots[1+i%4],target=v(px,y,z+.03*i-.06);
    const b=a.clone().lerp(target,.52).add(v(i%2?-.08:.073,.104,.05));
    ink.stalk('#503024',a,b,.013,.009,5);
    ink.stalk('#70402a',b,target,.009,.003,5);
    for(let j=0;j<(compact?3:5);j++){
      const k=(j+.12)/(compact?3:5);
      const p=k<.45?a.clone().lerp(b,k/.45):b.clone().lerp(target,(k-.45)/.55);
      p.y+=j%2?.014:-.013;
      petals(ink,p,ink.between(.023,.048));
    }
  }
  for(let i=0;i<3;i++){
    g.box([-3.236+i*.048,1.211+.044*i,z],[.36,.042,.221],i%2?'#5c6972':'#906638');
    g.box([-3.236+i*.048,1.212+.044*i,z+.109],[.331,.026,.014],'#dfcba5');
  }
}

// Painted ridgelines and a fishing boat on silk. No copied image, text,
// calligrapher or attribution is attached to this decorative scroll.
function scroll(g:Inlay,ink:GardenInk){
  const x=2.378,z=-6.924;
  g.box([x,1.949,z],[.976,1.651,.034],'#536a58');
  g.box([x,1.946,z+.019],[.885,1.417,.01],'#b49c6b');
  g.box([x,1.946,z+.027],[.856,1.376,.009],'#e4d5b2');
  for(const h of [1.109,2.788])g.add(new T.CylinderGeometry(.029,.029,1.123,9),oak,[x,h,z+.019],[0,0,pi/2]);
  for(const i of sides)ink.stalk(bark,v(x,2.976,z),v(x+i*.41,2.79,z),.005,.005,5);
  for(let k=0;k<3;k++){
    const base=2.063-.225*k,front=z+.034+k*.003;
    const points:number[]=[];
    let last=base;
    for(let i=0;i<31;i++){
      const t=i/30;
      const next=base+(.15+.142*Math.cos(12*t+k*4.72)+.043*Math.sin(t*27+k)+ink.between(-.028,.028))*(1-k*.15);
      const left=x-.42+.84*(i-1)/30,right=x-.42+.84*t;
      if(i)points.push(left,base-.042,front,right,base-.042,front,right,next,front,
        left,base-.042,front,right,next,front,left,last,front);
      last=next;
    }
    const strip=new T.BufferGeometry();
    strip.setAttribute('position',new T.Float32BufferAttribute(points,3));strip.computeVertexNormals();
    g.add(strip,['#adaf98','#7b9385','#4e655b'][k]);
  }
  for(let i=0;i<11;i++){
    const u=x+ink.between(-.292,.292);
    g.box([u,ink.between(1.351,1.531),z+.047],[ink.between(.041,.195),.007,.002],'#768c80');
  }
  g.line([[x-.192,1.475,z+.05],[x-.101,1.45,z+.05],[x+.022,1.48,z+.05]],.01,'#493a30');
  g.box([x-.097,1.512,z+.047],[.014,.116,.012],bark);
  g.box([x+.352,2.532,z+.046],[.056,.065,.009],'#ad4435');
}

function hearth(g:Inlay,ink:GardenInk){
  const x=2.84,z=-5.802;
  stand(g,x,z,.839,.711,.939);
  vessel(g,[x,.939,z],'#9f552f',[[.163,0],[.146,.058],[.167,.211],[.199,.224],[.199,.253],[.154,.253],[.144,.194],[.001,.194]]);
  for(let j=0;j<13;j++){
    const a=j*2.4,r=.13*Math.sqrt(j/13);
    ink.stone(j%2?'#e35c20':'#ec922c',x+r*Math.cos(a),1.168,z+r*Math.sin(a),.044,.036,.044,a,5);
  }
  vessel(g,[x,1.193,z],'#394440',[[.099,0],[.148,.048],[.152,.121],[.092,.185],[.098,.208],[.019,.232],[0,.24]]);
  g.line([[x-.101,1.243,z],[x-.177,1.275,z],[x-.237,1.373,z]],.024,'#49524b');
  g.line([[x-.113,1.331,z],[x-.107,1.51,z],[x,1.556,z],[x+.107,1.51,z],[x+.113,1.331,z]],.014,brass);
  g.add(new T.CylinderGeometry(.021,.03,.031,10),brass,[x,1.432,z]);
  for(const [sx,sz] of [[3.561,-5.479],[2.944,-4.759]]){
    stand(g,sx,sz,.5,.484,.953);
    g.box([sx,.973,sz],[.411,.08,.395],'#8e3d2c',.037);
    for(const s of sides)g.box([sx+s*.143,1.014,sz],[.015,.003,.317],brass);
  }
}

function hearthFloor(g:Inlay,compact:boolean){
  // A cool floor around the woven mat. Bake the soft occlusion under
  // stationary seats even when the phone has disabled the sun shadow map.
  const plane=new T.PlaneGeometry(15.62,4.105,compact?56:94,compact?16:24)
    .rotateX(-pi/2).translate(0,.53094,-5).toNonIndexed();
  const pos=plane.attributes.position,colors=new Float32Array(pos.count*3);
  const stone=new T.Color('#918d7e');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const falloff=(u:number,w:number,d:number,h:number)=>Math.exp(-(((x-u)/d)**2+((z-w)/h)**2));
    const shade=.38*falloff(0,-6.68,1.68,.58)+.56*falloff(-2.73,-6.59,1.089,.48)
      +.54*falloff(2.84,-5.8,.649,.532)+.45*falloff(2.944,-4.76,.386,.38)+.46*falloff(3.56,-5.476,.45,.445);
    const k=.952+.041*Math.sin(6.31*x+z*7.66)+.11*Math.cos(11*x-18*z)-shade;
    colors.set([stone.r*k,stone.g*k,stone.b*k],i*3);
  }
  plane.deleteAttribute('uv');
  plane.setAttribute('color',new T.BufferAttribute(colors,3));
  g.parts.push(plane);
}

function room(g:Inlay,ink:GardenInk,compact:boolean){
  bambooWindows(g,compact);
  plum(g,ink,compact);scroll(g,ink);hearth(g,ink);
  hearthFloor(g,compact);reedBank(ink,compact);
  // A low daybed and woven edge below the window. Keep the open central
  // bay and the whole threshold unobstructed for the shared winter cast.
  stand(g,0,-6.65,2.93,.633,.856);
  g.box([0,.897,-6.65],[2.766,.09,.581],'#78836e',.032);
  for(const x of [-1.036,1.036]){
    g.box([x,1.003,-6.638],[.46,.139,.387],'#974935',.044);
    g.box([x,1.002,-6.437],[.421,.022,.016],brass);
  }
  for(const x of [-3.96,-1.57,1.57,3.96]){
    g.box([x,1.803,-7.008],[.072,2.54,.081],oak);
    for(const y of [.693,1.243,2.761])g.box([x,y,-7.006],[.082,.028,.096],cane);
  }
  // Thin cloth and woven bands, below the existing animated contact shadow.
  g.box([0,.531,-5],[5.047,.002,2.91],'#7a4931');
  for(let j=0;j<18;j++)g.box([0,.532,-6.248+.146*j],[4.84,.001,.144],j%3?'#b39769':'#b89e71');
  for(const s of sides){
    for(const [d,w] of [[0,.076],[.069,.021],[.132,.012]]){
      g.box([0,.533,-5+s*(1.336-d)],[4.92,.001,w],'#734831');
      g.box([s*(2.421-d),.533,-5],[w,.001,2.632],'#734831');
    }
    for(let i=-10;i<=10;i++)g.box([i*.214,.534,-5+s*1.242],[.037,.001,.055],'#f0d59f');
  }
}

export function lodgeSetting(id:string,compact:boolean){
  if(id!=='luxuean'&&id!=='daoxiangcun')return null;
  const root=new T.Group(),details=new Inlay(),ink=gardenInk(id==='luxuean'?4905:4901);
  const inside=id==='luxuean';
  if(inside)room(details,ink,compact);
  else farmstead(details,ink,compact);
  const built=details.mesh('lodge-joinery',.725,.045);
  const texture=new T.Mesh(ink.bake(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84}));
  texture.name='lodge-branches';
  root.add(built,texture);
  for(const m of [built,texture]){m.receiveShadow=true;m.castShadow=true}
  if(!inside)root.add(snowCover(compact));
  return {root,dispose(){
    root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});
  }};
}
