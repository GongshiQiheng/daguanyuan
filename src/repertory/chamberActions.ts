import {between,clamp,compose,ease,forward,sceneCode,type Frame,type Lens,type PoseMark,type XYZ} from './staging';
import type {Performance} from './director';
import type {RepertoryActor} from './data';
import type {Contact} from './movement';

/** Absolute coordinates in the small sets, in metres. All curves are
 * seekable, including the moment a prop is no longer attached to its owner. */
export const caseRelease=.711;
export const heldInk:XYZ=[.021,.735,.603];
export function schoolAt(t:number){
  const fly=clamp((t-.073)/.204);
  const scatter=clamp((t-.277)/.161);
  const lift=ease(t,.594,.698),swing=clamp((t-.647)/(caseRelease-.647));
  const hurl=clamp((t-caseRelease)/.204);
  const stone:XYZ=[-2.042+1.97*fly+.2*scatter,1.178+.573*fly-.957*fly*fly-.054*scatter+.155*scatter*(1-scatter)*4,.54+.277*fly+.058*scatter];
  // The missile lands on the books. The boys fight over a different,
  // stationary inkstone at the near edge before Jia Jun seizes the case.
  const casePoint:XYZ=[-.496+.057*lift-.158*swing*swing-1.493*hurl,
    .786+.299*lift+.08*swing+.377*hurl-.793*hurl*hurl,.684-.131*lift+.024*swing+.178*hurl];
  const tilt=.143*lift+.116*swing+2.883*hurl;
  const handle=(side:number):XYZ=>[casePoint[0]+side*.148*Math.cos(tilt),casePoint[1]+side*.148*Math.sin(tilt),casePoint[2]-.037];
  return {fly,scatter,hurl,stone,casePoint,tilt,left:handle(-1),right:handle(1)};
}
export function mirrorAt(t:number){
  const lift=ease(t,.05,.242),fear=between(t,.359,.76,.118),peek=ease(t,.755,.9);
  const hand:XYZ=[.087,.641+.302*lift-.199*fear,.232+.126*lift-.215*fear];
  return {hand,turn:Math.PI*(1-lift+peek),lower:fear};
}
export function candleAt(t:number) {
  const slide=ease(t,.271,.391),fall=ease(t,.372,.518);
  const base:XYZ=[-.198+.34*slide+.087*fall,.814-.735*fall*fall,.427+.119*fall];
  const tilt=-1.461*fall;
  const rim:XYZ=[base[0]-.091*Math.cos(tilt)-.142*Math.sin(tilt),
    base[1]-.091*Math.sin(tilt)+.142*Math.cos(tilt),base[2]];
  return {base,rim,tilt,light:1-ease(t,.379,.432)};
}
export function brothAt(t:number) {
  const offer=ease(t,.059,.347),tip=between(t,.379,.756,.103),withdraw=ease(t,.584,.824);
  const bowl:XYZ=[-.612+.144*offer-.241*withdraw,1.016-.046*offer+.032*tip+.064*withdraw,.255+.034*offer];
  const reach=ease(t,.25,.379),loss=ease(t,.496,.732);
  const hand:XYZ=[-.267-.092*reach+.083*loss,.778+.225*reach-.106*tip-.12*loss,.266+.023*reach+.034*loss];
  const tilt=-1.16*tip;
  // Both hands stay on opposite sides of the vessel, not in the soup.
  const edge=(side:number):XYZ=>[bowl[0]-.022*Math.cos(tilt)-.012*Math.sin(tilt),
    bowl[1]-.022*Math.sin(tilt)+.012*Math.cos(tilt),bowl[2]+side*.084];
  const lip:XYZ=[bowl[0]+.105*Math.cos(tilt)-.043*Math.sin(tilt),bowl[1]+.105*Math.sin(tilt)+.043*Math.cos(tilt),bowl[2]];
  return {bowl,hand,tip,offer,withdraw,tilt,left:edge(1),right:edge(-1),lip};
}
export function purseAt(t:number){
  const cast=clamp((t-.111)/.144),flight=clamp((t-.255)/.158);
  const take=ease(t,.602,.824);
  const point:XYZ=[
    -.561+.253*cast*cast+.45*flight-.063*take,
    .993+.169*cast*cast+.263*flight-1.376*flight*flight+1.126*take,
    .367+.04*cast*cast+.116*flight-.211*take,
  ];
  const rest=ease(t,.313,.413)-ease(t,.529,.649);
  return {point,rest,flight,take};
}
export function altarAt(t:number){
  const plant=ease(t,.028,.207);
  const tip:XYZ=[-.412+.315*plant,1.046-.181*plant+.107*Math.sin(plant*Math.PI),-.038-.122*plant];
  const tilt=.382*(plant-1);
  const hand:XYZ=[tip[0]-.151*Math.sin(tilt),tip[1]+.151*Math.cos(tilt),tip[2]];
  return {tip,plant,tilt,hand};
}

