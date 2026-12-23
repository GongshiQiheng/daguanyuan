import * as T from 'three';
import {gardenInk} from '../scene/gardenInk';
import {paintedPaper} from '../scene/interiorPaper';
import {coloredParts} from './coloredParts';

// A continuous horizontal wash cut into six leaves. The horizon and
// moon survive the folds instead of restarting at every hinge.
export function screenPainting(){
  const w=768,h=320,pixels=new Uint8Array(w*h*4);
  const {rand}=gardenInk(872);
  const paint=(x:number,y:number,c:number[],a:number)=>{
    if(x<0||y<0||x>=w||y>=h)return;
    let j=4*(Math.floor(x)+Math.floor(y)*w);
    for(let k=0;k<3;k++,j++)pixels[j]+=a*(c[k]-pixels[j]);
    pixels[j]=255;
  };
  const dusk=[33,58,61],mist=[202,170,126],gold=[242,203,126];
  for(let x=0;x<w;x++){
    for(let y=0;y<h;y++){
      const distance=Math.hypot(x-462,y-224);
      paint(x,y,mist,1);
      paint(x,y,dusk,.61*(y/h-.329)**2+.06*rand()+.013*Math.cos(x*.012+y*.096+Math.sin(x*.015)));
      if(distance<31)paint(x,y,[255,238,177],.96*Math.min(1,31-distance));
      if(y<87&&rand()>.85)paint(x,y,gold,.553*Math.exp(-Math.abs(x-489)/38));
    }
    for(let j=0;j<5;j++){
      const t=j*2.1;
      const ridge=151-j*17+(1+Math.cos(.0091*x+.36))*(31+17*Math.sin(.04*x+t)+5*Math.cos(.09*x+t))+
        6*Math.sin(.106*x+t)+5*Math.sin(.289*x+t)+rand()*4;
      for(let y=0;y<ridge;y++){
        const a=Math.max(0,1-(ridge-y)/(j<4?123:61));
        if(y<111-j*9)continue;
        paint(x,y,dusk,(.38+j*.143)*a**1.24);
        if(y>110&&y<161)paint(x,188-y,dusk,a*.196*rand());
      }
    }
  }
  const ink=[29,49,43];
  for(let i=0;i<239;i++){
    const x=rand()*w,y=55+11*Math.cos(.019*x);
    const stem=9+Math.round(rand()*22*(1+Math.cos(.009*x+.3)));
    const lean=rand()*.219-.114;
    for(let j=0;j<stem;j++){
      const r=Math.floor(1+(1-j/stem)*.21*stem*rand());
      for(let n=-r;n<=r;n++)paint(x+n+j*lean,y+j,ink,.21+.66*rand());
    }
  }
  for(let i=0;i<8;i++){
    const x=236+i*18,y=216+5*Math.sin(i*.79)-i*4;
    for(let j=-6;j<=6;j++)for(let k=0;k<2;k++)
      paint(x+j,y+Math.sqrt(Math.abs(j))*1.74+k+.243*j,ink,.81);
  }
  const map=new T.DataTexture(pixels,w,h);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Local to the banquet, not the building. These pieces line the existing
// central window; they do not replace or cut an opening in the courtyard.
export function feastWindow(){
  const {add,bake}=coloredParts();
  const wood='#5b3024',brass='#a57d4e';
  function bar(x:number,y:number,w:number,h:number,c=wood,r=0,z=-5.985){
    add(new T.BoxGeometry(w,h,.059).rotateZ(r).translate(x,y,z),c);
  }
  const panel=new T.PlaneGeometry(2.734,2.319).translate(0,1.894,-6.026);
  const uv=panel.attributes.uv;
  for(let i=0;i<4;i++)uv.setX(i,.002+uv.getX(i)*.495);
  for(const side of [-1,1]){
    bar(1.378*side,1.835,.113,2.611);
    bar(2.941*side,1.834,.083,2.622);
    for(const y of [.56,3.116,3.219])bar(1.727*side,y,3.438,.091);
    for(let i=1;i<=3;i++)bar(side*.352*i,1.866,i===2?.051:.024,2.294);
  }
  bar(0,1.844,.047,2.331);
  for(const y of [.746,1.146,1.65,2.117,2.612,2.989])bar(0,y,2.727,.029);
  for(let i=-4;i<4;i++){
    const x=.346*(i+.5);
    for(const y of [.94,2.803])for(const sign of [-1,1]){
      bar(x,y,.5,.026,wood,sign*.855);
      bar(x,y,.071,.071,brass,Math.PI/4,-5.963);
    }
  }
  for(let i=-14;i<=14;i++)bar(i*.231,.347,.024,.673,wood,0,-5.944);
  return {wood:bake(),panel,map:paintedPaper('pine',true)};
}

// Branches in two floor vases model the flowering osmanthus that
// catches the lamplight. The player outside remains off camera.
export function autumnBoughs(){
  const ink=gardenInk(623),{stalk,petal,between}=ink;
  const up=new T.Vector3(0,1,0);
  const {add,bake}=coloredParts();
  for(const sign of [-1,1]){
    const x=sign*1.498,z=-2.256;
    const p=(a:number,y:number,d=0)=>new T.Vector3(x+sign*a,y,z+d);
    function vase(profile:number[][],c:string){
      add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),22).translate(x,0,z),c);
    }
    vase([[0,0],[.21,0],[.226,.072],[.188,.132],[.28,.389],[.214,.596],[.096,.664],[.132,.807],[.106,.807],[.076,.687]],'#68928f');
    for(const y of [.547,.569,.716,.78])vase([[y<.67?.237:.137,y],[y<.67?.236:.134,y+.009]],'#dba760');
    for(let i=0;i<6;i++){
      const a=i*2.41+sign*2.43,h=between(1.431,2.718),r=between(.437,.842);
      const root=p(between(-.04,.04),.724),knee=p(.263*Math.sin(a),1.173,.149*Math.cos(a));
      const tip=p(r*Math.sin(a),h,r*Math.cos(a));
      stalk('#674733',root,knee,.023,.017);
      stalk('#74502f',knee,tip,.019,.008);
      for(let j=0;j<5;j++){
        const angle=a+j*2.38,base=knee.clone().lerp(tip,.135*(j+1));
        const end=base.clone().add(new T.Vector3(.396*Math.sin(angle),between(.118,.515),.31*Math.cos(angle)));
        stalk('#795134',base,end,.009,.002,5);
        for(let k=0;k<11;k++){
          const leaf=base.clone().lerp(end,.29+.071*k),b=k*2.417;
          const axis=new T.Vector3(Math.sin(b),between(-.5,.98),Math.cos(b)).normalize();
          const normal=up.clone().lerp(axis,.24).normalize();
          petal(k%2?'#618251':'#38694c',leaf,leaf.clone().addScaledVector(axis,between(.094,.227)),
            normal,between(.033,.064),.023,0);
          if(k===6||k===9)for(let l=0;l<6;l++){
            const o=leaf.clone().addScaledVector(axis,.015*l);
            const e=o.clone().add(new T.Vector3(.031*Math.sin(l*1.86),.021*Math.cos(l*1.86),.031));
            petal(l%2?'#ffd36b':'#ffab32',o,e,up,.016,-.002,.83,.68);
          }
        }
      }
    }
  }
  return {vases:bake(),leaves:ink.bake()};
}
