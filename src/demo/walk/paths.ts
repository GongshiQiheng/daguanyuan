import type {Place} from '../journey';

type XYZ=[number,number,number];
export type Stop={eye:XYZ;aim:XYZ;name:string};

const stop=(name:string,eye:XYZ,aim:XYZ):Stop=>({name,eye,aim});

// These are routes through the staged sets, not claims about the geography
// of the novel. Metres match the actor tracks. The gate is open to .921,
// the shutter to .81, and the hill uses its mound-facing side throughout.
export const paths:Record<Place,Stop[]>={
  gate:[
    stop('院外',[4.86,1.54,3.84],[.94,1.38,.32]),
    stop('花坛',[3.24,1.54,3.18],[2.18,1.61,.76]),
    stop('檐灯',[1.72,1.54,2.89],[1.32,2.04,.64]),
    stop('朱扉',[.64,1.54,2.31],[-.246,1.38,-.44]),
    stop('铜环',[.034,1.54,1.256],[-.685,1.202,-.766]),
    stop('门前',[-.073,1.564,.396],[-.654,1.303,-3.52]),
    stop('跨槛',[-.065,1.635,.01],[-.066,1.416,-4.31]),
    stop('门内',[-.026,1.561,-.446],[.643,1.475,-4.312]),
    stop('纱窗',[.052,1.54,-1.417],[.125,1.595,-5.065]),
    stop('盆花',[-.137,1.526,-2.414],[-1.66,.917,-4.074]),
    stop('廊下',[-1.259,1.536,-3.134],[-3.627,1.246,-3.035]),
    stop('石畔',[-2.551,1.54,-3.102],[-3.952,1.275,-1.003]),
    stop('海棠',[-3.778,1.54,-2.924],[-2.84,1.518,-1.153]),
    stop('回望',[-5.027,1.54,-3.373],[-.17,1.397,-.177]),
  ],
  pavilion:[
    stop('游廊',[2.823,1.566,-8.631],[-.911,1.339,-8.31]),
    stop('临池',[1.36,1.566,-8.756],[-.762,1.307,-7.42]),
    stop('廊角',[.203,1.566,-8.813],[-1.841,1.227,-6.127]),
    stop('桥头',[-.748,1.566,-8.643],[-2.526,1.154,-5.667]),
    stop('木桥',[-1.12,1.566,-8.119],[-2.55,1.19,-4.806]),
    stop('柳荫',[-1.693,1.569,-7.524],[-2.069,1.291,-3.79]),
    stop('曲桥',[-2.177,1.602,-6.933],[-.96,1.345,-2.27]),
    stop('拐角',[-2.341,1.615,-6.471],[-.517,1.317,-2.033]),
    stop('柳下',[-2.448,1.584,-5.882],[-.32,1.349,-1.921]),
    stop('远亭',[-2.455,1.54,-5.497],[.027,1.43,-.116]),
    stop('桥栏',[-1.772,1.54,-4.43],[.059,1.386,-.18]),
    stop('亭前',[-1.033,1.54,-3.619],[.082,1.306,0]),
    stop('亭内',[-.896,1.54,-2.625],[.403,1.169,2.13]),
    stop('隔窗',[-.33,1.565,-1.801],[1.248,1.012,3.653]),
    stop('对岸',[.16,1.507,-1.057],[1.988,1.155,8.269]),
    stop('窗边',[.826,1.515,-.866],[3.43,1.235,2.736]),
    stop('水榭',[1.541,1.536,-.871],[4.816,.926,.158]),
    stop('凭栏',[2.383,1.556,-1.217],[4.66,.427,-1.826]),
    stop('新荷',[2.411,1.436,-1.854],[3.708,-.116,-2.86]),
  ],
  peach:[
    stop('花径',[.188,1.54,6.442],[-.264,1.089,-1.794]),
    stop('春草',[.37,1.54,4.784],[-1.134,1.011,-2.176]),
    stop('落英',[-.21,1.54,3.496],[-1.971,1.318,-1.935]),
    stop('山石',[-.807,1.54,2.244],[-2.679,1.454,-2.16]),
    stop('石隙',[-1.049,1.54,1.207],[-2.193,1.239,-1.937]),
    stop('月洞',[-.86,1.54,.432],[1.313,1.585,-7.48]),
    stop('桃荫',[-.138,1.541,.119],[1.391,.912,-1.494]),
    stop('花锄',[.417,1.496,-.459],[1.314,.956,-1.548]),
    stop('花囊',[.625,1.421,-.903],[1.495,.703,-1.467]),
    stop('花冢',[.262,1.355,-1.504],[1.107,.36,-1.772]),
  ],
};

