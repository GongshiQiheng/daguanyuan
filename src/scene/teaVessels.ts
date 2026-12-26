import * as T from 'three';
import {Inlay} from '../repertory/inlay';
import type {Vec3} from '../data/types';
import {lampCenter} from './teaLight';
export {lampCenter};

// Interpretive close-ups for the reviewed beats. All dimensions are stage
// metres. The two services are brought forward to fit the single fixed view.
const pi=Math.PI,tau=2*pi,sides=[-1,1];
const gold='#e9bb68',brass='#bd873c',lacquer='#86291c',rosewood='#49261a';
const ivory='#f4edcf',jade='#9fc5af',blue='#214b75',iron='#293537';
const brewX=-.227;

class Ware extends Inlay {
  turn(p:Vec3,c:string,profile:[number,number][],n=22){
    this.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),c,p);
  }
  band(p:Vec3,r:number,h:number,c:string,n=20){
    this.turn(p,c,[[r,-h/2],[r,h/2]],n);
  }
  disc(p:Vec3,r:number,h:number,c:string,n=20){
    this.add(new T.CylinderGeometry(r,r,h,n),c,p);
  }
  bud(p:Vec3,scale:Vec3,c:string,roll=0){
    this.add(new T.SphereGeometry(1,8,5).scale(...scale),c,p,[0,0,roll]);
  }
}

// Blend small radial contact shadows on the ground, and beneath objects on
// each tabletop. Per-vertex opacity avoids textures and shadow-map refreshes.
export class Contacts {
  points:number[]=[];
  tones:number[]=[];
  add(x:number,y:number,z:number,w:number,d:number,alpha:number){
    const tone=new T.Color('#230f08');
    for(let i=0;i<18;i++){
      this.points.push(x,y,z);this.tones.push(...tone.toArray(),alpha);
      for(const j of [i+1,i]){
        const a=j*tau/18;
        this.points.push(x+w*Math.cos(a),y,z+d*Math.sin(a));this.tones.push(...tone.toArray(),0);
      }
    }
  }
  mesh(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.tones,4));
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
    m.name='tea-contact';m.renderOrder=1;
    return m;
  }
}

function table(wood:Ware,shade:Contacts,x:number,z:number,w:number,d:number,h:number,bamboo=false){
  const a=w/2-.052,b=d/2-.052,grain=bamboo?'#af753b':'#733b21',rim=bamboo?'#cd9444':rosewood;
  const shadows=bamboo?.009:.005;
  shade.add(x,shadows,z,w*.78,d*.93,.44);
  wood.box([x,h-.022,z],[w,.044,d],rim,.009);
  wood.box([x,h-.004,z],[w-.034,.01,d-.034],grain);
  if(bamboo){
    for(let i=-4;i<=4;i++)wood.box([x,h+.0016,z+i*.041],[w-.041,.001,.0025],'#865028');
  }else{
    for(const s of sides){
      wood.box([x,h+.002,z+s*(d/2-.032)],[w-.06,.001,.0035],brass);
      wood.box([x+s*(w/2-.032),h+.002,z],[.0035,.001,d-.06],brass);
    }
  }
  for(const s of sides){
    const p=x+s*a,q=z+s*b;
    wood.box([x,h-.077,q],[a*2,.073,.026],grain);
    wood.box([p,h-.077,z],[.026,.073,b*2],grain);
    wood.box([p,.166,z],[.024,.029,b*2],rim);
    wood.box([x,h-.106,q+s*.016],[a*2,.008,.008],bamboo?'#f2bf72':brass);
    for(const k of sides){
      const corner=z+k*b;
      if(bamboo){
        // The mobile deck is 5 mm lower. Bury the ends of the bamboo
        // slightly so both wood surfaces meet the legs at either LOD.
        wood.disc([p,h/2-.024,corner],.022,h-.04,grain,10);
        for(const y of [.072,.182,.41,h-.125,h-.06]){
          wood.disc([p,y,corner],.025,.013,y>h-.16?'#67462c':'#ce9656',10);
        }
      }else{
        wood.box([p,(h-.044)/2,corner],[.041,h-.044,.041],rim);
        wood.box([p,.014,corner],[.052,.028,.052],grain);
        wood.box([p,.039,corner],[.044,.006,.044],brass);
        wood.box([p-s*.048,h-.128,corner],[.126,.023,.025],grain,0,s*.75);
      }
      shade.add(p,shadows+.001,corner,.082,.066,.74);
    }
  }
  wood.box([x,.192,z],[2*a,.033,.025],rim);
}

