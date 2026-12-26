import type {Manifest, Vec3} from '../data/types';
import type {GardenSeason} from './seasonMaterials';

export const dailyNotice = '取意第37至38回秋日园居。相遇与时段为游园编排，来客不作入住依据。点击姓名可查人物与原著，不影响推演。';

// These names are absent from the shorter garden index. Tests compare
// each spelling with its reviewed repertory card without loading the library.
const guests:Record<string,string>={
  xueyan:'雪雁',yinger:'莺儿',yingchun:'贾迎春',daishu:'待书',jialan:'贾兰',
  wangfuren:'王夫人',pinger:'平儿',xiaohong:'小红',zhuier:'坠儿',
};
export const dailyGuestName=(id:string)=>Object.hasOwn(guests,id)?guests[id]:undefined;
export type DailyObject='fan'|'lantern'|'volume'|'leaf'|'cup'|'none'|'sprig'|'basin'|'hoop'|'fold'|'inked';

type Time = 'day' | 'night';
export type Station = {
  people: string[];
  activity: string;
  /** The chapter evidence associates people with a place, never with a 3D coordinate. */
  source: string;
  /** A different place or a prop can be staged from related passages. */
  staging?: string;
  objects:[DailyObject,DailyObject?];
  /** Local coordinates in metres. Step on the actual floor, not the path graph's nominal height. */
  start: Vec3;
  end: Vec3;
  companion?: Vec3;
  /** Horizontal camera offsets keep the view inside the gate or under the lintel. */
  angle: number;
};

const day: Record<string, Station> = {
  daguanyuan_gate: {
    people:['wangfuren','jiamu'], activity:'入园赏桂', source:'s38-17',
    staging:'第38回写贾母与王夫人等午间进园赏桂，未指明哪道门。晨光下的停步闻桂为编排。',
    objects:['fan','sprig'],
    start:[.78,.587,1.68], end:[.69,.587,-.15], companion:[-.74,.587,.32], angle:Math.PI-.1,
  },
  dicuiting: {
    people:['pinger','xiaohong'], activity:'亭畔送水', source:'s27-5',
    staging:'第29回写平儿、小红同侍凤姐，第38回写平儿去端水。两人在滴翠亭相候为编排。',
    objects:['basin','none'],
    start:[-.9,.6,-1], end:[-.7,.6,.2], companion:[.8,.6,.25], angle:.24,
  },
  yihongyuan: {
    people: ['baoyu', 'xiren'], activity: '庭前看花', source: 's37-15',
    objects:['none','fan'],
    start: [-.87,.14,1.64], end: [-.74,.14,3.39], companion: [.83,.14,2.83], angle: .08,
  },
  xiaoxiangguan: {
    people: ['daiyu','xueyan'], activity: '竹下闲谈', source: 's23-1',
    objects:['none','fan'],
    start: [1.23,.08,1.56], end: [1.33,.08,3.48], companion:[2.72,.08,3.61], angle: -.34,
  },
  hengwuyuan: {
    people: ['baochai','yinger'], activity: '石畔赏草', source: 's23-1',
    objects:['fan','none'],
    start: [.74,.08,5.16], end: [1.17,.08,5.51], companion: [2.56,.08,5.12], angle: .88,
  },
  qiushuangzhai: {
    people: ['tanchun','yingchun'], activity: '递看海棠诗', source: 's37-14',
    objects:['leaf','leaf'],
    start: [-1.26,.14,2.36], end: [-.08,.14,2.36], companion: [1.14,.14,2.36], angle: .18,
  },
  daoxiangcun: {
    // Jia Lan is a visiting pupil, not an additional resident of this court.
    people: ['liwan','jialan'], activity: '田边问书', source: 's23-1',
    objects:['none','volume'],
    start: [-.39,.22,12.12], end: [-.32,.22,13.01], companion: [.42,.22,14.46], angle: -.47,
  },
  ouxiangxie: {
    people: ['xiangyun', 'wangxifeng'], activity: '水榭叙话', source: 's38-17',
    objects:['cup','fan'],
    start: [5.73,1.12,1.27], end: [4.68,1.12,1.44], companion: [4.81,1.12,3.19], angle: -Math.PI/2,
  },
};

