import type {Pair} from './counterpoint';
import type {Place} from './journey';

// Auditioned onsets in seconds, starting just before the landing. Shorter
// heel-free sounds on the courtyard slabs, fine gravel in the flower bed.
export type Contact={
  track:'steps-path'|'steps-deck';
  offset:number;duration:number;gain:number;pan:number;rate:number;
};
const takes={
  gate:[[.285,.28,.29],[2.394,.29,.145]],
  pavilion:[[.08,.45,.29],[1.27,.45,.37],[2.543,.39,.39],[3.69,.39,.51]],
  peach:[[1.325,.39,.54],[3.39,.44,.58],[4.452,.44,.59]],
} as const;

export function stride(place:Place){
  let remaining=.25,k=0;
  // One input update covers at most 0.145 m. Recalling an angle or
  // teleporting under reduced motion is never a series of footsteps.
  return (metres:number):Contact|undefined=>{
    if(!Number.isFinite(metres)||Math.abs(metres)>.18){remaining=.25;return;}
    remaining-=Math.abs(metres);
    if(remaining>0)return;
    const index=k++;
    remaining+=[.59,.61,.58,.62][index%4];
    const samples=takes[place];
    const [offset,duration,gain]=samples[index%samples.length];
    return {
      track:place==='pavilion'?'steps-deck':'steps-path',offset,duration,gain,
      pan:index%2?.105:-.105,rate:(place==='gate'?1.04:1)*[1,.946,1.055,.985,1.01,.973][index%6],
    };
  };
}

export type Spot={frame:number;track:'knock'|'bolt'|'cloth'|'shutter'|'wood';side:0|1;gain:number};

// X holds two different performances. V is one shared instant, so the
// knock or rustle is heard once, on the side where it originated.
export function soundsFor(pair:Pair):Spot[]{
  if(!pair.projection){
    switch(pair.proof.key){
      case 'voice':return [{frame:4,track:'knock',gain:.45,side:0}];
      case 'silk':return [{frame:58,track:'cloth',gain:.32,side:1}];
      case 'hill':return [{frame:135,track:'cloth',gain:.18,side:0}];
      default:return [];
    }
  }
  const spots:Spot[]=[];
  for(const [index,n] of pair.parts.entries()){
    const side=index===1?1:0;
    const at=(frame:number,track:Spot['track'],gain:number)=>spots.push({frame,track,gain,side});
    switch(n.id){
      case 'slide':at(29,'bolt',.48);break;
      case 'reply-shut':at(6,'knock',.4);break;
      case 'show':at(96,'shutter',.54);break;
      case 'flee':at(98,'wood',.5);break;
      case 'fall':at(65,'cloth',.49);break;
      case 'scatter':at(56,'cloth',.33);break;
      case 'return-name':at(71,'cloth',.24);break;
      case 'return-back':at(41,'wood',.19);at(141,'wood',.13);break;
    }
  }
  return spots;
}

export function stereo(side:0|1,divider:number){
  // Centre of the visible panel, expressed as a stereo pan.
  return Math.max(.34,Math.min(.66,divider/100))-(side===0?1:0);
}
