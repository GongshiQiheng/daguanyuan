import type {ScenePlace,Vec3} from '../data/types';
import type {SiteShot} from '../repertory/court';
import type {Placement} from './sitePlacements';
import {compose,ease,type Frame} from '../repertory/staging';
import {variantLine} from '../repertory/variantDialogue';
import {exchangeAngle,gardenVerseMark} from '../repertory/variantStage';

// All 3D marks remain on the measured floor of the source shot. These
// local views are for the alternate performance only. A camera may cut
// across a closed door, but it never interpolates through the door.
function moonGate(b:string,t:number){
  const u=ease(t,.067,.93);
  switch(b){
    case 'if-voice':
      return compose([1.718+.113*u,1.537,-1.395+.196*u],[-.396+.412*ease(t,.176,.816),1.203,-.517],34);
    case 'if-listen':
      return compose([-1.983+.109*u,1.461,-1.102-.107*u],[-.417+.426*ease(t,.159,.868),1.248,-.536],34);
    case 'if-stay':
      return compose([1.425-.168*u,1.522,1.87-.228*u],[.123,1.263,.456],33);
    case 'if-own':
      return compose([-1.762+.201*u,1.513,-1.416+.193*u],[-.077,1.261,-.534],33);
    case 'if-unbolt':
      if(t<.642)return compose([1.448,1.616,-1.797],[-.031,1.16-.113*ease(t,.254,.399)+.153*ease(t,.414,.625),-.283],35);
      return compose([.016,1.529,2.018-.365*ease(t,.684,.975)],[0,1.218,-.294],35);
    case 'if-face':
      if(t<.531)return compose([-.745+.128*u,1.533,2.099],[-.136,1.233,-.263],36);
      return compose([.771-.083*u,1.474,-1.966],[.067,1.263,.206],34);
  }
}

function pavilion(b:string,t:number,phone:number){
  const u=ease(t,.031,.95);
  switch(b){
    case 'if-hail':
      return compose([1.711-.262*u,1.627,.295+.166*u],[-.354-.235*u,1.162,.677+.867*ease(t,.033,.38)-.207*phone],37);
    case 'if-peek':
      if(t<.277)return compose([-.109,1.54,-3.07],[.003,1.217,-.62],36);
      if(t<.606)return compose([-.462,1.461,-2.066+.178*u],[.233,1.211,-.168],35);
      return compose([.323,1.057,2.637],[-.026,1.234,-.397],33);
    case 'if-leave':{
      const x=-.62+2.667*ease(t,.316,.968);
      return compose([x+2.369,1.493,1.182-.29*u],[x,1.118,1.363+.14*Math.sin(Math.PI*u)-.291*phone],38);
    }
    case 'if-back':{
      const v=ease(t,.014,.47),exit=ease(t,.411,.98);
      const x=-.35-.831*v-.918*exit,z=.65+.706*v-.093*exit;
      const first=t<.452;
      return compose([first?x+2.147:-2.525,1.493,first?z-.365+.89*ease(t,.085,.431)-.284*u:3.312+.046*u],
        [x,1.166,z+(first?-.24:.266)*phone],37);
    }
    case 'if-wonder':case 'if-pause':
      return compose([-.219+.379*u,1.518,-3.284],[b==='if-pause'?.051+.127*u:0,1.209,-.751],36);
  }
}

function bamboo(b:string,t:number){
  const u=ease(t,.055,.913);
  switch(b){
    case 'if-ask':case 'if-verse':
      return compose([-.607+.167*u,1.425,-1.298+.109*u],[b==='if-ask'?.473:gardenVerseMark(b,t).x,1.256,.926],33);
    case 'if-rhyme':case 'if-rest':
      return compose([.681-.337*u,1.478,1.78-.212*u],[-.379,1.214,-.561],34);
    case 'if-breathe':
      return compose([-.732-.37*ease(t,.2,.66),1.493,.329+.644*ease(t,.03,.511)],[.474,1.186,.724+.738*ease(t,.088,.402)],36);
    case 'if-search':{
      const {x}=gardenVerseMark(b,t);
      return compose([x*.605-.175,1.651,3.935-.218*u],[x,1.168,1.142],36);
    }
  }
}

function view({sceneId,beatId}:SiteShot,phase:number,aspect:number){
  const line=variantLine(sceneId,beatId);
  let cut:Frame|undefined;
  if(line)cut=exchangeAngle(sceneId,beatId,line,phase,'director',Math.max(beatId==='if-search-order'?.62:.78,aspect));
  else if(sceneId==='original80.026.closed-door')cut=moonGate(beatId,phase);
  else if(sceneId==='original80.027.butterflies')cut=pavilion(beatId,phase,1-ease(aspect,.44,1.17));
  else if(sceneId==='original80.048.rhyme')cut=bamboo(beatId,phase);
  if(!cut)throw Error('Missing fictional view '+sceneId+'/'+beatId);
  const pair=line?line[2]!=='reverse'&&line[2]!=='across':
    ['if-peek','if-wonder','if-pause','if-face','if-back','if-leave','if-hail'].includes(beatId);
  const spread=pair?.394:beatId==='if-voice'||beatId==='if-listen'?.353:.283;
  return {...cut,spread,vertical:Math.min(82,Math.max(cut.fov+2,2*Math.atan(spread/aspect)*180/Math.PI))};
}

// Keep these transforms independent of the runtime placement registry.
// Rotate the local camera and target with the actors, including at Qiushuang
// and Longcui where the camera looks along the building's long axis.
function local({base,yaw}:Placement,[x,y,z]:Vec3):Vec3{
  const s=Math.sin(yaw),c=Math.cos(yaw);
  return [base[0]+x*c+z*s,base[1]+y,base[2]-x*s+z*c];
}

export function fictionPlacement(shot:SiteShot,anchor:Placement):Placement{
  const start=view(shot,0,1.78);
  const base:Vec3=[...anchor.base];
  // Move Baochai's fan clear of the thick paper shutter. The leaves
  // themselves stay attached to the pavilion, as does the bamboo bay.
  if(['if-hail','if-back','if-leave'].includes(shot.beatId))base[2]+=.081;
  if(['if-ask','if-breathe'].includes(shot.beatId))base[2]-=.088;
  if(shot.sceneId==='original80.074.search-bamboo')base[0]+=.051;
  const floor={...anchor,base};
  return {...floor,eye:local(floor,start.eye),aim:local(floor,start.aim),spread:start.spread};
}

export function fictionFrame(place:ScenePlace,shot:SiteShot,width:number,height:number,phase:number,placement:Placement){
  const aspect=Math.max(.33,width/Math.max(1,height));
  const {eye,aim,vertical}=view(shot,phase,aspect);
  const world=(point:Vec3):Vec3=>{
    const [x,y,z]=local(placement,point);
    return [x+place.position[0],y+place.position[1],z+place.position[2]];
  };
  return {position:world(eye),target:world(aim),vertical};
}
