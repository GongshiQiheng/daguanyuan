import type {Performance} from './director';
import type {RepertoryActor} from './data';
import type {Contact} from './movement';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const hand=(side:Contact['side'],point:XYZ,weight:number,curl=.28):Contact=>({side,point,weight,curl});
const blend=(a:XYZ,b:XYZ,s:number):XYZ=>[mix(a[0],b[0],s),mix(a[1],b[1],s),mix(a[2],b[2],s)];
export const lampDesk:XYZ=[-.147,.85,.253];
export const giftsDesk:XYZ=[-.161,.894,.276];
export const rockSeats:XYZ[]=[[-.451,.471,1.245],[.472,.471,1.314]];

export function rainMoment(p:Performance){
  const b=p.beat.id;
  switch(p.scene.id){
    case 'original80.045.revisit':if(b==='moment')return 'lamp';break;
    case 'original80.045.swallows':if(b==='suggest'||b==='confide')return b;break;
    case 'original80.045.delivery':if(b==='night')return 'parcels';break;
    case 'cheng120.087.revisit':if(b==='moment')return 'listen';break;
  }
}

// 045 p12. The indoor lamp is raised by its stem. The hand crosses the
// light path, short of the flame and of Daiyu's seated face. The round
// glass lantern she offers him on leaving belongs to a later passage.
export function readingLight(t:number){
  const lift=ease(t,.095,.369)-.754*ease(t,.791,1);
  const cover=between(t,.272,.927,.186);
  const foot=blend([-.133,lampDesk[1],.236],[-.067,.992,.254],lift);
  const [x,y,z]=foot;
  const grip:XYZ=[x-.019,y+.083,z-.03];
  const flame:XYZ=[x+.006,y+.202,z];
  const cheek:XYZ=[.217,1.122,.093];
  const shade=blend([-.048,1.028,.045],blend(flame,cheek,.44),cover);
  // Shift the metacarpals down. The span between fingers, rather than
  // the wrist joint, is what eclipses the flame.
  shade[1]-=.037*cover;
  return {foot,grip,flame,cheek,shade,lift,cover};
}

const cough=(t:number)=>between(t,.167,.35,.079)+.849*between(t,.322,.49,.081);
export const stringBreak=.573;
export const leave=(t:number)=>ease(t,.689,.989);
export function rainMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined {
  const id=a.id;
  switch(rainMoment(p)){
    case 'lamp': {
      const {cover,lift}=readingLight(t);
      if(id==='baoyu')return forward(-.337,-.015,.958,0,.042+.333*lift,.337+.156*cover);
      if(id==='daiyu')return forward(.294,.033,-.785,0,-.338-.165*lift,-.156-.199*cover);
      break;
    }
    case 'parcels': {
      const notice=between(t,.357,.731,.157),thanks=between(t,.624,.889,.133);
      if(id==='daiyu')return forward(.322,-.046,-.838,0,-.687+.604*notice,.027+.345*notice+.219*thanks);
      break;
    }
    case 'suggest':
      if(id==='baochai')return forward(-.423,.009,.783,0,.019,.047+.134*between(t,.419,.648,.104));
      if(id==='daiyu')return forward(.424,.045,-.781,0,.04+.44*between(t,.101,.591),.066+.166*cough(t));
      break;
    case 'confide': {
      const lower=between(t,.109,.869,.212);
      if(id==='baochai')return forward(-.423,.009,.783,0,.034,.077+.103*between(t,.59,.854));
      if(id==='daiyu')return forward(.424,.045,-.781,0,.052+.347*lower,.119+.211*lower);
      break;
    }
    case 'listen': {
      const snap=between(t,stringBreak,.686,.043),turn=ease(t,.58,.745),go=leave(t);
      // Rise towards the window, then round the front of the stone before
      // turning back onto the path. The hem must clear its projecting lip.
      if(id==='miaoyu')return forward(rockSeats[0][0]+.149*between(t,.578,.791,.103)-2.79*go,
        rockSeats[0][2]-.366*between(t,.589,.879,.116)+.834*ease(t,.79,.989),2.297+2.623*turn,.952*between(t,.677,.998,.079),
        .317-.427*ease(t,.393,.506)+.29*turn,-.038-.127*snap+.089*turn);
      if(id==='baoyu')return forward(rockSeats[1][0],rockSeats[1][2],-2.27+1.319*ease(t,.479,.82),0,
        -.34+.486*between(t,.466,.783,.107)-.203*turn+.186*go,.035+.074*ease(t,.677,.896)-.132*snap);
      break;
    }
  }
}

