import life from '../../data/canon/garden-life.json';
import {ease,mix,type XYZ} from './staging';

// The two opening lines from the reviewed inscription. The small paths
// describe the direction and pressure of the moving brush, NOT the glyph
// outlines. An intact local typeface supplies those, including the two 淚.
// Each pair is a point in a ten-by-ten cell. Spaces lift the nib.
const paths:Record<string,string>={
  眼:'1118 113138 1333 1535 1737 41494868 41818545 4383 859674 6599',
  空:'4051 121398 5292 422413 62738293 2565 5558 0989',
  蓄:'1282 3133 6163 4454 1484 532546 74632686 7687 2729 277779 2878 4749 2979',
  淚:'0112 0314 071826 5041 31818333 333628 4585 655767 8675 36163685 665849 6789',
  垂:'7122 1282 5158 0585 3437 6467 1787 2989',
  暗:'1218 12323818 1535 5061 4181 4254 8274 3494 4549 45858949 4787',
  灑:'0112 0314 071826 3060 7090 31336361 71739391 4253 8293 5465 3494 343729 5557 7577 4696 474967 778799',
  閒:'1119 11414414 1242 61818979 6282 6484 6164 353729 35656858 3666 3767',
  拋:'020322 202918 1325 414527 52828798 639343 434925 7393866888',
  卻:'2103 3143 320516 3255 15183835 1838 6169 6181857566',
  為:'1123 60542406 226263 337475 2586877899 1709 3749 5779 7789',
  誰:'1021 0333 0424 0525 16193836 1938 604335 4349 7183 4393 6369 4585 4787 4999',
};

type Piece={x:number;z:number;endX:number;endZ:number;from:number;to:number;up:boolean};
function strokes(char:string){
  const parts:Piece[]=[];
  let x=0,z=0,span=0;
  for(const path of paths[char].split(' ')){
    for(let j=0;j<path.length;j+=2){
      const endX=.086+.092*Number(path[j]),endZ=.086+.092*Number(path[j+1]);
      const up=j===0;
      if(parts.length||!up){
        const to=span+Math.hypot(endX-x,endZ-z)*(up?.54:1)+.03;
        parts.push({x,z,endX,endZ,up,from:span,to});
        span=to;
      }
      x=endX;z=endZ;
    }
  }
  for(const p of parts){p.from/=span;p.to/=span}
  return parts;
}

export const silkGrid={x:.116,z:.653,step:.032,column:.057,y:.77908};
const {x,z,step,column,y}=silkGrid;
const length=.041;
export const silkCharacters=life.inscription.slice(0,2).flatMap((verse,line)=>
  Array.from(verse,(char,row)=>{
    const path=strokes(char);
    const down=(line?.55:.121)+row*.0535;
    const pick=down-(row?.007:.022);
    const cx=x-line*column,cz=z+row*step;
    const point:XYZ=[cx+(path[0].x-.5)*step,y,cz+(path[0].z-.5)*step];
    return {char,line,row,point,cx,cz,pick,down,lift:down+length,path};
  })
);

// Normalised absolute time, shared by the hand, shader, physical brush,
// gaze and interaction. No mutable prefix: a seek works both ways.
export function silkBrush(t:number){
  let index=0;
  while(index<13&&t>=silkCharacters[index+1].pick)index++;
  const current=silkCharacters[index];
  const progress=Math.max(0,Math.min(1,(t-current.down)/length));
  const part=current.path.find(p=>p.to>=progress)??current.path.at(-1)!;
  const u=Math.min(1,(progress-part.from)/(part.to-part.from));
  let px=current.cx+(mix(part.x,part.endX,u)-.5)*step;
  let pz=current.cz+(mix(part.z,part.endZ,u)-.5)*step;
  let up=part.up?.0014*Math.sin(Math.PI*u):0;
  let cx=current.cx,cz=current.cz;
  if(t<current.down){
    up=.0067*(1-ease(t,current.pick,current.down));
  }else if(t>=current.lift){
    const next=silkCharacters[index+1],end=next?.pick??.993;
    const move=ease(t,current.lift,end);
    up=.0067*ease(t,current.lift,Math.min(end,current.lift+.009));
    cx=mix(cx,next?.cx??.176,move);
    cz=mix(cz,next?.cz??.706,move);
    px=mix(px,next?.point[0]??.173,move);
    pz=mix(pz,next?.point[2]??.696,move);
  }
  const tip:XYZ=[px,y+up,pz];
  // Fine strokes pivot through the fingers. The whole forearm follows
  // the row rather than darting at the speed of each hook and dot.
  const hold:XYZ=[mix(cx,px,.18)+.019,y+.117+up*.42,mix(cz,pz,.18)-.007];
  return {tip,hold,index,progress};
}