const xyz=(x:number,y:number,z:number):XYZ=>[x,y,z];
const distance=(a:XYZ,b:XYZ)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
const samples=64;
const places={gate:route(paths.gate),pavilion:route(paths.pavilion),peach:route(paths.peach)};

// Non-uniform cubic Hermite interpolation. A zero slope at extrema keeps
// each component within its two waypoints, including the narrow bridge bend.
function spline(values:XYZ[],knots:number[]){
  const slopes=values.map((p,i):XYZ=>{
    const at=(d:number)=>{
      const left=i>0?(p[d]-values[i-1][d])/(knots[i]-knots[i-1]):0;
      const right=i+1<values.length?(values[i+1][d]-p[d])/(knots[i+1]-knots[i]):0;
      if(!i)return right;
      if(i===values.length-1)return left;
      return left*right>0?2*left*right/(left+right):0;
    };
    return xyz(at(0),at(1),at(2));
  });
  return (i:number,t:number):XYZ=>{
    const width=knots[i+1]-knots[i];
    const f=t*t*(3-2*t),a=t*(1-t)*(1-t)*width,b=t*t*(t-1)*width;
    const at=(d:number)=>(1-f)*values[i][d]+f*values[i+1][d]+a*slopes[i][d]+b*slopes[i+1][d];
    return xyz(at(0),at(1),at(2));
  };
}

function route(stops:Stop[]){
  const chord=[0];
  for(let i=1;i<stops.length;i++)chord.push(chord[i-1]+distance(stops[i].eye,stops[i-1].eye));
  const position=spline(stops.map(s=>s.eye),chord);
  // Resolve the short turn across the ±π seam once. Interpolating angles
  // keeps gaze smooth even when switching from a nearby ring to a far roof.
  let previous=0;
  const angles=stops.map(({eye,aim},i)=>{
    const dx=aim[0]-eye[0],dy=aim[1]-eye[1],dz=aim[2]-eye[2];
    const raw=Math.atan2(dx,-dz);
    const yaw=i?previous+Math.atan2(Math.sin(raw-previous),Math.cos(raw-previous)):raw;
    previous=yaw;
    return xyz(yaw,Math.atan2(dy,Math.hypot(dx,dz)),distance(eye,aim));
  });
  const arc=[0],metres=[0];
  let last=stops[0].eye,total=0;
  for(let i=0;i<stops.length-1;i++){
    for(let k=1;k<=samples;k++){
      const p=position(i,k/samples);
      total+=distance(last,p);
      arc.push(total);
      last=p;
    }
    metres.push(total);
  }
  const gaze=spline(angles,metres);
  const fractions=metres.map(d=>d/total);
  function at(u:number):{eye:XYZ;aim:XYZ}{
    if(!(u>0&&u<1)){
      const end=stops[u>=1?stops.length-1:0];
      return {eye:[...end.eye],aim:[...end.aim]};
    }
    const s=u*total;
    let lo=0,hi=arc.length-1;
    while(hi-lo>1){
      const m=(lo+hi)>>>1;
      if(s<arc[m])hi=m;else lo=m;
    }
    const i=Math.floor(lo/samples);
    const t=(lo%samples+(s-arc[lo])/(arc[hi]-arc[lo]))/samples;
    const eye=position(i,t);
    const [yaw,pitch,reach]=gaze(i,(s-metres[i])/(metres[i+1]-metres[i]));
    const flat=Math.cos(pitch)*reach;
    const aim=xyz(eye[0]+flat*Math.sin(yaw),eye[1]+reach*Math.sin(pitch),eye[2]-flat*Math.cos(yaw));
    return {eye,aim};
  }
  return {at,fractions,total};
}

export const walkAt=(place:Place,u:number)=>places[place].at(u);
export const walkLength=(place:Place)=>places[place].total;
export const walkStops=(place:Place)=>[...places[place].fractions];
