import {Vector3} from 'three';
import {gardenInk,type GardenInk} from './gardenInk';
import {dicuiBridge} from './dicuiBridge';

const pi=Math.PI;
export function point(root:Vector3,angle:number,r:number,h:number){
  return new Vector3(root.x+r*Math.cos(angle),root.y+h,root.z+r*Math.sin(angle));
}

// Broad leaves near the bank, thin arching leaves at the water. Leave a
// gap in front of each pair: this same border appears in an ordinary visit.
export function tuft(g:GardenInk,x:number,y:number,z:number,size:number,reed=false){
  const {between:b,rand,blade,stalk}=g;
  const root=new Vector3(x,y,z);
  const greens=reed?['#7b914c','#567f66','#9aa363','#c3b67b']:['#506a3f','#749453','#6d834a','#a2a861'];
  for(let j=0;j<12;j++){
    const a=2.39996*j+b(-.35,.34),base=point(root,a,b(.01,.13)*size,0);
    const r=size*b(.15,.54);
    const h=(size-r)*(reed?1:.74)*b(.28,.99);
    blade(greens[Math.floor(rand()*4)],base,point(base,a,r,h),b(.012,.028)*size*(reed?.73:1.51),
      size*b(.036,.15),b(-.8,.9),.27,3);
  }
  if(!reed||rand()<.34)return;
  // Feathery plumes, with progressively shorter side panicles.
  const angle=b(0,2*pi),height=size*b(.76,1.13);
  const top=point(root,angle,.177*size,height);
  stalk('#958053',root,top,.005,.0023,5);
  for(let i=0;i<9;i++){
    const t=i/9,k=(1-t)*size;
    const twig=point(top,angle,t*.141*size,t*.159*size);
    blade(i%2?'#dfd1ac':'#f3e1b6',twig,point(twig,angle+Math.cos(i*2.4),.065*size+.034*k,.068*size+.053*k),
      .013*size,.011,Math.sin(i*2.7),.61,2);
  }
}

function pavilion(g:GardenInk){
  const {blade,stalk,between:b}=g;
  for(let i=0;i<23;i++){
    const a=b(-.46,1.91),radius=b(5.25,9.3);
    const x=-Math.cos(a)*radius,z=Math.sin(a)*radius;
    if(x> -7.24&&x< -3.04&&z> -2.29)continue;
    tuft(g,x,-.19,z,b(.19,.66),true);
    for(let j=0;j<4;j++){
      const root=new Vector3(x+b(-.45,.45),b(-.097,-.049),z+b(-.48,.43));
      const r=b(.11,.264);
      for(let k=0;k<13;k++){
        const angle=2*pi*k/14+.66*j;
        blade(k%2?'#658a5c':'#779256',root,point(root,angle,r,b(.002,.04)),.36*r,.018,0,.31,3);
      }
      if(j||i%3)continue;
      const bud=point(root,a,.128,.31);
      stalk('#647c42',root,bud,.009,.008);
      for(let k=0;k<22;k++){
        const angle=2.4*k;
        blade(k<8?'#d67b86':'#ffcec8',bud,point(bud,angle,.124-.003*k,.07+.004*k),.034,-.037,0,.86,4);
      }
    }
  }
}

export function dicuiPond(compact:boolean){
  // Freeze the state after the original 37 stone caps. Changing the
  // bridge should never re-seed the lotus beds at either quality level.
  const pond=gardenInk(compact?2329477497:2578758449);
  pavilion(pond);
  return dicuiBridge(pond.bake(),compact);
}
