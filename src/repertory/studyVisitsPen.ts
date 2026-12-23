import type {Performance} from './director';
import {ease,mix,type XYZ} from './staging';

export const titleShot='original80.064.revisit/moment';
export const pageY=.782;
export const titleX=.175;

// The writer faces +Z. Columns run towards him, with the title following
// Hongfu at the left of the sheet. Each polyline is a separate brush stroke.
const characters=[
  [ // 五
    [14,17,53,14,86,12],[49,14,42,39,31,85],
    [20,45,68,41,72,45,65,83],[6,88,47,84,94,83],
  ],
  [ // 美
    [28,6,39,18],[69,4,54,21],[17,24,47,23,85,21],[24,38,75,35],
    [49,23,49,51],[9,54,52,52,92,49],[17,69,82,64],
    [49,54,47,66,40,76,30,85,10,95],[51,66,60,76,73,85,92,91],
  ],
  [ // 吟
    [8,31,12,69],[9,32,31,28,35,32,31,63],[12,65,31,63],
    [62,6,56,19,47,32,35,42],[61,12,72,24,83,34,95,39],
    [55,38,64,48],[39,61,77,56,79,60,71,75,56,95],
  ],
];

// Resample each stroke at roughly a millimetre. The 3D nib and the
// growing line share these exact marks, including the lifted returns.
export const titleMarks=characters.flatMap((glyph,column)=>glyph.map(path=>{
  const points:XYZ[]=[];
  for(let i=2;i<path.length;i+=2){
    const n=Math.ceil(Math.hypot(path[i]-path[i-2],path[i+1]-path[i-1])*.57);
    for(let j=i===2?0:1;j<=n;j++)points.push([
      titleX+.0235-.00047*mix(path[i-2],path[i],j/n),
      pageY,.823-.055*column-.00047*mix(path[i-1],path[i+1],j/n),
    ]);
  }
  return points;
}));
const rest:XYZ=[.201,pageY+.043,.671],away:XYZ=[.279,pageY+.059,.683];

function flight(from:XYZ,to:XYZ,u:number,height:number):XYZ{
  const w=ease(u);
  return [mix(from[0],to[0],w),mix(from[1],to[1],w)+Math.sin(Math.PI*u)*height,mix(from[2],to[2],w)];
}

export function inkAt(t:number){
  const first=titleMarks[0][0],start=.193,end=.713;
  if(t<start)return {tip:flight(rest,first,ease(t,.066,start),.019),line:0,progress:0};
  if(t>=end)return {tip:flight(titleMarks.at(-1)!.at(-1)!,away,ease(t,end,.847),.027),line:titleMarks.length,progress:0};
  const time=(t-start)*titleMarks.length/(end-start),line=Math.floor(time);
  const path=titleMarks[line],u=time-line;
  if(u>.654){
    const next=titleMarks[line+1]?.[0];
    const last=path.at(-1)!;
    return {tip:next?flight(last,next,(u-.654)/.346,.012):last,line,progress:1};
  }
  const progress=ease(u,0,.654),place=progress*(path.length-1);
  const j=Math.min(path.length-2,Math.floor(place)),a=path[j],b=path[j+1];
  const tip:XYZ=[mix(a[0],b[0],place-j),pageY,mix(a[2],b[2],place-j)];
  return {tip,line,progress};
}

export function titleStroke(_p:Performance,t:number):XYZ{
  return inkAt(t).tip;
}