// After the gates close there are no public walks or inter-court visits.
// Xiangyun is a guest for the night, not a permanent resident of Hengwuyuan.
const night: Record<string, Station> = {
  yihongyuan: {
    people: ['xiren','qingwen'], activity: '灯下话针黹', source: 's37-15',
    staging:'第37回写袭人回来，见晴雯等在做针黹。提灯相问和绷上花样为编排。',
    objects:['lantern','hoop'],
    start: [-.87,.14,1.64], end: [-.74,.14,3.39], companion: [.83,.14,2.83], angle: .08,
  },
  xiaoxiangguan: {
    people: ['daiyu'], activity: '窗下看书', source: 's23-1',
    objects:['volume'],
    start: [1.43,.08,1.56], end: [1.74,.08,4.11], angle: -.34,
  },
  hengwuyuan: {
    people: ['baochai','xiangyun'], activity: '灯下拟题', source: 's37-16',
    objects:['lantern','volume'],
    start: [.74,.08,5.16], end: [1.17,.08,5.51], companion: [2.56,.08,5.12], angle: .88,
  },
  qiushuangzhai: {
    people: ['tanchun','daishu'], activity: '灯下理诗稿', source: 's37-14',
    objects:['volume','lantern'],
    start: [-1.26,.14,2.36], end: [-.21,.14,2.36], companion: [1.14,.14,2.36], angle: .18,
  },
  daoxiangcun: {
    people: ['liwan'], activity: '提灯归舍', source: 's23-1',
    objects:['lantern'],
    start: [-.39,.22,12.12], end: [.42,.22,14.46], angle: -.47,
  },
};

export function dailyStop(placeId: string|null, time: Time): Station|null {
  const table = time === 'night' ? night : day;
  return placeId && Object.hasOwn(table,placeId) ? table[placeId] : null;
}

export function dailyFrame(manifest: Manifest, placeId: string|null, width: number, height: number, fov: number, time: Time) {
  const stop = dailyStop(placeId,time);
  const place = manifest.places.find(p => p.id === placeId);
  if (!stop || !place || width <= 0 || height <= 0) return null;
  const midpoint = (axis: number) => {
    const solo = stop.start[axis]*.43 + stop.end[axis]*.57;
    return place.position[axis] + (stop.companion ? .5*(solo + stop.companion[axis]) : solo);
  };
  const x = midpoint(0), y = midpoint(1)+1.03, z = midpoint(2);
  const tangent = Math.tan(fov*Math.PI/360);
  const range = Math.min(6.75, Math.max(5.24, 1.74/tangent, 2.13*height/(width*tangent)));
  const position: Vec3 = [x+Math.sin(stop.angle)*range,y+.63,z+Math.cos(stop.angle)*range];
  // Lift the feet above the lower tour controls on a wide canvas. Keep
  // the camera centre fixed inside the lintel and retain space for labels.
  const room = Math.max(0, Math.min(.22, (width/height-1.55)*.28, (range-1.26)*tangent-.93));
  const target: Vec3 = [x,y-room,z];
  return {position,target};
}

// The gate and casement share the performance marks. The small writing
// table stands on the study floor, in the clear space used for delivery.
export const lifeMarks={yihongyuan:[0,.226,13.026],dicuiting:[0,.6,1.1],xiaoxiangguan:[.28,.588,-8.32]} satisfies Record<string,Vec3>;
export function lifeFrame(manifest:Manifest,id:string|null,width:number,height:number,fov:number,detail:boolean) {
  if(!id||!Object.hasOwn(lifeMarks,id))return null;
  const place=manifest.places.find(p=>p.id===id);
  if(!place||width<=0||height<=0||fov<=0)return null;
  const origin=lifeMarks[id as keyof typeof lifeMarks];
  const table=id==='xiaoxiangguan',gate=id==='yihongyuan';
  const tan=Math.tan(fov*Math.PI/360);
  if(!detail){
    if(width/height>=.74)return dailyFrame(manifest,id,width,height,fov,'day');
    // A tall viewport can clip the leading shoulder at the walking mark.
    // Fit the projected lane, leaving clearance under the pavilion eaves.
    const lane=dailyStop(id,'day')!,angle=table?.076:lane.angle;
    const s=Math.sin(angle),c=Math.cos(angle),marks=[lane.start,lane.end,lane.companion!];
    const across=marks.map(([x,,z])=>x*c-z*s),along=marks.map(([x,,z])=>x*s+z*c);
    const centre=(a:number[])=>(Math.min(...a)+Math.max(...a))*.5;
    const u=centre(across),v=centre(along);
    const eye=Math.max(v+5.24,...along.map((z,i)=>z+(.291+Math.abs(across[i]-u))*height/(tan*width)));
    const point=(depth:number,rise:number):Vec3=>[place.position[0]+u*c+depth*s,
      place.position[1]+lane.start[1]+rise,place.position[2]-u*s+depth*c];
    // Make room below Qingwen's hands for the day/night panel on short phones.
    const raise=gate?Math.max(0,Math.min(.452,(764-height)*.00253)):0;
    return {position:point(eye,1.66),target:point(v,1.03-raise)};
  }
  const distance=Math.min(table?2.52:3.94,Math.max((table?.344:.725)/tan,(table?.408:.722)*height/(width*tan)));
  const target:Vec3=[place.position[0]+origin[0],place.position[1]+origin[1]+(table?.823:gate?1.246:1.315),
    place.position[2]+origin[2]+(table?.044:gate?-.29:0)];
  const position:Vec3=[target[0]+distance*.094,target[1]+distance*(table?.794:.126),target[2]+distance*(table?.601:-.988)];
  return {position,target};
}

