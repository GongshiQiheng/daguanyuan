import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Inlay} from '../repertory/inlay';
import {gardenInk,type GardenInk} from './gardenInk';
import {lodgeSetting} from './lodge';
import {pavilionFrame} from './pavilionFrame';
import {teaSetting} from './teaVessels';
import {paintedPaper} from './interiorPaper';
import {paintCloseSurface} from './materials';
import {applySeasonSurface} from './seasonMaterials';
import {weatherStones} from './gardenFloor';

const pi=Math.PI,sides=[-1,1];
const oak='#5d3324',pine='#294540',brass='#ba8c48',cedar='#7c4129',slate='#5a615b';
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const places=new Set(['aojingxiguan','luxuean','dicuiting','ouxiangxie','tubishanzhuang']);

// The paper and joinery sit inside the existing reveals, facing into the
// room. Each room uses a single sheet of procedurally inked silk.
function walls(g:Inlay,reed:boolean,night:boolean){
  const sheets:T.BufferGeometry[]=[];
  const timber=reed?'#6d4223':pine,edge=reed?'#ba8a50':'#907347';
  const height=reed?3.046:3.543,lower=1.294,mid=(height+lower)/2,h=height-lower;
  const wall=(x:number,z:number,yaw:number,build:()=>void)=>{
    const i=g.parts.length,k=sheets.length;
    build();
    for(const part of [...g.parts.slice(i),...sheets.slice(k)])part.rotateY(yaw).translate(x,0,z);
  };
  const sheet=(x:number,y:number,z:number,w:number,h:number,panel=0)=>{
    const plane=new T.PlaneGeometry(w,h),uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,(panel?258+128*(panel-1)+124*u:2+252*u)/(reed?256:512),(2+252*v)/256);
    }
    sheets.push(plane.translate(x,y,z));
  };
  const sill=(w:number)=>{
    for(const y of [.636,1.16,height-.042])g.box([0,y,.029],[w,.083,.079],timber);
    g.box([0,1.208,.074],[w,.017,.016],edge);
  };
  const lattice=(x:number,w:number)=>{
    sheet(x,mid,-.051,w,h);
    for(const s of sides){
      g.box([x+s*w*.5,mid,.017],[.072,h+.13,.106],timber);
      g.box([x,mid+s*h*.5,.019],[w+.117,.076,.114],timber);
      g.box([x,mid+s*(h*.5-.271),.017],[w,.026,.037],edge);
      g.box([x,mid+s*(h*.5-.361),.017],[w,.027,.04],timber);
    }
    const n=Math.round(w/.27);
    for(let i=1;i<n;i++){
      const u=x+w*(i/n-.5);
      g.box([u,mid,.008],[.023,h,.038],timber);
      if(!reed&&i%2===1)for(const s of sides){
        g.box([u,mid+s*(h*.5-.316),.036],[.065,.065,.014],edge,0,pi*.25);
      }
    }
    for(const s of sides)g.box([x,mid+s*.244,.002],[w,.018,.031],timber);
  };
  const scroll=(x:number,panel:number)=>{
    const y=mid-.064;
    g.box([x,y,.042],[.851,1.786,.031],pine);
    g.box([x,y,.068],[.768,1.481,.012],edge);
    sheet(x,y,.081,.731,1.435,panel);
    for(const s of sides){
      g.add(new T.CylinderGeometry(.025,.025,.928,10),oak,[x,y+.893*s,.053],[0,0,pi/2]);
      g.line([[x+s*.36,y+.896,.047],[x,y+1.074,.032]],.006,timber);
    }
  };
  for(const s of sides){
    wall(7.807*s,reed?-5:-4,-s*pi/2,()=>{
      sill(reed?4.138:6.13);
      if(reed)lattice(0,2.681);
      else{
        for(const side of sides)lattice(side*1.626,1.942);
        scroll(0,s<0?1:2);
      }
    });
    wall(5.333*s,reed?-2.941:-.941,pi,()=>{
      sill(5.11);lattice(0,2.683);
    });
  }
  if(!reed){
    wall(0,-7.048,0,()=>{
      sill(15.642);
      for(const x of [-5.333,0,5.333])lattice(x,2.675);
      for(const s of sides)scroll(2.666*s,s<0?2:1);
    });
  }
  const map=paintedPaper(reed?'autumn':'pine',night,false,reed);
  const panels=new T.Mesh(mergeGeometries(sheets),new T.MeshStandardMaterial({
    map,roughness:.915,emissive:night?'#ebae66':'#d7be8a',emissiveMap:map,emissiveIntensity:night?.51:.145,
  }));
  panels.name='步游 · 窗纸与画心';
  sheets.forEach(s=>s.dispose());
  return panels;
}

