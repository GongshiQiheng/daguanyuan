import {courtyardTrails,type WalkPoint} from './courtyardTrails';
import {watersideTrails} from './watersideTrails';
import {entryTrails} from './entryTrails';

export const walkingLines:Record<string,WalkPoint[]>={...entryTrails,...courtyardTrails,...watersideTrails};
