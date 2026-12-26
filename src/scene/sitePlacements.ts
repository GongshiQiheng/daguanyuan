import {arrival,creekView} from '../repertory/creekArrival';
import {studyAngle,basketShot} from '../repertory/studyVisitsCamera';
import {titleShot} from '../repertory/studyVisitsPen';
import {manuscriptFrame} from '../repertory/manuscript';
import {ease,mix} from '../repertory/staging';
import {bambooCourtShots,listenFrame} from './bambooCourtShots';
import {festivalShots,festivalAngle} from './festivalShots';
import {towerShots} from './towerShots';
import {pictureShots,pictureLens} from './pictureShots';
import {pavilionShots} from './pavilionShots';
import type {GardenSeason} from './seasonMaterials';
import type {ScenePlace,Vec3} from '../data/types';
import type {SiteShot} from '../repertory/court';

// One metre on the stage = one metre in the courtyard. Local camera,
// scenery and blocking are an interpretation, never historical evidence.
export type Placement={
  base:Vec3;yaw:number;eye:Vec3;aim:Vec3;night:boolean;season:GardenSeason;indoor?:boolean;spread?:number;
};
function study(eye:Vec3,aim:Vec3,spread=.34,night=false,season:GardenSeason='autumn'):Placement{
  return {base:[.28,.588,-8.32],yaw:0,eye,aim,spread,night,season,indoor:true};
}
function chamber(eye:Vec3,aim:Vec3,spread=.34,night=true):Placement{
  return {base:[-.27,.587,-10.32],yaw:0,eye,aim,spread,night,season:night?'winter':'autumn',indoor:true};
}
function sickroom(eye:Vec3,aim:Vec3,spread:number,night=false):Placement{
  return {base:[-.141,.588,-8.01],yaw:0,eye,aim,spread,night,season:'spring',indoor:true};
}
function lodge(eye:Vec3,aim:Vec3,spread=.34):Placement{
  return {base:[0,.53,-4.98],yaw:.12,eye,aim,spread,night:false,season:'winter',indoor:true};
}
const shots:Record<string,Placement>={
  'original80.026.closed-door/call-1':{
    base:[0,.226,13.026],yaw:0,eye:[2.46,1.65,15.77],aim:[0,1.18,13.68],night:true,season:'spring',
  },
  'original80.026.closed-door/call-2':{
    base:[0,.226,13.026],yaw:0,eye:[1.63,1.66,10.16],aim:[-.36,1.194,12.18],night:true,season:'spring',
  },
  'original80.026.closed-door/reply-2':{
    base:[0,.226,13.026],yaw:0,eye:[2.05,1.63,14.69],aim:[0,1.37,13.69],night:true,season:'spring',
  },
  'original80.026.closed-door/laughter':{
    base:[0,.226,13.026],yaw:0,eye:[1.216,1.65,16.642],aim:[.206,1.36,13.748],night:true,season:'spring',spread:.352,
  },
  'original80.027.farewell/part':{
    base:[0,.226,13.026],yaw:0,eye:[.035,1.706,17.485],aim:[.11,1.168,13.482],night:true,season:'spring',spread:.448,
  },
  ...festivalShots,
  ...towerShots,
  ...pictureShots,
  ...pavilionShots,
  ...bambooCourtShots,
  'original80.040.plain-room/moment':{
    base:[5.67,.587,-12.46],yaw:.247,eye:[6.542,2.229,-8.019],aim:[5.702,1.622,-12.22],spread:.352,indoor:true,night:false,season:'autumn',
  },
  'original80.041.granny-sleep/moment':{
    base:[.879,.587,-10.194],yaw:.077,eye:[.392,2.269,-6.458],aim:[.521,1.474,-10.305],spread:.376,indoor:true,night:false,season:'autumn',
  },
  'original80.070.peach-club/moment':{
    base:[.23,.53,-8.177],yaw:0,eye:[-.166,2.227,-4.205],aim:[.232,1.532,-8.015],spread:.375,indoor:true,night:false,season:'spring',
  },
  'original80.076.miaoyu-arrives/voice':{
    base:[-1.36,.025,5.34],yaw:Math.PI,eye:[-.764,1.576,2.214],aim:[-1.322,.987,5.529],night:true,season:'autumn',spread:.321,
  },
  'original80.076.miaoyu-arrives/appear':{
    base:[-1.36,.025,5.34],yaw:Math.PI,eye:[-1.462,1.69,1.459],aim:[-1.281,1.05,5.775],night:true,season:'autumn',spread:.36,
  },
  'original80.076.miaoyu-arrives/invite':{
    base:[-1.36,.025,5.34],yaw:Math.PI,eye:[-.453,1.523,1.577],aim:[-1.39,1.104,5.677],night:true,season:'autumn',spread:.358,
  },
  'cheng120.097.revisit/old-cloth':sickroom([.297,2.223,-4.495],[-.041,1.564,-7.964],.345),
  'cheng120.097.revisit/burn-cloth':sickroom([.707,2.164,-5.569],[-.311,1.494,-7.795],.314),
  'cheng120.097.revisit/burn-pages':sickroom([.593,2.076,-5.674],[-.243,1.462,-7.754],.328),
  'cheng120.097.revisit/remains':sickroom([.151,2.558,-4.213],[.152,1.373,-7.549],.387),
  'cheng120.098.revisit/moment':sickroom([.786,2.237,-3.483],[-.04,1.511,-8.045],.412,true),
  'cheng120.112.revisit/moment':{
    base:[0,.587,-5.95],yaw:Math.PI,eye:[.756,2.197,-9.958],aim:[.257,1.671,-5.601],night:false,season:'autumn',indoor:true,spread:.331,
  },
  'original80.037.poetry-club/gather':{
    base:[-4.91,.587,-7.912],yaw:1.026,eye:[.205,2.873,-5.616],aim:[-4.819,1.523,-8.193],night:false,season:'autumn',indoor:true,spread:.633,
  },
  'original80.040.visit-bamboo/books':study([.683,2.219,-3.832],[.33,1.605,-8.209],.401),
  'original80.040.visit-bamboo/name':study([.187,2.243,-4.136],[.227,1.638,-8.207],.343),
  'original80.040.window-gauze/gauze':study([.738,2.172,-5.324],[.267,1.719,-8.229],.378),
  'original80.059.revisit/moment':study([.369,2.451,-3.96],[.26,1.658,-8.132],.345,false,'spring'),
  'original80.064.revisit/moment':study([1.142,2.792,-4.364],[.32,1.586,-8.165],.36,false,'summer'),
  'original80.074.search-bamboo/spare':study([.915,2.398,-4.737],[.261,1.473,-8.122],.303,true),
  'original80.074.search-bamboo/search':study([-.234,2.731,-3.915],[.242,1.512,-8.081],.339,true),
  'original80.077.expulsion/moment':chamber([-.728,2.267,-6.91],[-.28,1.617,-10.112],.303,false),
  'cheng120.086.revisit/moment':study([.1,2.602,-4.624],[.259,1.641,-8.117],.324),
  'cheng120.091.revisit/moment':study([.746,2.205,-4.91],[.306,1.65,-8.175],.29),
  'cheng120.092.school-leave/ask':chamber([.135,2.344,-6.899],[-.579,1.62,-10.189],.284),
  'cheng120.092.school-leave/study':chamber([-1.305,2.597,-7.541],[-.563,1.645,-10.172],.302),
  'cheng120.092.school-leave/rest':chamber([.233,2.377,-6.212],[-.038,1.598,-10.152],.366),
  'cheng120.092.school-leave/tease':chamber([-.954,2.302,-6.323],[-.21,1.65,-10.169],.329),
  'cheng120.092.school-leave/word':chamber([-.206,2.378,-7.283],[-.561,1.665,-10.219],.274),
  'cheng120.092.school-leave/joy':chamber([.533,2.312,-7.064],[-.547,1.659,-10.207],.289),
  'cheng120.094.revisit/moment':chamber([-.772,2.635,-6.048],[-.221,1.588,-10.156],.352,false),
  'cheng120.098.last-words/moment':study([.173,2.218,-4.072],[.278,1.63,-8.216],.354,false,'spring'),
  'original80.037.plan-chrysanthemum/moment':{
    base:[1.84,.08,5.4],yaw:.47,eye:[4.41,1.63,8.29],aim:[1.84,.87,5.4],night:true,season:'autumn',
  },
  'original80.040.visit-bamboo/slip':{
    base:[2.57,.08,5.48],yaw:.54,eye:[4.62,1.78,9.47],aim:[2.58,.746,5.5],night:false,season:'autumn',
  },
  'original80.048.learn-poetry/ask':{
    base:[2.17,.08,2.75],yaw:-.33,eye:[.64,1.49,6.14],aim:[2.17,.88,2.75],night:true,season:'autumn',
  },
  'original80.048.rhyme/pace':{
    base:[3.38,.08,4.37],yaw:-1.3,eye:[.5,1.37,8.51],aim:[2.38,.813,4.71],night:false,season:'autumn',
  },
  'original80.017.naming-path/moment':{
    base:[-1.2,0.08,1.32],yaw:-0.14,eye:[-1.66,1.56,4.6],aim:[-1.2,0.94,1.32],night:false,season:'spring',
  },
  'original80.048.learn-poetry/teach':{base:[0.28,0.588,-8.32],yaw:0,eye:[-0.1,2.268,-3.983],aim:[0.28,1.618,-8.22],night:true,season:'autumn',indoor:true,spread:0.327},
  'original80.048.learn-poetry/return':{base:[0.28,0.588,-8.32],yaw:0,eye:[0.25,2.208,-4.69],aim:[0.28,1.658,-8.32],night:false,season:'autumn',indoor:true,spread:0.293},
  'original80.048.learn-poetry/review':{base:[0.28,0.588,-8.32],yaw:0,eye:[0.665,2.468,-3.9],aim:[0.3,1.658,-8.57],night:false,season:'autumn',indoor:true,spread:0.315},
  'original80.034.revisit/deliver':{base:[0.28,0.588,-8.32],yaw:0,eye:[0.31,2.228,-4.96],aim:[0.28,1.618,-8.3],night:true,season:'summer',indoor:true,spread:0.293},
  'original80.034.revisit/inscribe':{base:[0.28,0.588,-8.32],yaw:0,eye:[1.16,2.468,-5.09],aim:[0.21,1.628,-8],night:true,season:'summer',indoor:true,spread:0.31},
  'original80.074.search-chest/arrive':{base:[0.043,0.587,-11.07],yaw:0,eye:[0.063,2.397,-3.083],aim:[0.061,1.524,-10.695],night:true,season:'autumn',indoor:true,spread:0.342},
  'original80.074.search-chest/open':{base:[0.043,0.587,-11.07],yaw:0,eye:[-0.637,2.447,-6.19],aim:[-0.449,1.447,-10.76],night:true,season:'autumn',indoor:true,spread:0.355},
  'original80.074.search-chest/empty':{base:[0.043,0.587,-11.07],yaw:0,eye:[2.107,3.847,-7.412],aim:[0.096,1.223,-10.317],night:true,season:'autumn',indoor:true,spread:0.35},
  'original80.063.flower-lots/draw':{base:[-0.27,0.587,-10.32],yaw:0,eye:[0.05,2.267,-6.99],aim:[-0.27,1.657,-10.07],night:true,season:'summer',indoor:true,spread:0.293},
  'original80.063.flower-lots/sing':{base:[-0.27,0.587,-10.32],yaw:0,eye:[-0.24,2.217,-7],aim:[-0.27,1.647,-10.16],night:true,season:'summer',indoor:true,spread:0.293},
  'original80.063.flower-lots/return':{base:[-0.27,0.587,-10.32],yaw:0,eye:[0.04,2.417,-6.34],aim:[-0.252,1.597,-10.19],night:true,season:'summer',indoor:true,spread:0.293},
  'original80.037.poetry-club/roles':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[3.246,2.09,-9.42],aim:[-1.524,1.36,-9.37],night:false,season:'autumn',indoor:true,spread:0.34},
  'original80.037.poetry-club/rhyme':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[2.096,2.197,-9.49],aim:[-1.364,1.617,-9.32],night:false,season:'autumn',indoor:true,spread:0.293},
  'original80.037.poetry-club/timer':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[3.156,2.477,-8.91],aim:[-1.384,1.607,-9.127],night:false,season:'autumn',indoor:true,spread:0.355},
  'original80.037.poetry-club/transcribe':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[2.236,2.547,-10.06],aim:[-1.254,1.607,-8.94],night:false,season:'autumn',indoor:true,spread:0.327},
  'original80.037.poetry-club/first-drafts':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[2.736,2.377,-9.73],aim:[-1.314,1.617,-9.35],night:false,season:'autumn',indoor:true,spread:0.319},
  'original80.037.poetry-club/finish':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[2.826,2.427,-8.86],aim:[-1.334,1.627,-9.28],night:false,season:'autumn',indoor:true,spread:0.315},
  'original80.037.poetry-club/judge':{base:[-1.524,0.587,-9.32],yaw:Math.PI/2,eye:[2.866,2.507,-8.64],aim:[-1.704,1.607,-9.3],night:false,season:'autumn',indoor:true,spread:0.342},
  'original80.040.granny-banquet/plan':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[5.85,2.267,-9.5],aim:[1.55,1.637,-9.32],night:false,season:'autumn',indoor:true,spread:0.335},
  'original80.040.granny-banquet/whisper':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[5.08,2.197,-9.38],aim:[1.54,1.607,-9.32],night:false,season:'autumn',indoor:true,spread:0.293},
  'original80.040.granny-banquet/pause':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[5.94,2.197,-9.21],aim:[1.6,1.539,-9.32],night:false,season:'autumn',indoor:true,spread:0.329},
  'original80.040.granny-banquet/laugh':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[5.73,2.697,-7.74],aim:[1.54,1.508,-9.074],night:false,season:'autumn',indoor:true,spread:0.361},
  'original80.040.granny-banquet/egg':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[6,2.497,-9.75],aim:[2.09,1.327,-9.36],night:false,season:'autumn',indoor:true,spread:0.337},
  'original80.040.granny-banquet/explain':{base:[1.42,0.587,-9.32],yaw:Math.PI/2,eye:[5.98,2.297,-8.78],aim:[1.56,1.559,-9.32],night:false,season:'autumn',indoor:true,spread:0.335},
  'original80.076.tea/find':{base:[0.47,0.588,-8.42],yaw:Math.PI/2,eye:[8.21,2.398,-8.49],aim:[0.62,1.573,-8.42],night:true,season:'autumn',indoor:true,spread:0.344},
  'original80.076.tea/copy':{base:[0.47,0.588,-8.42],yaw:Math.PI/2,eye:[4.78,2.348,-8.29],aim:[0.65,1.638,-8.42],night:true,season:'autumn',indoor:true,spread:0.316},
  'original80.076.tea/write':{base:[0.47,0.588,-8.42],yaw:Math.PI/2,eye:[4.72,2.528,-8.69],aim:[0.64,1.598,-8.42],night:true,season:'autumn',indoor:true,spread:0.325},
  'original80.076.tea/pass':{base:[0.47,0.588,-8.42],yaw:Math.PI/2,eye:[4.79,2.328,-8.61],aim:[0.57,1.628,-8.416],night:true,season:'autumn',indoor:true,spread:0.311},
  'original80.038.crab-feast/moment':{
    base:[1.5,1.123,2.35],yaw:Math.PI/2,eye:[4.89,2.66,2.43],aim:[1.5,1.96,2.35],night:false,season:'autumn',
  },
  'original80.038.chrysanthemum/moment':{
    base:[1.5,1.123,2.35],yaw:Math.PI/2,eye:[5.76,2.707,2.625],aim:[1.66,1.98,2.38],night:false,season:'autumn',spread:.349,
  },
  'original80.041.revisit/moment':{
    base:[0.37,0.137,0.89],yaw:-0.2,eye:[-0.39,1.67,4.15],aim:[0.37,1.01,0.89],night:false,season:'autumn',
  },
  'original80.049.snow-gathering/moment':{
    base:[6.1,0.08,2.85],yaw:0.38,eye:[8.05,1.59,7.75],aim:[6.1,0.95,2.75],night:false,season:'winter',
  },
  'original80.049.revisit/moment':lodge([.61,2.54,-1.65],[.045,1.481,-4.62],.345),
  'original80.050.snow-poem/roster':lodge([1.23,2.85,-1.86],[.08,1.568,-4.83],.326),
  'original80.050.snow-poem/line':lodge([-.35,2.149,-1.06],[.06,1.544,-4.75],.314),
  'original80.050.snow-poem/continue':lodge([.638,2.632,-2.318],[.04,1.58,-4.617],.273),
  'original80.050.quick-verse/moment':lodge([.58,2.14,-.17],[0,1.36,-4.98]),
  'original80.050.plum/moment':lodge([.49,2.17,-.63],[.268,1.604,-4.94],.362),
  'original80.050.brazier/moment':lodge([.957,2.43,-1.23],[.075,1.491,-4.81],.318),
  'original80.076.moon-poem/water':{
    base:[-1.35,.025,5.56],yaw:Math.PI-.14,eye:[2.06,1.88,2.28],aim:[-1.03,1.026,6.12],night:true,season:'autumn',
  },
  'original80.076.moon-poem/crane':{
    base:[-1.35,.025,5.56],yaw:Math.PI-.14,eye:[1.44,2.19,.87],aim:[-1.04,1.18,6.06],night:true,season:'autumn',
  },
  'original80.076.moon-poem/verse':{
    base:[-1.35,.025,5.56],yaw:Math.PI-.14,eye:[-.4,1.57,2.31],aim:[-1.31,.94,5.61],night:true,season:'autumn',spread:.357,
  }
};
export const placementFor=(shot:SiteShot)=>shot.fiction?.blocking??shots[shot.sceneId+'/'+(shot.fiction?.after??shot.beatId)];
export function toGarden(place:Pick<ScenePlace,'position'>,point:Vec3):Vec3{
  return [place.position[0]+point[0],place.position[1]+point[1],place.position[2]+point[2]];
}

