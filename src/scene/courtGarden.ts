import {Vector3} from 'three';
import {gardenInk,type GardenInk} from './gardenInk';

const pi=Math.PI;
function point(root:Vector3,angle:number,r:number,h:number){
  return new Vector3(root.x+r*Math.cos(angle),root.y+h,root.z+r*Math.sin(angle));
}

// Broad leaves near the bank, thin arching leaves at the water. Leave a
// gap in front of each pair: this same border appears in an ordinary visit.
function tuft(g:GardenInk,x:number,y:number,z:number,size:number,reed=false){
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

function bank(g:GardenInk,compact:boolean){
  const {stone,between:b}=g;
  // The walk is at y=.025. The bank rises to .18 by its southern rim,
  // then falls to the water. Bleed the lowest stones into the lake.
  for(let row=0;row<3;row++){
    let x=-8.7;
    while(x<8.9){
      const z=6.78+.51*row+.067*x+b(-.173,.127);
      const h=.14+.05*row+.087*Math.min(1,Math.abs(x)/6);
      const r=b(.24,.71);
      stone(row===2?'#657069':row===1?'#788279':'#738477',x,h-.104,z,r,b(.187,.373),b(.26,.48),b(-.59,.54),compact?6:9);
      if(row===0){
        for(let j=0;j<6;j++){
          const s=b(.084,.185);
          stone(j%3?'#687468':'#8a826b',x+b(-r,r),.012,z-b(.31,.493),s,b(.42,.81)*s,b(.59,.88)*s,b(-1,1),5);
        }
        tuft(g,x,.119,z-.38,b(.224,.47));
      }
      x+=r*b(1.14,1.77);
    }
  }
  for(let i=0;i<67;i++){
    const x=b(-7.84,7.86),z=6.11+x*.061+b(-.074,.21);
    const r=b(.14,.45);
    stone(i%2?'#59635b':'#7c7c66',x,.006,z,r,b(.162,.263),r*.76,b(0,pi),7);
    tuft(g,x,.069,z-.086,b(.12,.39));
    if(i%2)tuft(g,x,.173,z+.41,b(.28,.52));
  }
  for(const [x,h] of [[-7,.79],[-5.5,1.23],[-4.16,1.05],[-3.49,.69],[-2.83,.47],
    [-1.49,.26],[-1.08,.46],[.19,.71],[1.04,1.02],[2.78,.88],[3.52,.77],[5.38,1.12],[6,.77],[7.6,.84]]){
    for(let j=0;j<(compact?4:7);j++){
      const px=x+b(-.41,.41),pz=7.045+.068*px+b(-.44,.71);
      tuft(g,px,.15,pz,h*b(.43,1.14),true);
    }
  }
}

function bamboo(g:GardenInk,x:number,z:number,h:number,dx:number,dz:number,compact:boolean){
  if(x>0&&z>4.16)x+=.31+.185*(z-4.16);
  const {rand,between:b,stalk,blade}=g;
  const radius=b(.021,.043),step=h/14;
  const center=(i:number)=>new Vector3(x+dx*(i/14)**1.45,.05+i*step,z+dz*(i/14)**1.45);
  const shade=rand()<.64?'#54755b':'#808650';
  const leaf=['#294f38','#4e7854','#7c9455','#6c8b61','#39714b'];
  for(let i=0;i<14;i++){
    const a=center(i),joint=center(i+.954),r=radius*(1-.045*i);
    const shift=center(i+1);
    stalk(shade,a,joint,r,r*.96,7,.88);
    stalk('#abc58a',joint,shift,1.14*r,1.02*r,7,.31);
    if(i<2||rand()<(i<5?.68:.32))continue;
    const length=b(.36,.81)*(i>10?.8:1);
    const angle=(i%2?0:pi)+b(-1.22,1.16),rise=length*b(.22,.82);
    const end=point(a,angle,length,rise);
    const mid=point(a,angle,length*.46,rise*.78);
    stalk('#789063',a,mid,.009,.006,5);
    stalk('#586745',mid,end,.006,.0019,5);
    for(let j=0;j<(compact?2:4);j++){
      const u=.16+j*.22;
      const base=mid.clone().lerp(end,u);
      const dir=angle+(j%2?-1:1)*b(.3,1.085);
      const tip=point(base,dir,length*b(.23,.46),b(-.041,.17));
      stalk('#758663',base,tip,.0036,.0009,4);
      for(let k=0;k<5;k++){
        const v=k*.163+.278,attach=base.clone().lerp(tip,v);
        const s=dir+(k%2?-1:1)*b(.13,.92);
        const l=b(.106,.274);
        const color=leaf[Math.floor(rand()*leaf.length)];
        const endLeaf=point(attach,s,l,-l*b(.025,1.19));
        const width=b(.012,.025),curl=b(.018,.071),tilt=b(-.59,.68);
        // Leave a clear corridor alongside the actors' faces.
        if(Math.min(attach.x,endLeaf.x)>3&&Math.min(attach.x,endLeaf.x)<4.39&&endLeaf.y<1.96)continue;
        blade(color,attach,endLeaf,width,curl,tilt,.61,compact?2:3);
      }
    }
  }
}

function grove(g:GardenInk,compact:boolean){
  const {between:b,stone}=g;
  // Avoid the path, both readers and the fall including outstretched hands.
  for(const [x,z,h,dx,dz] of [
    [4.59,1.19,4.14,-.72,.58],[3.83,1.71,3.81,-.43,.52],[4.39,2.17,5.06,-.87,-.446],
    [4.17,3.39,4.14,.362,-.53],[4.68,3.86,4.72,-.64,-.04],[4.39,4.75,3.64,.62,-.147],
    [4.91,5.48,4.38,-.611,.083],[4.34,6.26,3.53,.45,-.24],[4.46,6.93,4.85,.52,-.58],
    [-2.52,3.41,3.83,.39,.19],[-2.13,4.29,4.83,.61,.37],[-1.93,4.8,4.59,-.36,.61],
    [-2.57,5.59,4.49,.11,-.33],[-1.82,6.36,3.66,.59,.36],[-2.41,6.73,3.98,.073,-.31]
  ])bamboo(g,x,z,h,dx,dz,compact);
  for(let side=0;side<2;side++){
    for(let i=0;i<38;i++){
      const z=b(1.14,7.64);
      const x=side?b(4.026,4.85):b(-2.43,-1.38);
      tuft(g,x,.07,z,b(.093,.436));
      if(i%3)stone('#627262',x,.07,z,b(.057,.216),b(.052,.179),b(.066,.228),b(0,pi),7);
    }
  }
}

function herbGarden(g:GardenInk){
  const {between:b,rand,blade,stalk}=g;
  // Eight clusters of aromatic grass around the strange stone. Deliberately
  // no tree canopy in this court. Flower heads are part of the staging.
  for(const [x,z] of [[-1.44,5.47],[-.69,5.37],[.05,5.09],[.94,4.58],[1.93,4.08],[2.43,3.829],[3.28,4.15],[4.04,4.38]]){
    for(let i=0;i<9;i++){
      const root=new Vector3(x+b(-.39,.35),.076,z+b(-.28,.22));
      tuft(g,root.x,.069,root.z,b(.25,.52));
      const top=point(root,b(0,2*pi),b(.021,.135),b(.22,.59));
      stalk('#729147',root,top,.004,.0025,5);
      for(let j=0;j<7;j++){
        const a=j*2.4,base=root.clone().lerp(top,.21+.093*j);
        blade('#619062',base,point(base,a,b(.044,.162),b(-.082,.08)),b(.023,.046),.023,0,.4,3);
      }
      if(i>4)continue;
      const tone=rand()<.47?'#ecddad':'#dfa844';
      for(let j=0;j<19;j++){
        const a=j*2.4;
        blade(tone,top,point(top,a,.042+.012*Math.sin(a*3),.012+.018*Math.sin(j)),.009,.012,0,.62,2);
      }
    }
  }
}

// The bridge in the fast panorama retains its deck and the smallest tips
// of the carved stonework. Span the gaps between them in the near view.
function pavilion(g:GardenInk,compact:boolean){
  const {blade,stalk,stone,between:b}=g;
  const stoneTrim='#aaa78d',grey='#939687';
  const edge=(s:number,i:number,y=0)=>{
    const z=-1.25+i*.82;
    return new Vector3(-5+s*1.36,.787+y+Math.sin(Math.PI*Math.max(0,z-1.41)/11.27)*.43,z);
  };
  for(const s of [-1,1]){
    const n=compact?8:10;
    for(let i=0;i<=18;i++){
      if(i<5&&s===1)continue;
      const tilt=(d:number,h:number)=>edge(s,i+d,h);
      stalk(grey,tilt(0,0),tilt(0,1.02),.081,.077,8,.53);
      stalk(stoneTrim,tilt(0,.91),tilt(0,1.043),.123,.105,8);
      stone(stoneTrim,...tilt(0,1.064).toArray(),.116,.127,.116,.15,n);
      if(i===18)continue;
      for(const h of [.178,.81])stalk(stoneTrim,tilt(0,h),tilt(1,h),.056,.056,8);
      for(const sign of [-1,1]){
        const mid=tilt(.5,.49+.28*sign);
        for(const dx of [.04,.96])stalk(grey,mid,tilt(dx,.49),.021,.021,6);
      }
    }
  }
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

export function courtGarden(id:string,compact:boolean){
  const g=gardenInk(8391);
  if(id==='aojingxiguan')bank(g,compact);
  if(id==='xiaoxiangguan')grove(g,compact);
  if(id==='hengwuyuan')herbGarden(g);
  if(id==='dicuiting')pavilion(g,compact);
  return g.bake();
}