function teaBowl(item:Ware,shade:Contacts,x:number,y:number,z:number,r:number,c:string){
  shade.add(x,y-.001,z,r*1.26,r,.57);
  item.turn([x,y,z],c,[[r*.49,0],[r*.49,.011],[r*.8,.022],[r,.059],[r*.92,.059],[r*.73,.029],[.001,.014]],16);
  item.band([x,y+.052,z],r*.985,.005,gold,16);
  item.disc([x,y+.041,z],r*.846,.002,'#99602a',16);
}

function kettle(item:Ware,x:number,y:number,z:number,tea:boolean){
  const c=tea?iron:'#f6e8bc',edge=tea?brass:blue,s=tea?-1:1;
  item.turn([x,y,z],c,[[.051,0],[.078,.015],[.087,.058],[.077,.105],[.048,.13],[.046,.147],[.055,.151],[0,.17]]);
  item.band([x,y+.147,z],.049,.006,edge);
  item.bud([x,y+.171,z],[.018,.014,.018],edge);
  item.line([[x+s*.068,y+.044,z],[x+s*.111,y+.073,z],[x+s*.126,y+.116,z],[x+s*.158,y+.139,z]],.013,c);
  item.line([[x+s*.149,y+.133,z],[x+s*.161,y+.141,z]],.014,edge);
  if(tea){
    item.line([[x-.074,y+.105,z],[x-.089,y+.214,z],[x,y+.26,z],[x+.089,y+.214,z],[x+.074,y+.105,z]],.008,brass);
    item.line([[x-.057,y+.245,z],[x,y+.262,z],[x+.057,y+.245,z]],.01,'#804329');
  }else{
    item.line([[x-.047,y+.112,z],[x-.116,y+.152,z],[x-.123,y+.082,z],[x-.074,y+.039,z]],.01,c);
    for(let i=-1;i<=1;i++){
      const px=x+i*.035,pz=z+.086-.007*Math.abs(i);
      item.bud([px,y+.062,pz],[.012,.023,.005],blue,i*-.46);
    }
  }
}

// Chapter 38 separates the tea whisk and bowls from the wine service.
function services(wood:Ware,item:Ware,shade:Contacts){
  const y=.741;
  for(const side of sides)table(wood,shade,side*.35,.84,.618,.43,y-.004,true);
  shade.add(brewX,y-.001,.8,.157,.119,.68);
  item.turn([brewX,y,.8],'#a4552b',[[.089,0],[.09,.022],[.08,.031],[.097,.12],[.103,.128],[.001,.128]]);
  item.band([brewX,y+.119,.8],.1,.009,brass);
  for(let j=-1;j<=1;j++){
    const z=.886-Math.abs(j)*.009;
    item.bud([brewX+j*.04,y+.062,z],[.013,.023,.007],'#552515');
    item.bud([brewX+j*.04,y+.059,z+.004],[.008,.016,.006],'#fc8b32');
  }
  kettle(item,brewX,y+.128,.8,true);
  teaBowl(item,shade,-.35,y,.949,.076,jade);
  teaBowl(item,shade,-.537,y,.963,.054,ivory);
  const x=-.522,z=.733;
  item.disc([x,y+.056,z],.014,.112,'#dfb252',10);
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    item.line([[x+.011*Math.cos(a),y+.099,z+.011*Math.sin(a)],
      [x+.04*Math.cos(a),y+.161,z+.04*Math.sin(a)],
      [x+.034*Math.cos(a),y+.191,z+.034*Math.sin(a)]],.0025,'#f1cd83');
  }
  item.disc([x,y+.104,z],.016,.013,rosewood,12);
  shade.add(.383,y-.001,.791,.16,.119,.61);
  item.turn([.383,y,.791],'#8e6042',[[.081,0],[.097,.02],[.109,.085],[.102,.087],[.094,.041],[.001,.034]]);
  item.band([.383,y+.079,.791],.109,.008,gold);
  kettle(item,.383,y+.039,.791,false);
  for(const x of [.155,.284,.413])teaBowl(item,shade,x,y,.964,.048,ivory);
  for(const x of [.111,.13,.536,.555]){
    wood.box([x,y+.007,.85],[.008,.009,.284],lacquer);
    wood.box([x,y+.007,.965],[.009,.01,.043],gold);
  }
}