export function sitePoint(place:Pick<ScenePlace,'position'>,shot:SiteShot,[x,y,z]:Vec3):Vec3{
  const {base,yaw}=placementFor(shot),s=Math.sin(yaw),c=Math.cos(yaw);
  return toGarden(place,[base[0]+x*c+z*s,base[1]+y,base[2]-x*s+z*c]);
}

// A separate insert for the interactive passage. Keep the original
// courtyard angle for ordinary tours, including the opening portrait.
export function inscriptionFrame(place:ScenePlace,shot:SiteShot,width:number,height:number,phase:number){
  const aspect=width/Math.max(1,height);
  const close=phase>=.073;
  const follow=.01*ease(phase,.146,.464)-.01*ease(phase,.471,.533)+.01*ease(phase,.57,.893);
  const phone=1-ease(aspect,.46,.94);
  const x=.058+.028*phone;
  const z=.784+follow+.021*phone;
  const eye:Vec3=close?[x-.016,1.46,z+.321]:[.387,1.721,2.192];
  const aim:Vec3=close?[x,.779,z]:[.014,1.041,.647];
  const fov=close?Math.max(33.6,2*Math.atan(.126/aspect)*180/Math.PI):
    Math.max(34,2*Math.atan(.194/aspect)*180/Math.PI);
  return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical:Math.min(82,fov)};
}

