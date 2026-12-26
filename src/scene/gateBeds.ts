import type {Manifest} from '../data/types';

// The six west peonies would reach Qingwen's chin in the reverse shot.
// Lower only this bed on stage. Keep the original records for ordinary
// visits, map overlays and the other seasons.
export function gateBeds(manifest:Manifest,onStage:boolean){
  const beds=manifest.sunwenPlanting??[];
  const mark=onStage&&manifest.places.find(p=>p.id==='yihongyuan')?.position;
  if(!mark)return beds;
  return beds.map(p=>{
    if(p.placeId!=='yihongyuan'||p.kind!=='peony')return p;
    const x=p.position[0]-mark[0],z=p.position[2]-mark[2];
    return x> -10.4&&x< -6.4&&z>8.9&&z<11.2?{...p,scale:p.scale*.69}:p;
  });
}