// A lobed lacquer tray with a separate polychrome covered cup. Neither
// the enamel design nor this placement implies a specific historical ware.
function cupService(wood:Ware,item:Ware,shade:Contacts){
  table(wood,shade,0,.56,.475,.36,.72);
  shade.add(0,.723,.56,.215,.15,.62);
  const tray=new T.LatheGeometry([[.001,.724],[.091,.724],[.134,.74],[.14,.755],[.133,.757],[.121,.745],[.001,.739]]
    .map(([r,h])=>new T.Vector2(r,h)),48);
  const pos=tray.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),r=1-.123*Math.cos(4*Math.atan2(x,z));
    pos.setXYZ(i,x*r*1.28,pos.getY(i),z*r);
  }
  tray.computeVertexNormals();item.add(tray,lacquer,[0,0,.56]);
  const path:Vec3[]=[];
  for(let i=0;i<=48;i++){
    const a=i*tau/48,r=.136*(1-.123*Math.cos(a*4));
    path.push([Math.sin(a)*r*1.28,.756,.56+Math.cos(a)*r]);
  }
  item.line(path,.0029,gold);
  for(const s of sides){
    item.line([[s*.07,.744,.622],[s*.107,.747,.634],[s*.136,.749,.596],[s*.114,.747,.572],[s*.099,.745,.59],[s*.118,.747,.603]],.003,gold);
  }
  item.turn([0,.74,.56],ivory,[[.039,0],[.039,.014],[.061,.031],[.074,.072],[.079,.099],[.076,.104],[.069,.101],[.055,.045],[.001,.022]],32);
  item.band([0,.834,.56],.079,.004,blue,32);
  item.band([0,.766,.56],.056,.003,blue,32);
  item.turn([0,.838,.56],ivory,[[.001,0],[.071,0],[.071,.007],[.057,.019],[.022,.031],[.018,.042],[.026,.051],[.001,.053]],28);
  item.band([0,.85,.56],.067,.005,blue,28);
  item.band([0,.889,.56],.026,.004,brass);
  for(const k of [-1,0,1]){
    const x=k*.044,z=.632-Math.abs(k)*.014;
    item.bud([x+.008,.789,z-.002],[.007,.016,.005],'#297761',-.91);
    item.bud([x-.009,.791,z-.002],[.005,.014,.005],'#488854',1.09);
    for(let j=0;j<5;j++){
      const a=j*tau/5;
      item.bud([x+.009*Math.cos(a),.81+.009*Math.sin(a),z],[.006,.006,.005],k?'#3378a6':'#c7442c');
    }
    item.bud([x,.81,z+.002],[.006,.006,.006],gold);
  }
}

