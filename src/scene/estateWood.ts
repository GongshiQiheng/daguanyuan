import * as T from 'three';
import {Inlay} from '../repertory/inlay';
import type {Vec3} from '../data/types';

export const sides=[-1,1];
export const wood='#6e391f',dark='#3b221d',rim='#a06539',gold='#d09542',gilt='#f2c570';
const stone='#8e9489';

export class Cabinet extends Inlay{
 turn(at:Vec3,colour:string,profile:number[][],steps=12){
   this.add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),steps),colour,at);
 }
 stud(at:Vec3,r:number,c:string){
   this.add(new T.SphereGeometry(r,8,5).scale(1,1,.65),c,at);
 }
 frame(x:number,y:number,z:number,w:number,h:number,t:number,d:number,c:string){
   for(const s of sides){
     this.box([x+s*(w-t)/2,y,z],[t,h,d],c);
     this.box([x,y+s*(h-t)/2,z],[w-2*t,t,d],c);
   }
 }
 lattice(x:number,y:number,z:number,w:number,h:number,c:string,panels=4){
   this.frame(x,y,z,w,h,.06,.078,c);
   const interval=(w-.12)/panels;
   for(let i=1;i<panels;i++){
     this.box([x+(i-panels/2)*interval,y,z],[.032,h-.12,.041],c);
   }
   for(const s of sides){
     const q=y+s*(h/2-.215);
     this.box([x,q,z],[w-.12,.031,.04],c);
     for(let i=0;i<panels;i++){
       const u=x+(i+.5-panels/2)*interval;
       this.box([u,q-s*.054,z],[.134,.028,.04],c);
       for(const side of sides)this.box([u+side*.067,q-s*.019,z],[.022,.086,.04],c);
       this.box([u,q+s*.077,z],[.076,.076,.038],rim,0,Math.PI/4);
     }
   }
 }
}

// Gate-local z 10 is the transition from the sloped garden mesh to the
// street at -15 cm. The three treads meet its edge at y=.297.
export function entranceSteps(g:Cabinet){
 for(let k=0;k<3;k++){
   const y=.296-.148*k,z=10.216+k*.431;
   for(let j=-5;j<=5;j++){
     const colour=['#a3a69a','#999c93','#9b9f93'][(j+6+k)%3];
     g.box([j*.81,y-.093,z],[.808,.184,.43],colour);
     g.box([j*.81,y-.022,z+.211],[.808,.044,.053],'#a8aa9c');
     g.box([j*.81,y-.062,z+.214],[.807,.034,.013],'#606860');
   }
 }
 for(const s of sides){
   g.box([s*4.65,.071,10.603],[.4,.45,1.256],stone);
   g.box([s*4.65,.322,10.616],[.456,.055,1.327],'#9da196');
 }
}

export function* portal(g:Cabinet,palace:boolean,low:boolean){
 const z=palace?5.26:2.602,c=palace?'#842e1f':wood,edge=palace?gold:rim;
 const w=palace?4.23:3.99;
 // The original opening is retained on its full width. Recessed frames
 // enclose the vertical timbers that used to end halfway up the wall.
 for(const s of sides){
   yield;
   const x=s*1.756;
   g.box([x,2.04,z-.058],[.202,2.94,palace?.43:.266],c);
   g.box([x,2.07,z+.149],[.176,2.86,.078],wood);
   for(const u of [-.064,.064])g.box([x+u,2.07,z+.194],[.017,2.85,.022],edge);
   g.box([x,.713,z+.04],[.32,.247,.404],stone);
   g.box([x,.841,z+.04],[.348,.053,.427],'#adb2a7');
   for(const y of [1.057,3.124]){
     g.box([x,y,z+.188],[.212,.112,.038],dark);
     g.stud([x,y,z+.219],.043,edge);
   }
   const u=palace?3.268:2.882;
   // A recessed lower panel supports the projecting sill.
   if(palace){
     g.box([s*u,2.543,z-.326],[2.78,3.88,.041],dark);
     g.box([s*u,2.83,z-.249],[2.61,3.181,.073],'#c29866');
     g.lattice(s*u,2.81,z-.176,2.68,3.173,wood,6);
     g.frame(s*u,.91,z-.23,2.63,.57,.065,.082,wood);
     for(const d of [-1,1])g.box([s*u+d*.61,.91,z-.26],[1.128,.392,.042],c);
     for(let i=-2;i<=2;i++){
       g.box([s*u+.429*i,2.81,z-.138],[.21,.21,.026],edge,0,Math.PI/4);
       g.box([s*u+.429*i,2.81,z-.112],[.156,.156,.022],dark,0,Math.PI/4);
     }
   }
   for(const b of (palace?[6.2,12.4]:[4.4,8.8])){
     yield;
     g.lattice(s*b,2.432,z+(palace?-.05:.132),2.753,2.386,c,5);
     g.box([s*b,1.178,z],[2.876,.108,.365],wood);
     g.box([s*b,1.095,z-.085],[2.677,.062,.223],edge);
     // Lintels over the paper windows. Narrow louvers close the unused air
     // above the window, without painting over the translucent paper.
     g.box([s*b,4.171,z-.119],[2.664,1.075,.167],dark);
     g.frame(s*b,4.171,z+.029,2.792,1.191,.112,.163,c);
     for(let i=0;i<(low?5:9);i++)g.box([s*b,3.76+i*(low?.2:.1),z+.03],[2.51,.067,.048],wood);
     g.box([s*b,4.795,z-.004],[2.976,.112,.265],wood);
     g.box([s*b,5.017,z-.027],[2.757,.331,.215],c);
     g.box([s*b,5.216,z-.011],[2.863,.068,.267],rim);
   }
 }
 g.box([0,3.495,z+.026],[w,.179,.428],c);
 g.box([0,3.623,z+.03],[w+.23,.086,.477],edge);
 g.box([0,3.697,z+.04],[w+.299,.063,.507],dark);
 g.box([0,4.11,z-.109],[3.706,.819,.25],dark);
 g.lattice(0,4.1,z+.056,3.765,.825,c,9);
 for(let j=-4;j<=4;j++){
   const u=j*.405;
   for(const side of sides)g.box([u,4.101,z+.065],[.023,.467,.05],rim,0,side*.88);
   if(!low||j%2===0)g.stud([u,4.105,z+.103],.041,edge);
 }
 g.box([0,4.557,z+.013],[4.014,.114,.45],c);
 g.box([0,4.651,z+.012],[4.31,.075,.48],wood);
 for(const s of sides){
   // Incised apron ends and a pair of aged brass pulls on each open leaf.
   const x=s*1.54;
   if(palace){
     g.box([s*1.388,3.335,z+.1],[.54,.102,.167],c);
     g.box([s*1.562,3.21,z+.1],[.175,.189,.167],c);
     g.box([s*1.387,3.244,z+.114],[.08,.38,.116],edge,0,s*1.05);
   }else{
     g.box([x,2.038,z-.089],[.234,2.706,.095],wood);
     g.box([x,1.707,z-.021],[.134,.39,.063],dark);
     g.box([x,1.724,z+.009],[.113,.24,.037],dark);
     g.stud([x,1.77,z+.029],.056,edge);
     g.ring([x,1.692,z+.047],.088,.012,'#ac803b',1.1);
   }
 }
}
