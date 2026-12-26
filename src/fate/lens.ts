import type {Vec3} from '../data/types';
import type {SiteShot} from '../repertory/court';
import type {LateStep} from './sequel';
import type {Step} from './save';

// Local stage coordinates. The renderer alone owns the current projection,
// including manual orbits, narrow portraits and a restored canvas.
export const points:Partial<Record<Step|LateStep,Vec3>>={
  burial:[-.862,1.056,-.503],hillside:[.06,.026,.53],gate:[.205,1.149,.115],window:[-1.264,1.618,.917],linen:[.18,1.195,.65],
  winter:[.561,.864,.621],needle:[-.073,.77,.36],search:[0,.466,.305],
  summons:[-.66,1.22,.08],agency:[.219,1.19,.55],spring:[-.378,1.518,.328],
  ink:[-.033,.825,.696],gathering:[0,.81,.648],
};
type Pin={element:HTMLElement;point:Vec3;shot:SiteShot};
export const lens:{pins:Set<Pin>;paint?:()=>void}={pins:new Set()};
export function pinTo(pin:Pin){
  lens.pins.add(pin);
  lens.paint?.();
  return ()=>{lens.pins.delete(pin)};
}
