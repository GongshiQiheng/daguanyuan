import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Cabinet,dark,entranceSteps,gilt,gold,portal,rim,sides,wood} from './estateWood';
import {riverScreen} from './estatePaper';
import {Contacts,teaSetting} from './teaVessels';

// These furnishings are an interpretation for the interactive visit. They
// carry no inscription, owner, or claim about the contents of the novel.
const floor=.59;

function screen(g:Cabinet,shade:Contacts,map:T.DataTexture){
 const leaves:T.BufferGeometry[]=[];
 const w=.812,h=1.988,t=.058;
 const angle=.17;
 for(let i=0;i<6;i++){
   const x=w*Math.cos(angle)*(i-2.5),z=1.032,y=floor+1.383;
   const fold=i%2?angle:-angle;
   const start=g.parts.length;
   g.box([0,0,0],[w,h+.348,.091],dark);
   g.frame(0,0,.048,w,h+.13,t,.024,wood);
   g.frame(0,0,.066,w-.084,h+.04,.014,.012,gold);
   for(const s of sides){
     g.box([0,s*(h/2+.139),.048],[w-.041,.077,.024],rim);
     g.box([0,s*(h/2+.136),.069],[.113,.051,.019],gold);
     for(const u of sides)g.box([s*(w/2-.012),u*.832,.028],[.027,.13,.067],gold);
     g.box([s*.326,-1.265,.006],[.073,.238,.144],wood);
     g.box([s*.326,-1.356,.006],[.142,.054,.31],dark);
     shade.add(x+s*.321,floor+.005,z,.32,.37,.46);
   }
   for(const p of g.parts.slice(start))p.rotateY(fold).translate(x,y,z);
   const paper=new T.PlaneGeometry(w-.105,h).translate(0,0,.071).rotateY(fold).translate(x,y,z);
   const uv=paper.getAttribute('uv');
   for(let j=0;j<4;j++)uv.setX(j,(i+.006+uv.getX(j)*.988)/6);
   leaves.push(paper);
 }
 const painting=new T.Mesh(mergeGeometries(leaves),new T.MeshBasicMaterial({map,toneMapped:false}));
 painting.name='river-and-pines';
 for(const p of leaves)p.dispose();
 return painting;
}

function table(g:Cabinet,shade:Contacts,x:number,z:number,w:number,h:number,d:number){
 const top=floor+h;
 const l=w/2-.144,b=d/2-.085;
 g.box([x,top-.031,z],[w,.061,d],wood);
 g.box([x,top-.077,z],[w-.082,.038,d-.031],dark);
 g.box([x,top-.102,z],[w-.122,.014,d-.057],rim);
 g.box([x,top-.024,z+d/2],[w-.03,.009,.004],gold);
 for(const s of sides){
   const u=x+s*l;
   g.box([x,top-.141,z+s*b],[2*l,.081,.053],wood);
   g.box([u,floor+h*.23,z],[.055,.066,2*b],dark);
   g.box([u,top-.17,z],[.056,.117,2*b],wood);
   for(const q of sides){
     const v=z+q*b;
     g.box([u,floor+h*.5,v],[.081,h,.081],wood);
     g.box([u,floor+.056,v],[.089,.051,.089],dark);
     g.box([u,top-.253,v],[.103,.028,.099],rim);
     g.box([u-s*.132,top-.217,v],[.213,.046,.037],wood);
     g.box([u-s*.181,top-.265,v],[.039,.126,.039],wood);
     g.box([u-s*.115,top-.31,v],[.136,.043,.039],wood);
     shade.add(u,floor+.019,v,.22,.207,.69);
   }
 }
 shade.add(x,floor+.02,z,w*.735,d*1.23,.45);
 return top;
}

// Throw the bands and body in one continuous profile. Separate cylinders
// used to cross the taper of the pot and break into dots in a close view.
function vessel(g:Cabinet,x:number,y:number,z:number,profile:[number,number,string][],steps:number){
 const shape=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),steps);
 const index=shape.index!,tints=profile.map(row=>new T.Color(row[2]));
 g.add(shape,wood,[x,y,z]);
 const colour=g.parts[g.parts.length-1].attributes.color;
 for(let i=0;i<index.count;i++){
   const vertex=index.getX(i),c=tints[vertex%profile.length];
   const a=Math.floor(vertex/profile.length)*Math.PI*2/steps;
   const k=1+.044*Math.cos(6*a)+.019*Math.sin(3*a);
   colour.setXYZ(i,c.r*k,c.g*k,c.b*k);
 }
}