export function chamberMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const key=sceneCode(p.scene),id=a.id;
  if(key==='009.revisit')return id==='jiajun'?forward(-.344,.369,.242-.784*ease(t,.459,.73),0,.133,.278*between(t,.212,.725)):
    forward(.257,.361,-.287,0,-.28,.271*between(t,.196,.785));
  if(key==='012.revisit')return forward(-.103,-.046,.169,0,.095-.317*between(t,.364,.738),.17+.413*between(t,.398,.798,.151));
  if(key==='025.lamp'){
    if(id==='jiahuan')return forward(-.334,.214,.555-.646*ease(t,.426,.598),0,.127,.246*between(t,.164,.604));
    if(id==='baoyu')return forward(.499+.11*ease(t,.363,.47),.166,-.469+1.267*ease(t,.347,.487),0,-.272,.107+.191*ease(t,.404,.517));
    if(id==='zhaoyiniang')return forward(-1.122-.833*(1-ease(t,.532,.773)),-1.017,.867,between(t,.507,.786),.117,.14);
    return forward(.224,-1.21,-.046-.871*ease(t,.443,.746),0,-.027,.115);
  }
  if(key==='035.revisit'){
    const turn=ease(t,.343,.531);
    return id==='yuchuan'?forward(-.721,.136,1.053,0,-.833+.941*turn,.235*turn):
      forward(-.034,-.037,-.625,0,.936-1.217*turn,.051+.104*turn);
  }
  if(key==='043.revisit')return id==='baoyu'?forward(-.527,-.333,.744+.48*ease(t,.367,.555),0,.216,.183+between(t,.21,.451)*.221):
    forward(.634,.338,-1.978,0,.127,.196);
  if(key==='074.pouch'){
    if(id==='wangfuren')return forward(-.679,.174,.79,0,.055,.084+.131*between(t,.262,.619));
    const move=ease(t,.314,.522);
    return forward(.873-.32*move,.043+.147*move,-.919,between(t,.319,.519,.068),-.054,.13+.223*between(t,.336,.862));
  }
}

export function chamberAngle(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(lens!=='director')return;
  const key=sceneCode(p.scene);
  if(key==='009.revisit'){
    const close=between(t,.154,.586,.168);
    const follow=ease(t,.663,.923);
    return compose([-.432+.144*close-1.087*follow,1.539+.361*close+.137*follow,3.191-.986*close+.258*follow],
      [-.059-.147*ease(t,.44,.83)-(aspect<1?1.44:1.024)*follow,1.04-.284*close-.093*follow,.419+.322*close],31);
  }
  if(key==='012.revisit'){
    const reveal=between(t,.047,.538,.135);
    return compose([.444,1.274,2.476-1.427*reveal],[.023,.961+.109*reveal,.106+.131*reveal],31+4*reveal);
  }
  if(key==='019.revisit') {
    const tale=between(t,.13,.795,.175);
    return compose([.027,1.378,3.328-.953*tale],[.06,1.183+.202*tale,.111],34);
  }
  if(key==='025.lamp'){
    const push=between(t,.127,.515,.159);
    const cut=ease(t,.404,.597);
    if(cut===1)return compose([.146,1.492,.291],[-.486,1.228,-1.097],52);
    return compose([.347,1.305,3.507-1.366*push],[-.061,1.193-.191*push,.167],34);
  }
  if(key==='035.revisit'){
    const detail=between(t,.164,.769,.199);
    return compose([-.022,1.455,3.128-1.386*detail],[-.519+.103*detail,1.123-.139*detail,.114+.197*detail],31);
  }
  if(key==='043.revisit')return compose([.02-.578*t,1.464,3.771],[-.077,.983-.23*ease(t,.417,.704),.024],34);
  if(key==='074.pouch'){
    const follow=between(t,.232,.808,.17);
    const back=ease(t,.844,.991);
    return compose([-.223,1.331+.309*follow,3.424-1.222*follow-.854*back],
      [-.304+.381*follow-.109*back,1.089-.847*follow+.244*back,.169+.275*follow],aspect<1?36:33);
  }
}

export function chamberContacts(p:Performance,id:string,t:number):Contact[]{
  const key=sceneCode(p.scene),out:Contact[]=[];
  const grip=(side:Contact['side'],point:XYZ,weight=1,curl=.644)=>{if(weight>0)out.push({side,point,weight,curl})};
  if(key==='009.revisit'){
    const [x,y,z]=heldInk;
    if(id==='jiajun'){
      const {left,right}=schoolAt(Math.min(t,caseRelease));
      const free=1-ease(t,caseRelease,.805);
      grip('right',[x-.076,y+.023,z],between(t,.273,.517,.093));
      grip('left',left,ease(t,.439,.568)*free);
      grip('right',right,ease(t,.518,.59)*free);
    }else if(id==='jialan'){
      grip('left',[x+.022,y+.044,z],ease(t,.356,.451),.053);
      grip('right',[.142,1.022,.472],between(t,.441,.897),.156);
    }
  }
  if(key==='012.revisit'&&id==='jiarui'){
    const {hand:[x,y,z]}=mirrorAt(t);
    grip('right',[x,y,z],1,.871);
    grip('left',[x-.083,y+.127,z+.024],between(t,.347,.779),.093);
  }
  if(key==='019.revisit'){
    if(id==='baoyu')grip('right',[-.285,1.185+.18*between(t,.285,.753),.602],between(t,.043,.887),.435);
  }
  if(key==='025.lamp'){
    if(id==='jiahuan')grip('right',candleAt(Math.min(.384,t)).rim,ease(t,.061,.233)*(1-ease(t,.384,.481)),.15);
    if(id==='baoyu')grip('left',[.652,1.347,.347],between(t,.335,.651,.091),.077);
    if(id==='wangfuren')grip('left',[-.236,1.274,-.999],between(t,.636,.983,.143),.172);
  }
  if(key==='035.revisit'){
    const {left,right,hand}=brothAt(t);
    if(id==='yuchuan'){
      grip('right',right,1,.695);
      grip('left',left,1,.365);
    }
    if(id==='baoyu')grip('left',hand,1,.211);
  }
  if(key==='043.revisit'&&id==='baoyu'){
    grip('right',altarAt(t).hand,1-ease(t,.218,.303),.954);
  }
  if(key==='074.pouch'){
    if(id==='wangfuren')grip('right',purseAt(Math.min(t,.255)).point,1-ease(t,.266,.365));
    else if(id==='wangxifeng')grip('left',purseAt(Math.max(t,.456)).point,ease(t,.419,.559),.617);
  }
  return out;
}
