import * as T from 'three';
import {Inlay} from './inlay';
import type {XYZ} from './staging';
import {brazierPoint,coalFire} from './coalFire';

const pi=Math.PI;
const wood='#6b3426',dark='#412527',edge='#955432',gold='#ba854b',black='#2b2325';
const bronze='#664535',patina='#4b4840',brass='#a5743b',highlight='#d7a561';

// The text describes a brazier on a stand. Its chased bronze surface,
// rings and the furniture carving are details for this production.
function vessel(){
  const g=new Inlay();
  const turn=(path:[number,number][],c:string,n=48)=>{
    g.add(new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),n),c);
  };
  // Hollow lip rolled over the outside, with an inner wall below the
  // ash line. The coal bed is visible through the opening from above.
  turn([[.017,-.138],[.093,-.137],[.136,-.119],[.171,-.083],[.193,-.044],
    [.197,-.024],[.196,-.006],[.192,.005],[.176,.004],[.172,-.033],[.131,-.082],[0,-.091]],bronze);
  turn([[.196,-.016],[.201,-.012],[.205,-.005],[.204,.003],[.2,.008],[.189,.012],
    [.179,.008],[.173,.005],[.169,-.002],[.17,-.016]],brass);
  turn([[.201,.007],[.197,.011],[.184,.014],[.179,.011]],highlight);
  turn([[.179,.007],[.173,.004],[.17,-.004],[.168,-.021],[.169,-.046]],black);
  turn([[.189,-.053],[.196,-.034],[.197,-.019],[.195,-.015]],patina);
  turn([[.19,-.053],[.194,-.049],[.195,-.046]],brass);
  turn([[.126,-.127],[.13,-.119],[.156,-.105]],brass);
  const polar=(angle:number,h:number,r:number):XYZ=>[r*Math.sin(angle),h,r*Math.cos(angle)];
  for(let i=0;i<24;i++){
    const a=i*pi/12;
    g.line([polar(a-.119,-.026,.198),polar(a,-.042,.197)],.0022,gold);
    g.line([polar(a,-.042,.197),polar(a+.119,-.026,.198)],.0022,gold);
    if(i%2===0){
      g.add(new T.OctahedronGeometry(.009),highlight,polar(a,-.028,.197),[0,a,.37]);
      g.add(new T.OctahedronGeometry(.018).scale(.526,1.452,.302),patina,polar(a,-.079,.174),[.593,a,0]);
    }
  }
  for(const side of [-1,1]){
    const angle=side===1?.749*pi:-.251*pi;
    g.bead(polar(angle,-.032,.195),[.02,.022,.02],brass);
    g.add(new T.TorusGeometry(.038,.005,6,22),brass,polar(angle,-.069,.211),[0,angle,0]);
    g.line([[side*.115,-.178,-.114],[side*.115,-.178,.114]],.011,wood);
    g.line([[-.113,-.18,side*.113],[.113,-.18,side*.113]],.011,wood);
    for(const z of [-1,1]){
      const x=side*.112,d=z*.113;
      g.add(new T.CylinderGeometry(.016,.022,.327,10),wood,[x,-.186,d],[0,0,.106*side]);
      for(const [y,r,c] of [[-.126,.021,brass],[-.145,.022,black],[-.321,.022,edge],
        [-.336,.023,brass],[-.352,.026,dark]] as const){
        g.add(new T.CylinderGeometry(r,r*.966,.015,12),c,[x-side*.105*(y+.186),y,d]);
      }
      g.add(new T.CylinderGeometry(.026,.023,.009,12),bronze,[side*.13,-.362,d]);
    }
  }
  const bowl=g.mesh('bronze-brazier',.544,.39);
  bowl.castShadow=true;bowl.receiveShadow=true;
  return bowl;
}

export function coalBrazier(){
  const root=new T.Group(),bowl=vessel(),fire=coalFire();
  root.name='brazier';root.position.fromArray(brazierPoint);
  root.add(bowl,fire.bed,fire.flames,fire.glow);
  return {root,bowl,...fire,dispose(){
    fire.dispose();
    bowl.geometry.dispose();bowl.material.dispose();
  }};
}