// Chapter 37 gives the lamplit consultation. The sheet is deliberately
// blank so the garden view never supplies invented text or handwriting.
function writing(wood:Ware,item:Ware,shade:Contacts){
  table(wood,shade,0,.747,1.087,.5,.747);
  const [x,y,z]=lampCenter;
  shade.add(x,.75,z,.144,.128,.71);
  item.disc([x,.767,z],.108,.034,rosewood,8);
  item.disc([x,.785,z],.096,.009,gold,8);
  item.disc([x,.808,z],.076,.04,lacquer,8);
  for(const h of [y-.11,y+.11]){
    item.disc([x,h,z],.104,.024,rosewood,8);
    item.disc([x,h+.007,z],.106,.006,brass,8);
  }
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    item.disc([x+.088*Math.sin(a),y,z+.088*Math.cos(a)],.006,.212,rosewood,7);
  }
  item.turn([x,1.062,z],lacquer,[[.097,0],[.059,.026],[.043,.04],[0,.04]],8);
  item.ring([x,1.131,z],.035,.004,brass);
  item.bud([x,1.102,z],[.019,.012,.019],gold);
  const ink='#243038';
  shade.add(.305,.751,.693,.115,.13,.65);
  item.box([.305,.768,.693],[.14,.034,.188],ink,.012);
  item.box([.305,.786,.695],[.115,.002,.145],'#43484a',.001);
  item.bud([.305,.789,.677],[.049,.004,.051],'#11161b');
  item.box([.307,.796,.739],[.082,.016,.027],'#1c2229',.003);
  item.box([.272,.796,.739],[.005,.017,.028],gold);
  // A shorter sheet below the top one, faint ruling at the edges only.
  item.box([.03,.752,.704],[.347,.003,.278],'#d4b77d');
  item.box([.044,.756,.713],[.347,.004,.269],'#fff0c4');
  for(const s of sides)item.box([.044+s*.155,.759,.713],[.002,.001,.247],'#cf8959');
  item.box([.04,.764,.599],[.241,.012,.027],'#629584',.004);
  for(const k of [-1,0,1])item.bud([.171+k*.028,.766,.898],[.024,.017+.01*Math.abs(k),.026],jade);
  item.line([[-.149,.771,.895],[.249,.781,.895]],.008,'#db9c59');
  item.line([[-.172,.77,.895],[-.122,.772,.895]],.009,ink);
  item.line([[.24,.781,.895],[.273,.782,.895]],.011,brass);
  item.bud([.295,.783,.895],[.034,.011,.011],'#503127');
  item.add(new T.ConeGeometry(.011,.041,9),ink,[.337,.784,.895],[0,0,-pi/2]);
}

function steam(){
  // Thin curved veils above the two heated vessels. No extra animation
  // clock or render invalidations: dragging back reconstructs the same curl.
  const points:number[]=[],rgba:number[]=[],index:number[]=[],n=19;
  for(let i=0;i<5;i++)for(let j=0;j<=n;j++){
    const u=j/n;
    for(const side of [-1,0,1]){
      const k=points.length/3;points.push(0,0,0);
      rgba.push(.96,.91,.81,side?0:.31*Math.sin(pi*u)**.72);
      if(j&&side!==-1)index.push(k-4,k-3,k,k-4,k,k-1);
    }
  }
  const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(points,3);
  pos.setUsage(T.DynamicDrawUsage);g.setIndex(index);g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
  m.name='tea-vapour';m.renderOrder=2;
  g.boundingSphere=new T.Sphere(new T.Vector3(0,1.21,.8),.85);
  let previous=-1;
  const update=(t:number)=>{
    if(previous===t)return;
    previous=t;
    let k=0;
    for(let i=0;i<5;i++)for(let j=0;j<=n;j++){
      const u=j/n,w=.008+.019*u,v=pi*2*(u-t*1.51)+i*2.24;
      const x=(i<3?brewX:.383)+.029*Math.sin(i*2.42)+u*(.042*Math.sin(v)-.046*u);
      const y=(i<3?1.026:.929)+u*(.255+i%3*.05);
      const z=.799+.021*Math.cos(v+i);
      for(const side of [-1,0,1])pos.setXYZ(k++,x+w*side,y,z);
    }
    pos.needsUpdate=true;
  };
  update(0);
  return {mesh:m,update};
}

export function teaSetting(placeId:string){
  const art=placeId==='ouxiangxie'?services:placeId==='longcuian'?cupService:placeId==='hengwuyuan'?writing:null;
  if(!art)return null;
  const root=new T.Group(),wood=new Ware(),item=new Ware(),shade=new Contacts();
  art(wood,item,shade);
  const table=wood.mesh('tea-joinery',.65,.025),vessels=item.mesh('tea-vessels',.34,.109);
  table.receiveShadow=true;vessels.receiveShadow=true;
  root.name='court-tea-'+placeId;
  root.add(table,vessels,shade.mesh());
  const vapour=art===services?steam():null;
  if(vapour)root.add(vapour.mesh);
  if(art===writing){
    const shade=new T.Mesh(new T.CylinderGeometry(.088,.088,.203,8),new T.MeshBasicMaterial({color:'#ffca79',toneMapped:false}));
    shade.name='silk-lantern';shade.position.fromArray(lampCenter);root.add(shade);
  }
  const dispose=()=>{
    root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}});
  };
  return {root,update:vapour?.update,dispose};
}