function plumVase(g:Cabinet,shade:Contacts,x:number,y:number,z:number,s:number,low:boolean){
 const glaze='#89b4a8',pool='#406e68',rim='#b1ccc0';
 vessel(g,x,y,z,[
   [.091,0,pool],[.096,.012,glaze],[.096,.024,pool],[.076,.032,pool],[.078,.047,glaze],
   [.119,.104,glaze],[.146,.18,rim],[.15,.225,glaze],[.151,.234,pool],[.151,.242,pool],
   [.149,.246,rim],[.14,.297,glaze],[.107,.349,glaze],[.072,.381,rim],[.055,.415,glaze],
   [.049,.451,pool],[.043,.527,glaze],[.068,.554,rim],[.079,.56,gold],[.079,.568,gold],
   [.069,.573,rim],[.062,.563,pool],[.035,.53,pool],[.037,.432,'#243f3a'],
 ],low?14:22);
 shade.add(x,y+.004,z,.207,.204,.72);
 for(let i=0;i<4;i++){
   const q=i*.66-.912,dx=s*(Math.sin(q)*.32+.05),dz=Math.cos(2.4*q)*.109;
   const to=y+.865+.207*Math.cos(q*3.002);
   g.line([[x,y+.478,z],[x+.033*dx,y+.589,z],[x+dx*.65,to-.194,z+dz],[x+dx,to,z+dz*.82]],.011,dark);
   for(let j=0;j<5;j++){
     const f=(j+1)/5,px=x+dx*(.65+.35*f),pz=z+dz*(1-f*.18);
     const u=px+(j%2===0?.065:-.045),py=to-.194+.194*f;
     g.line([[px,py,pz],[u,py+.036,pz+.044]],.006,dark);
     const colour=j%3?'#ec7768':'#bc3a34';
     if(low||j===2){g.stud([u,py+.038,pz+.046],.023,colour);continue}
     for(let petal=0;petal<5;petal++){
       const a=petal*Math.PI*.4+q;
       g.add(new T.OctahedronGeometry(1).scale(.023,.024,.009),petal%2?colour:'#de6555',
         [u+.019*Math.cos(a),py+.039+.019*Math.sin(a),pz+.048+.005*(petal%2)],[.24,.21,a]);
     }
     g.stud([u,py+.04,pz+.061],.011,gilt);
   }
 }
}

function bronze(g:Cabinet,shade:Contacts,x:number,y:number,z:number){
 const body='#536857',aged='#a87938';
 shade.add(x,y+.005,z,.46,.33,.68);
 const moss='#44564e',deep='#293734';
 vessel(g,x,y,z,[
   [0,.087,deep],[.11,.087,deep],[.189,.114,aged],[.196,.123,aged],[.202,.129,moss],
   [.225,.155,body],[.236,.176,aged],[.236,.187,aged],[.234,.192,body],[.228,.23,moss],
   [.205,.263,body],[.174,.282,deep],[.181,.297,moss],[.209,.312,aged],[.211,.325,gold],
   [.176,.328,deep],[.177,.336,deep],[.187,.339,aged],[.185,.349,aged],[.147,.383,body],
   [.092,.404,moss],[.054,.413,aged],[.021,.449,aged],[0,.46,gold],
 ],22);
 for(let i=0;i<3;i++){
   const a=i*Math.PI*2/3;
   g.turn([x+.153*Math.sin(a),y,z+.153*Math.cos(a)],body,[[.025,0],[.022,.049],[.039,.125]],8);
 }
 g.stud([x,y+.457,z],.043,gold);
 for(const s of sides){
   g.line([[x+s*.188,y+.19,z],[x+s*.273,y+.228,z],[x+s*.28,y+.372,z],[x+s*.233,y+.394,z],
     [x+s*.207,y+.348,z],[x+s*.191,y+.324,z]],.021,aged);
 }
}