// Pan off the door with Daiyu, then linger after the departing party
// disappears. Keep the moving frame entirely deterministic under a seek.
// A manual orbit suspends it until the next cut or recenter action.
export const followsDeparture=(shot:SiteShot)=>
  shot.sceneId==='original80.027.farewell'||shot.sceneId==='original80.026.closed-door'&&shot.beatId==='laughter';

const gateReaction=(shot:SiteShot)=>shot.sceneId==='original80.026.closed-door'&&
  (shot.beatId==='call-2'||shot.beatId==='reply-2');
const keepsake=(shot:SiteShot)=>shot.sceneId==='original80.034.revisit'&&
  (shot.beatId==='deliver'||shot.beatId==='inscribe');

export const tracksShot=(shot:SiteShot)=>!!shot.fiction||shot.sceneId===arrival||followsDeparture(shot)||gateReaction(shot)||keepsake(shot)||
  !!festivalShots[shot.sceneId+'/'+shot.beatId]||
  !!pictureShots[shot.sceneId+'/'+shot.beatId]||
  [titleShot,basketShot].includes(shot.sceneId+'/'+shot.beatId)||
  shot.sceneId==='cheng120.087.revisit'||shot.sceneId==='cheng120.097.revisit'||shot.sceneId==='cheng120.112.revisit';