const seasonPace: Record<GardenSeason,number> = {spring:1.04, summer:.92, autumn:1, winter:.82};
export const dailyStep=(delta:number,season:GardenSeason)=>Math.max(0,Math.min(delta,.1))*seasonPace[season];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const fade = (v: number) => clamp(v)**2*(3-2*clamp(v));
const pulse = (t: number, start: number, end: number) => fade((t-start)/.45)*fade((end-t)/.45);
const turn = (from: number,to: number,v: number) => from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*fade(v);

/** The two figures share the same clock. The walker stops before turning,
 * and the listener waits for the speaker to finish. No simulation state. */
export function dailyPose(stop: Station, seconds: number, index: number, motion: boolean, reply=0) {
  const {start,end,companion} = stop;
  const deltaX=end[0]-start[0], deltaZ=end[2]-start[2], length=Math.hypot(deltaX,deltaZ);
  const travel = Math.max(1.45,length/.61);
  const rest = companion ? 8 : 5;
  const back = travel+rest, cycle = back+travel+4;
  const t = motion ? seconds%cycle : travel+2;
  // A short ramp at each end keeps most of the stride at walking speed.
  const ramp = .18;
  const run = (time: number) => {
    const u = clamp(time/travel);
    const distance = u<ramp ? u*u/(2*ramp) : u>1-ramp ? 1-ramp-(1-u)**2/(2*ramp) : u-ramp/2;
    return {progress: distance/(1-ramp), speed: Math.min(1,u/ramp,(1-u)/ramp)};
  };
  const first = run(t), second = run(t-back);
  const progress = first.progress-second.progress;
  const walk: Vec3 = [start[0]+progress*deltaX,start[1],start[2]+progress*deltaZ];
  const position = index===1 && companion ? companion : walk;
  const direction = Math.atan2(deltaX,deltaZ);
  const company = companion ? Math.atan2(companion[0]-walk[0],companion[2]-walk[2]) : stop.angle-.46;
  // Leave the shoulders slightly open to the courtyard while looking at each other.
  const passes = stop.objects[0]==='leaf';
  const restYaw = turn(company,stop.angle,passes?.115:.29);
  let yaw = direction;
  if(t>=travel) yaw = turn(direction,restYaw,(t-travel)/.93);
  if(t>=back-1.1) yaw = turn(restYaw,direction+Math.PI,(t-back+1.1)/1.1);
  if(t>=back+travel) yaw = turn(direction+Math.PI,direction,(t-back-travel)/1.34);
  if(index===1) yaw = turn(company+Math.PI,stop.angle,passes?.115:.28);
  // During a question the walking clock is held exactly where the visitor
  // stopped the pair. Keep the hearer still while the speaker turns to us.
  const attentionToGuest=reply?fade(Math.abs(reply)/.74):0;
  if(!index&&attentionToGuest)yaw=turn(yaw,stop.angle,attentionToGuest);
  const speed = index===1 ? 0 : (first.speed + second.speed)*(1-attentionToGuest);
  // Alternate planted feet. Each stance slides back in *local* coordinates at
  // the same speed as the body advances, with lift only on the swinging shoe.
  const steps = Math.max(2,Math.round(length/.35));
  const phase = (first.progress+second.progress)*steps;
  const step = phase%1;
  const leftSwing = Math.floor(phase)%2===0;
  const stride = speed*(leftSwing?1:-1)*(2*step-1);
  const reach = stride*length/(2*steps);
  const lift = speed*Math.sin(Math.PI*step)**2*.038;
  const voice = reply ? (!index&&motion?pulse(reply,.36,4.21):0) :
    companion && motion ? pulse(t-travel,index===0?1.04:4.06,index===0?3.82:6.8) : 0;
  const attention = companion ? index===1 ? 1 : pulse(t-travel,.44,rest-.69) : 0;
  const facing = company + index*Math.PI - yaw;
  const look = attention*Math.sin(facing)*.74*(index?1:1-attentionToGuest);
  const nod = reply ? (index&&motion?pulse(reply,3.34,4.3):0) :
    companion && motion ? pulse(t-travel,index===1?3.28:6.22,index===1?4.19:7.13) : 0;
  return {position,yaw,speed,stride,voice,reach,leftSwing,lift,restTime:t-travel,look,nod};
}