function apron(g:Inlay,x:number,z:number,height:number,width:number,edgeZ:number,offset=0){
  for(const s of [-1,1]){
    for(const side of [-1,1]){
      g.box([offset+x*s,-height/2-.033,z*side],[width,height,width],wood,.004);
      g.box([offset+x*s,-height+.01,z*side],[width+.003,.011,width+.003],edge);
      g.box([offset+x*s,-height-.012,z*side],[width+.004,.004,width+.004],gold);
      g.line([[offset+x*s,-.13,z*side],[offset+(x-.104)*s,-.044,z*side]],.011,dark);
    }
    g.box([offset,-.058,z*s],[2*x-.021,.024,.016],dark);
    g.box([offset,-.047,edgeZ*s],[2*x,.003,.003],gold);
    for(const j of [-1,0,1]){
      g.box([offset+j*x*.46,-.056,(z+.009)*s],[.021,.021,.005],edge,0,pi/4);
      g.box([offset+j*x*.46,-.056,(z+.012)*s],[.011,.011,.005],gold,0,pi/4);
    }
  }
}

// The three supports are independent of the animated lid, cloth and
// manuscript. Each has a single vertex-coloured draw.
export function manuscriptFurniture(){
  const linen=new Inlay(),lid=new Inlay(),desk=new Inlay(),board=new Inlay();
  linen.box([.074,0,0],[.623,.046,.221],wood,.006);
  linen.box([.074,-.043,0],[.578,.042,.194],dark,.004);
  linen.box([.074,-.014,0],[.627,.004,.225],edge);
  linen.box([.074,.021,0],[.583,.005,.209],edge);
  apron(linen,.207,.052,.807,.034,.098,.074);
  linen.box([-.046,.042,0],[.346,.038,.247],edge,.002);
  for(const d of [-1,1]){
    linen.box([-.046,.073,.117*d],[.349,.076,.012],wood);
    linen.box([-.046+.169*d,.073,0],[.011,.076,.229],wood);
    for(const end of [-1,1]){
      linen.box([-.046+end*.154,.072,.124*d],[.014,.075,.004],gold);
      linen.box([-.046+end*.154,.089,.126*d],[.006,.006,.003],highlight);
    }
  }
  linen.box([-.046,.061,0],[.322,.003,.219],'#b08c59');
  lid.box([0,0,-.117],[.352,.019,.242],wood,.003);
  lid.box([0,0,-.241],[.047,.027,.009],gold);
  lid.box([0,-.012,-.123],[.312,.009,.197],gold);
  lid.box([0,-.019,-.123],[.281,.009,.177],dark);
  for(const s of [-1,1]){
    lid.box([0,-.024,-.123+s*.079],[.261,.001,.002],gold);
    lid.box([s*.13,-.024,-.123],[.002,.001,.158],gold);
    lid.add(new T.BoxGeometry(.025,.001,.025),edge,[s*.114,-.024,-.123],[0,pi/4,0]);
  }
  board.box([0,0,0],[.244,.046,.193],wood,.004);
  board.box([0,-.009,0],[.246,.004,.195],gold);
  for(const s of [-1,1]){
    board.box([.061*s,-.333,0],[.033,.614,.161],dark,.005);
    board.box([.061*s,-.621,0],[.042,.026,.173],wood);
    board.box([.061*s,-.602,0],[.041,.005,.172],gold);
    board.box([.061*s,-.067,0],[.044,.033,.172],wood);
    board.box([.061*s,-.081,0],[.045,.004,.173],edge);
  }
  desk.box([0,0,0],[.465,.042,.331],wood,.005);
  desk.box([0,-.038,0],[.44,.036,.313],dark);
  desk.box([0,.022,0],[.429,.006,.293],edge,.002);
  apron(desk,.204,.14,.293,.031,.157);
  const chest=linen.mesh('linen-box',.705,.106),hinge=lid.mesh('linen-box-lid',.668,.119);
  const rest=board.mesh('manuscript-board',.657,.096),low=desk.mesh('low-table',.733,.112);
  chest.position.set(.886,.841,.377);
  hinge.position.set(-.046,.117,.119);
  rest.position.set(.169,.642,.146);
  for(const m of [chest,hinge,rest,low])m.castShadow=true;
  chest.add(hinge);
  return {chest,hinge,rest,low,dispose(){
    for(const m of [chest,hinge,rest,low]){m.geometry.dispose();m.material.dispose()}
  }};
}