export function siteFrame(place:ScenePlace,shot:SiteShot,width:number,height:number,phase=0){
  const p=placementFor(shot);
  if(shot.fiction?.camera)return shot.fiction.camera(place,shot,width,height,phase,p);
  const aspect=width/Math.max(1,height);
  const key=shot.sceneId+'/'+shot.beatId;
  if(shot.sceneId===arrival){
    const {eye,aim,fov}=creekView(shot.beatId,phase,aspect);
    return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),
      vertical:Math.min(78,Math.max(fov+3,2*Math.atan(.32/aspect)*180/Math.PI))};
  }
  if(key===basketShot||key===titleShot){
    const {eye,aim,fov}=studyAngle(key,phase,aspect);
    return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical:key===basketShot?Math.max(18.3,fov):fov};
  }
  if(pictureShots[shot.sceneId+'/'+shot.beatId]){
    const {eye,aim,vertical}=pictureLens(shot.beatId,phase,aspect);
    return {position:toGarden(place,eye),target:toGarden(place,aim),vertical};
  }
  if(festivalShots[shot.sceneId+'/'+shot.beatId]){
    const {eye,aim,vertical}=festivalAngle(shot.beatId,aspect,phase);
    return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical};
  }
  if(shot.sceneId==='cheng120.087.revisit'){
    const {eye,aim,vertical}=listenFrame(phase,aspect);
    return {position:toGarden(place,eye),target:toGarden(place,aim),vertical};
  }
  if(shot.sceneId==='cheng120.097.revisit'){
    // Follow her hands, then the last leaf of the manuscript all the way
    // down to the coals. Preserve the stage angle at the orbit hard stop.
    const {eye,aim,fov}=manuscriptFrame(shot.beatId,phase,false);
    const d=Math.hypot(...eye.map((v,i)=>v-aim[i])),allow=Math.max(1,1.81/d);
    const camera=eye.map((v,i)=>aim[i]+(v-aim[i])*allow) as Vec3;
    const vertical=Math.min(81,Math.max(fov+6,2*Math.atan(.343/aspect)*180/Math.PI));
    return {position:sitePoint(place,shot,camera),target:sitePoint(place,shot,aim),vertical};
  }
  // Cut from the open cell to the outside face of the actual courtyard
  // gate. A travelling camera would go straight through the eaves.
  if(shot.sceneId==='cheng120.112.revisit'&&phase>=.699){
    return {position:toGarden(place,[.453,2.068,18.427]),target:toGarden(place,[2.909,1.457,13.686]),
      vertical:Math.min(78,Math.max(42,2*Math.atan(.391/aspect)*180/Math.PI))};
  }
  const bird=shot.beatId==='crane';
  const spread=p.spread??(shot.beatId==='slip'?.343:shot.beatId==='chase'?.273:bird?.38:
    shot.beatId==='water'?.375:shot.beatId==='pace'?.285:shot.beatId==='call-1'?.291:.293);
  // Widen for a portrait phone. At the stream the limiting points are
  // the tips of the raised wings, not the centre of the moving bird.
  const gathering=shot.beatId==='gather';
  const vertical=Math.min(bird?88:gathering?86:78,Math.max(bird?50:43,2*Math.atan(spread/aspect)*180/Math.PI));
  if(keepsake(shot)){
    // Settle on the cloth before the two corners change hands. The
    // second shot rises a little to clear the brush and reveal the ink.
    // Keep the opening reading position and both original sightlines.
    const ink=shot.beatId==='inscribe';
    const w=ink?ease(phase,.044,.564):ease(phase,.037,.397);
    const lower=ink?ease(phase,.658,.966):ease(phase,.509,.837);
    const phone=1-ease(aspect,.48,1.02);
    const y=ink?2.876:2.318;
    const focus:Vec3=ink?[.294,1.565,-7.753]:[.28,1.646,-8.08];
    focus[1]-=lower*((ink?.089:.105)+phone*.135);
    const close=Math.min(72,Math.max((ink?24:25)+3*lower,2*Math.atan((ink?.149:.231)/aspect)*180/Math.PI));
    return {
      position:toGarden(place,[p.eye[0],mix(p.eye[1],y,w),p.eye[2]]),
      target:toGarden(place,[mix(p.aim[0],focus[0],w),mix(p.aim[1],focus[1],w),mix(p.aim[2],focus[2],w)]),
      vertical:mix(vertical,close,w),
    };
  }
  if(gateReaction(shot)){
    // Keep the door in the opening view. As Qingwen listens, move along
    // the inside face of the wall and hold on her reaction. The reverse
    // stays outside, never revealing who is on the other side.
    const inner=shot.beatId==='call-2',w=inner?ease(phase,.197,.933):ease(phase,.081,.863);
    const end:Vec3=inner?[1.519,1.697,12.251]:[1.927,1.696,14.412];
    const focus:Vec3=inner?[-.338,1.503,12.265]:[.087,1.505,13.749];
    const close=Math.min(67,Math.max(22,2*Math.atan(.157/aspect)*180/Math.PI));
    return {
      position:toGarden(place,[mix(p.eye[0],end[0],w),mix(p.eye[1],end[1],w),mix(p.eye[2],end[2],w)]),
      target:toGarden(place,[mix(p.aim[0],focus[0],w),mix(p.aim[1],focus[1],w),mix(p.aim[2],focus[2],w)]),
      vertical:mix(vertical,close,w),
    };
  }
  if(gathering){
    // The two arrivals in this seven-person ensemble start over six
    // metres apart. Back up along the desk on a narrow screen.
    const w=1-ease(aspect,.48,1.18);
    return {position:toGarden(place,[p.eye[0]+3.788*w,p.eye[1]+.39*w,p.eye[2]-.191*w]),
      target:toGarden(place,p.aim),vertical:mix(vertical,Math.min(86,Math.max(43,2*Math.atan(.409/aspect)*180/Math.PI)),w)};
  }
  if(followsDeparture(shot)){
    const part=shot.beatId==='part',phone=1-ease(aspect,.49,1.1);
    const w=part?ease(phase,.538,.977):ease(phase,.369,.902);
    const end:Vec3=part?[.84,1.749,16.86]:[1.007,1.696,16.581];
    const focus:Vec3=part?[1.481,1.405,14.356]:[1.549,1.443,14.44];
    const position=toGarden(place,[
      mix(p.eye[0],end[0],w),mix(p.eye[1],end[1],w),
      mix(p.eye[2]+(part?1.33*phone:0),end[2],w),
    ]);
    const target=toGarden(place,[
      mix(p.aim[0]+(part?.394*phone:0),focus[0],w),mix(p.aim[1],focus[1],w),mix(p.aim[2],focus[2],w)
    ]);
    // Stay with the raised sleeve and tear at the end of the walk.
    const wipe=part?0:ease(phase,.521,.894);
    target[0]+=.087*wipe;
    target[1]+=.061*wipe;
    const field=mix(vertical,Math.min(78,Math.max(38,2*Math.atan(.263/aspect)*180/Math.PI)),w);
    return {position,target,vertical:mix(field,Math.min(68,Math.max(22,2*Math.atan(.157/aspect)*180/Math.PI)),wipe)};
  }
  const target=toGarden(place,p.aim);
  return {position:toGarden(place,p.eye),target,vertical};
}
