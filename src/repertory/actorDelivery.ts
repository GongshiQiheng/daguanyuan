import {ease} from './staging';

// Staging choices, independent of the text. An actor keeps the same
// manner in the gallery, in the garden and on the little stage.
type Manner = {pace:number; opening:number; tilt:number; chin:number; accent:number};
const house:Record<string,Manner> = {
  daiyu:    {pace:3.28,opening:.152,tilt:-.055,chin:.043,accent:.76},
  baoyu:    {pace:3.97,opening:.194,tilt:.043,chin:-.024,accent:1.02},
  baochai:  {pace:3.07,opening:.161,tilt:.023,chin:.011,accent:.63},
  wangxifeng:{pace:4.29,opening:.206,tilt:-.031,chin:-.043,accent:1.18},
  xiangyun: {pace:4.1, opening:.201,tilt:.063,chin:-.018,accent:1.12},
  qingwen:  {pace:4.27,opening:.192,tilt:-.046,chin:-.032,accent:1.15},
  xiren:    {pace:3.48,opening:.162,tilt:.034,chin:.029,accent:.73},
  tanchun:  {pace:3.81,opening:.176,tilt:-.013,chin:-.039,accent:.96},
  zijuan:   {pace:3.66,opening:.179,tilt:.049,chin:.027,accent:.87},
  pinger:   {pace:3.51,opening:.169,tilt:-.025,chin:.033,accent:.71},
  jiamu:    {pace:2.87,opening:.159,tilt:.012,chin:.058,accent:.64},
  liulaolao:{pace:3.17,opening:.22, tilt:-.058,chin:.046,accent:1.22},
};

function delivery(id:string) {
  let key=17;
  for(const ch of id)key=(key*31+ch.charCodeAt(0))%65521;
  const seed=key/65521, off=key%71/71;
  const note=house[id]??{
    pace:3.16+.8*off,opening:.15+.038*seed,tilt:(seed-.5)*.082,chin:(off-.5)*.053,accent:.74+.23*seed,
  };
  return {...note,beat:seed*2*Math.PI,period:3.56+1.88*off,first:1.01+2.27*seed};
}

const ensemble = new Map<string,ReturnType<typeof delivery>>();
export function manner(id:string){
  let profile=ensemble.get(id);
  if(!profile){profile=delivery(id);ensemble.set(id,profile)}
  return profile;
}

// Time is absolute, so a reversed seek cannot leave a mouth half open.
// This is silent acting to the score, without inferring phonemes or words.
export function deliveryAt(id:string,seconds:number,voice:number,still:boolean){
  if(still)return {blink:0,speak:0,round:0,brow:0,stress:0};
  const {pace,opening,accent,beat,first,period}=manner(id);
  const lid=(seconds+period-first)%period;
  const blink=ease(lid,0,.073)*(1-ease(lid,.095,.219));
  if(!voice)return {blink,speak:0,round:0,brow:0,stress:0};
  const pulse=seconds*Math.PI*pace+beat+.47*Math.sin(4.37*seconds+beat);
  const crest=.5+.5*Math.sin(5.12*seconds+beat);
  const stress=voice*accent*crest**2;
  return {
    blink,stress,
    speak:voice*(.009+opening*(.62+.38*crest)*Math.sin(pulse)**2),
    round:voice*(.058+.657*Math.sin(pulse*.49+.64)**4),
    brow:.24*stress*(1-blink),
  };
}