function carpet(g:Cabinet,shade:Contacts){
 const y=floor+.008,z=3.363;
 g.box([0,y,z],[3.089,.016,3.475],'#7b2721');
 for(const s of sides){
   g.box([0,y+.009,z+s*1.594],[3.03,.002,.19],'#364347');
   g.box([s*1.423,y+.009,z],[.173,.002,3.011],'#364347');
   for(const i of [1.312,1.528])g.box([s*i,y+.011,z],[.023,.002,3.417],gold);
   for(const i of [1.463,1.707])g.box([0,y+.011,z+s*i],[3.03,.002,.019],gold);
   for(let i=-7;i<=7;i++){
     const a=()=>new T.BoxGeometry(.071,.071,.003).rotateZ(.785).rotateX(-Math.PI/2);
     g.add(a(),gilt,[s*1.425,y+.011,z+.199*i]);
     g.add(a(),gold,[.18*i,y+.011,z+s*1.595]);
   }
 }
 shade.add(0,y+.014,z-1.128,1.12,.83,.37);
}

function cushion(g:Cabinet,shade:Contacts,x:number,z:number){
 const indigo='#536e6c';
 g.turn([x,floor,z],indigo,[[.285,0],[.322,.022],[.328,.072],[.305,.125],[.234,.135],[0,.111]],18);
 for(const r of [.319,.26,.09]){
   const y=r>.31?.098:r>.17?.134:.122;
   g.turn([x,floor,z],rim,[[r+.003,y-.004],[r,y+.004]],18);
 }
 shade.add(x,floor+.003,z,.51,.46,.65);
}

// During a visit, yield between construction passes. Walking and geometry
// validation can still request the exact same complete object synchronously.
export function* furnishEstate(placeId:string,low:boolean,night:boolean){
 const root=new T.Group();
 root.name='visit-'+placeId;
 const g=new Cabinet(),shade=new Contacts();
 let art:ReturnType<typeof screen>|undefined;
 let tea:ReturnType<typeof teaSetting>=null;
 if(placeId==='daguanyuan_gate'){
   entranceSteps(g);yield* portal(g,false,low);
   for(const s of sides)shade.add(s*1.77,floor+.007,2.75,.56,.41,.46);
 }else if(placeId==='daguanlou'){
   yield* portal(g,true,low);
   art=screen(g,shade,yield* riverScreen(night));root.add(art);
   yield;
   carpet(g,shade);
   const z=2.278,top=table(g,shade,0,z,3.283,.922,.782);
   for(const s of sides){yield;plumVase(g,shade,s*1.143,top,z,s,low)}
   yield;
   bronze(g,shade,0,top,z);
 }else if(placeId==='longcuian'){
   const top=table(g,shade,-.72,-10.23,3.426,.792,.631);
   bronze(g,shade,-.72,top,-10.23);
   plumVase(g,shade,-1.887,top,-10.23,-1,low);
   // The covered cup is the same service that appears in the performance.
   tea=teaSetting('longcuian')!;
   tea.root.position.set(.083,floor,-6.05);
   root.add(tea.root);
   for(const s of sides)cushion(g,shade,s*.84,-5.439);
   const bench=table(g,shade,2.68,-6.913,1.187,.554,.866);
   plumVase(g,shade,2.621,bench,-6.96,1,low);
 }else return null;
 yield;
 const joinery=g.mesh('estate-joinery',.743,.07);
 joinery.receiveShadow=true;
 const contacts=shade.mesh();
 contacts.name='estate-contact';
 root.add(joinery,contacts);
 return {root,dispose(){
   tea?.dispose();
   if(art){art.material.map?.dispose();art.geometry.dispose();art.material.dispose()}
   joinery.geometry.dispose();joinery.material.dispose();
   contacts.geometry.dispose();contacts.material.dispose();
 }};
}

export function estateSetting(placeId:string,low:boolean,night:boolean){
 const work=furnishEstate(placeId,low,night);
 let step=work.next();
 while(!step.done)step=work.next();
 return step.value;
}