export function rainContacts(p:Performance,id:string,t:number):Contact[]{
  switch(rainMoment(p)){
    case 'lamp':
      if(id==='baoyu'){
        const {grip,shade}=readingLight(t);
        return [hand('left',grip,ease(t,0,.095),.761),hand('right',shade,between(t,.169,.986,.128),.046)];
      }
      if(id==='daiyu')return [hand('left',[.087,.871,.266],1,.145),hand('right',[.261,.858,.321],1,.202)];
      break;
    case 'parcels':
      if(id==='daiyu')return [
        hand('left',[.059,1.018,.185],between(t,.292,.777,.183),.149),
        hand('right',blend([.223,1.028,.212],[.189,1.143,.127],ease(t,.549,.719)),1,.207)];
      break;
    case 'suggest':
      if(id==='daiyu')return [
        hand('right',[.307,1.296-.027*cough(t),.181],between(t,.063,.611,.126),.441),
        hand('left',[.307,1.137,.126],between(t,.093,.648,.166))];
      if(id==='baochai')return [hand('right',[-.078,1.117+.096*ease(t,.428,.719),.127],between(t,.294,.993,.217),.175)];
      break;
    case 'confide':
      if(id==='daiyu')return [hand('right',[.313,1.159,.137],between(t,.004,.626,.147)),
        hand('left',[.123,1.003+.051*ease(t,.255,.65),.146],between(t,.292,.931,.197),.17)];
      if(id==='baochai')return [hand('right',[-.092,1.106,.127],ease(t,.643,.91),.218)];
      break;
    case 'listen': {
      const recoil=between(t,stringBreak,.752,.055);
      if(id==='miaoyu')return [hand('right',[-.516,.538+.169*recoil,1.095],1-ease(t,.547,.623),.15),
        hand('left',[-.289,1.018+.123*recoil,1.186],between(t,.36,.633,.093),.297)];
      if(id==='baoyu'){
        const reach=ease(t,.616,.767);
        return [hand('left',[.584,.579,1.127],1-ease(t,.493,.62),.21),
          hand('right',[.17-.083*reach,1.025+.085*reach,1.292+.129*reach],between(t,.485,.986,.153),.168)];
      }
      break;
    }
  }
  return [];
}

export function rainAngle(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const key=rainMoment(p);
  if(!key)return;
  const tall=aspect<.87;
  if(lens==='wide')return key==='listen'?compose([-.1,1.517,5.02],[-.18,.974,1.145],33):
    compose([.213,1.55,3.712],[key==='parcels'?-.364:-.178,.984,-.057],34);
  if(lens==='portrait'){
    if(key==='lamp')return compose([-.363,1.365,1.189],[.173,1.114,.082],28);
    if(key==='parcels')return compose([-.502,1.514,1.34],[.24,1.341,.048],28);
    if(key==='suggest')return compose([.275,1.556,1.259],[-.324,1.368,.065],28);
    if(key==='confide')return compose([-.27,1.517,1.278],[.327,1.346,.044],28);
  }
  switch(key){
    case 'lamp': {
      const look=ease(t,.037,.533),smile=ease(t,.723,.944);
      return compose(blend([-.166,1.32,2.615],[.228-.328*smile,1.406,1.614+.256*smile],look),
        blend([-.259,1.143,.061],[.024-.096*smile,1.334+.013*smile,.103],look),34-4*look+(tall?2:0));
    }
    case 'parcels': {
      const pan=ease(t,.163,.587),thanks=ease(t,.602,.943);
      return compose(blend([-.899,1.388,1.1],[-.134-.269*thanks,1.518,1.944-.649*thanks],pan),
        blend([-1.034,1.37,-.795],[.018+.226*thanks,1.219+.178*thanks,.162-.142*thanks],pan),
        32+3*pan-8*thanks);
    }
    case 'suggest':case 'confide': {
      const listen=key==='confide',change=ease(t,.382,.754);
      const side=listen?1-2*change:2*change-1;
      const closer=listen?.586+.321*Math.cos(t*pi*2):.189;
      return compose([-.296*side,1.487,2.206-.723*closer],[.305*closer*side,1.347+.052*closer,.063],31-3*closer);
    }
    case 'listen': {
      // An empty window identifies the source of the sound. The reverse
      // angle shows only the two listeners; nothing identifies a performer.
      if(t<.208)return compose([-.063,1.491,4.52-.453*ease(t,0,.208)],[0,1.202,1.293],32);
      if(t<.596){
        const hear=ease(t,.246,.495);
        return compose([.025-.094*hear,1.303,-.927+.761*hear],[-.012-.335*hear,1.142,1.187],30-4*hear);
      }
      const follow=between(t,.609,.86,.11),remain=ease(t,.766,.95);
      return compose([-.088-.561*follow,1.529,3.907-1.104*remain],
        [-.208-.325*follow+.62*remain,1.188+.144*follow,1.344],32-5*remain);
    }
  }
}
const pi=Math.PI;
