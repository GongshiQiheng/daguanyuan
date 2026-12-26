import {story,type Place} from '../journey';

export type Composition={key:string;u:number;yaw:number;pitch:number;fov:number};
export type Bookmark=Omit<Composition,'key'>;
export const places=Object.keys(story.rambles) as Place[];
export const subjects=places.flatMap(place=>story.rambles[place].targets);
const limit=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
export const sightOf=(key:string)=>subjects.find(s=>s[0]===key);
export const inReach=(u:number,center:number)=>Math.abs(u-center)<=.049;
export function validAlbum(value:unknown):value is Composition[]{
  if(!Array.isArray(value)||value.length>subjects.length)return false;
  const used=new Set<string>();
  for(const v of value){
    const point=sightOf(v?.key);
    if(!point||used.has(v.key)||!limit(v.u,0,1)||!inReach(v.u,point[2])||
        !limit(v.yaw,-.96,.96)||!limit(v.pitch,-.438,.438)||!limit(v.fov,28,64))return false;
    used.add(v.key);
  }
  return true;
}
export const rememberView=(album:Composition[],item:Composition)=>{
  const next=[...album.filter(v=>v.key!==item.key),item];
  return validAlbum(next)?next:album;
};
export const bare=():Bookmark=>({u:0,yaw:0,pitch:0,fov:52});
export const pan=(pose:Bookmark,dx:number,dy:number)=>{
  pose.yaw=Math.min(.96,Math.max(-.96,pose.yaw+dx));
  pose.pitch=Math.min(.438,Math.max(-.438,pose.pitch+dy));
};
export const zoom=(pose:Bookmark,d:number)=>{pose.fov=Math.max(28,Math.min(64,pose.fov+d));};
export const bound=(u:number)=>Math.max(0,Math.min(1,u));