function consoleTable(g:Inlay,ink:GardenInk,x:number,z:number,floor:number,reed:boolean){
  const w=1.89,h=.732,d=.503,y=floor+h;
  const timber=reed?'#7b512d':oak;
  g.box([x,y-.028,z],[w,.057,d],timber);
  g.box([x,y-.068,z],[w-.064,.021,d-.042],brass);
  g.box([x,y-.119,z],[w-.101,.085,d-.089],timber);
  g.box([x,floor+.137,z],[w-.116,.048,d-.107],timber);
  for(const s of sides)for(const t of sides){
    const a=x+s*(w*.5-.096),b=z+t*.176;
    g.box([a,floor+h*.5-.05,b],[.068,h-.089,.068],timber);
    g.box([a,floor+.047,b],[.074,.036,.074],brass);
    g.box([a-s*.075,y-.206,b],[.215,.042,.062],timber,0,s*.682);
  }
  for(let i=0;i<3;i++){
    const a=x-.546+.027*i,b=y+.023+.046*i;
    g.box([a,b,z],[.358,.044,.254],'#e4c89b');
    g.box([a,b+.022,z],[.372,.007,.261],i%2?'#904333':pine);
    g.box([a-.16,b,z],[.032,.048,.261],oak);
  }
  const u=x+.482;
  const profile=[[0,0],[.105,.004],[.104,.04],[.077,.061],[.139,.128],[.14,.192],
    [.116,.246],[.057,.308],[.044,.461],[.079,.506],[.068,.52],[.047,.495],[.036,.394]];
  g.add(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),16),reed?'#a98963':'#78a79a',[u,y,z]);
  for(const [dy,r] of [[.014,.106],[.241,.123],[.506,.079]]){
    g.add(new T.TorusGeometry(r,.005,4,16),brass,[u,y+dy,z],[pi/2,0,0]);
  }
  for(let j=0;j<8;j++){
    const k=j*2.4,root=v(u,y+.408,z),tip=v(u+.29*Math.sin(k),y+.923+.178*Math.cos(k*4),z+.132*Math.cos(k));
    ink.stalk('#767142',root,tip,.009,.004,5);
    for(const s of sides){
      const a=root.clone().lerp(tip,s>0?.49:.68);
      ink.blade(j%2?'#446448':'#a88652',a,a.clone().add(v(.167*s,.119,-.036)),.032,.067,s*.6);
    }
    if(reed)ink.stalk('#b89d66',tip,tip.clone().add(v(.041,.147,.021)),.029,.007,7);
    else for(let i=0;i<6;i++){
      const a=i*pi/3,t=tip.clone().add(v(.067*Math.cos(a),.048+.029*Math.cos(a+j),.067*Math.sin(a)));
      ink.petal(i%2?'#e2a5a2':'#edd1be',tip,t,v(0,1,0),.033,-.019);
    }
  }
}

// The metre-high stone rails of the upper terrace span the simplified
// terrain. Follow the surveyed plinth and stop at the stair opening.
function terrace(g:Inlay,ink:GardenInk,compact:boolean){
  for(const s of sides){
    const x=11*s;
    g.box([x,-.671,-1.587],[.638,1.877,15.59],slate);
    g.box([x,.295,-1.587],[.706,.107,15.597],'#909486');
    for(let j=-9;j<=6;j++){
      g.box([x,.338,j],[.332,.155,.336],'#8e9387');
      g.box([x,.415,j],[.238,.045,.248],'#747a70');
      g.add(new T.CylinderGeometry(.084,.101,.093,8),'#8c938a',[x,1.407,j]);
      if(j< -3)continue;
      for(let k=0;k<3;k++){
        const z=j-.31-.46*(k%2);
        const face=(j+3*k+3)%4;
        g.box([x+.31*s,.059-k*.371,z],[.044,.36,.984],
          ['#757d71','#737d6d','#787b6b','#798177'][face]);
      }
    }
    // A single low strip behind the post feet closes the visible soil cut.
    g.box([s*9.176,-.388,.343],[3.258,.882,10.82],'#6f7665');
    for(let i=0;i<11;i++){
      const x=s*(.522+1.009*i);
      for(let j=0;j<5;j++){
        if(i<3&&j===0)continue;
        const light=(i*19+j*13)%5;
        g.box([x,.079,2.09+j*.925],[1.001,.216,.916],
          ['#868f85','#8e948a','#929484','#888e82','#909586'][light]);
      }
    }
    // Two narrow beds complete the terrace edge. Keep the crossing,
    // landing and line of sight towards the water open.
    const n=compact?5:9;
    for(let i=0;i<n;i++){
      const x=s*(7.04+i*2.722/(n-1)),z=3.92+.42*Math.sin(i*3.73);
      const w=ink.between(.31,.57),h=ink.between(.189,.457);
      ink.stone('#656c5d',x,.168,z,w,h,.843*w,i*2.41,7);
      for(let k=0;k<(compact?10:18);k++){
        const a=k*2.4;
        const p=v(x+.25*Math.sin(a),.169,z+.31*Math.cos(a));
        ink.blade(k%2?'#577047':'#839655',p,p.clone().add(v(.31*Math.sin(a),h+ink.between(.08,.36),.27*Math.cos(a))),.021,.113,a*.35);
        if(k%5===0){
          const tip=p.clone().add(v(.093*Math.sin(a),h+.442,.04*Math.cos(a)));
          ink.stalk('#667744',p,tip,.012,.006,5);
          for(let j=0;j<5;j++){
            const q=j*2*pi/5;
            ink.petal(j%2?'#907ab0':'#d3b8e3',tip,tip.clone().add(v(.073*Math.cos(q),.066,.073*Math.sin(q))),v(0,1,0),.04,.017);
          }
        }
      }
    }
    // Keep the front steps open to the mountain path.
    for(let j=0;j<4;j++){
      const x=s*(10.342-j*.73);
      ink.stone('#777e64',x,.173,5.589,.413,.19+.137*Math.cos(j*2),.244,j,6);
    }
  }
}

function gallery(g:Inlay,compact:boolean){
  // A boarded soffit and carved brackets under the two delivered tiled
  // wings. Keep the lamps, full-height passage and both railings clear.
  for(const [x1,x2,n] of [[-18,-8,3],[8,16,2]]){
    const centre=(x1+x2)/2;
    g.box([centre,3.848,0],[x2-x1,.092,2.132],oak);
    for(const s of sides){
      g.box([centre,3.774,s*.948],[x2-x1,.124,.132],pine);
      g.box([centre,3.72,s*.948],[x2-x1,.019,.152],brass);
      g.box([centre,1.864,s*1.073],[x2-x1,.036,.146],oak);
      if(!compact)g.box([centre,1.844,s*.998],[x2-x1,.012,.011],brass);
    }
    for(let j=0;j<=n;j++){
      const x=x1+(x2-x1)*j/n;
      g.box([x,3.762,0],[.127,.137,2.109],cedar);
      for(const s of sides){
        const z=.925*s;
        for(const [y,r,c] of [[1.184,.169,slate],[1.259,.147,'#818679'],[3.61,.141,pine],[3.672,.177,brass]] as const)
          g.add(new T.CylinderGeometry(r,r,.063,8),c,[x,y,z]);
        for(const d of sides)if(j+d>=0&&j+d<=n){
          g.box([x+.211*d,3.604,z],[.527,.063,.091],oak,0,d*.465);
        }
      }
    }
  }
}

function pavilion(g:Inlay){
  // Bridge-side visitor looks into the existing octagonal ring of posts.
  const r=4,length=2*r*Math.sin(pi/8);
  for(let i=0;i<8;i++){
    const a=i*pi/4,b=a+pi/8,x=r*Math.cos(a),z=r*Math.sin(a);
    for(const [y,w,h,c] of [[.66,.243,.125,slate],[.738,.21,.057,'#878570'],
      [.788,.178,.061,oak],[3.786,.181,.051,brass],[3.852,.204,.101,pine]] as const){
      g.add(new T.CylinderGeometry(.942*w,w,h,10),c,[x,y,z]);
    }
    const d=r*Math.cos(pi/8),yaw=pi/2-b;
    for(const [y,h,w,paint] of [[3.82,.117,.153,pine],[3.884,.018,.171,brass],[3.982,.183,.17,cedar]] as const){
      g.add(new T.BoxGeometry(length,h,w),paint,[d*Math.cos(b),y,d*Math.sin(b)],[0,yaw,0]);
    }
  }
}

export function walkPavilionSetting(placeId:string,compact:boolean,winter:boolean,night:boolean){
  if(!places.has(placeId))return null;
  const root=new T.Group(),g=new Inlay(),ink=gardenInk(7621);
  const dispose:(()=>void)[]=[];
  const own=(mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,casts=true)=>{
    mesh.castShadow=casts;
    mesh.receiveShadow=true;
    root.add(mesh);
    dispose.push(()=>{mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose()});
  };
  let glazing:T.MeshStandardMaterial|undefined;
  if(placeId==='aojingxiguan'||placeId==='luxuean'){
    const reed=placeId==='luxuean';
    const panels=walls(g,reed,night);
    own(panels,false);
    if(reed)glazing=panels.material;
    if(reed){
      // WinterLodge is already present in winter. Its room, unlike the
      // snowy farmyard, can be visited unchanged in other seasons.
      if(!winter){
        const fittings=lodgeSetting(placeId,compact)!;
        root.add(fittings.root);dispose.push(fittings.dispose);
      }
      consoleTable(g,ink,-5.44,-3.282,.531,true);
    }else{
      consoleTable(g,ink,2.642,-6.604,.588,false);
      consoleTable(g,ink,-5.377,-1.426,.588,false);
      for(const s of sides){
        g.box([s*2.83,2.084,-.981],[.138,3.001,.085],pine);
        for(const y of [1.094,3.285])g.box([s*2.83,y,-.981],[.157,.026,.104],brass);
      }
    }
  }else if(placeId==='tubishanzhuang')terrace(g,ink,compact);
  else if(placeId==='dicuiting'){
    pavilion(g);
    const casement=pavilionFrame(compact);
    casement.root.position.set(0,.6,1.1);
    casement.sash.rotation.x=-.58;
    root.add(casement.root);dispose.push(casement.dispose);
  }else{
    gallery(g,compact);
    const service=teaSetting(placeId)!;
    service.root.position.set(1.5,1.123,2.35);
    service.root.rotation.y=pi/2;
    root.add(service.root);dispose.push(service.dispose);
  }
  const joinery=g.mesh('步游 · 檐下与室内木作',.82,.023);
  joinery.material.name=placeId==='tubishanzhuang'?'paving':'wood';
  paintCloseSurface(joinery.material);
  applySeasonSurface(joinery.material);
  own(joinery);
  if(placeId!=='ouxiangxie'&&placeId!=='dicuiting'){
    const leaves=new T.Mesh(ink.bake(),new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.86}));
    leaves.name='步游 · 石畔与瓶花';
    if(placeId==='tubishanzhuang'){
      leaves.material.name='gardenstone';
      weatherStones(leaves.material);
    }
    own(leaves);
  }
  // Day and night share the same window paper in the reed lodge.
  return {root,glazing,dispose(){for(const release of dispose)release()}};
}
