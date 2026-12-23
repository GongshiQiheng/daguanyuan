import type {RefObject} from 'react';
import type {Performance} from './director';

export type StageShot={score:Performance;phase:Readonly<RefObject<number>>};

// Pick the instant once per beat. For instance, at .55 the jade has
// landed, the mirror is down, and the beads have changed hands.
export function stillPhase(score:Pick<Performance,'id'>){
  switch(score.id){
    case 'garden.morning/listen':return .831;
    case 'garden.morning/leaf':return .37;
    case 'original80.003.first-meeting/throw-jade':return .438;
    case 'original80.012.revisit/moment':return .298;
    case 'original80.015.revisit/moment':return .365;
    case 'original80.019.revisit/moment':return .439;
    case 'original80.026.closed-door/if-unbolt':return .867;
    case 'original80.027.butterflies/if-peek':return .5;
    case 'original80.050.snow-hill/moment':return .896;
    case 'original80.028.exchange/sashes':return .748;
    case 'original80.029.revisit/cut':return .463;
    case 'original80.030.revisit/trace':return .73;
    case 'original80.036.revisit/rise':return .713;
    case 'original80.036.revisit/release':return .514;
    case 'original80.048.picture/uncover':return .553;
    case 'original80.048.picture/recognize':return .667;
    case 'original80.059.revisit/moment':return .459;
    case 'original80.064.revisit/moment':return .973;
    case 'original80.075.round/sprig':return .51;
    case 'original80.076.flute/tears':return .584;
    case 'original80.076.miaoyu-arrives/appear':return .571;
    case 'original80.067.questioning/moment':return .587;
    case 'original80.074.confirmation/moment':return .884;
    case 'cheng120.081.revisit/moment':return .79;
    case 'cheng120.081.revisit/catch':return .889;
    case 'cheng120.090.revisit/moment':return .837;
    case 'cheng120.108.revisit/moment':return .886;
    case 'cheng120.111.revisit/moment':return .408;
    default:return .55;
  }
}

// Leave the transport clock alone. Switching motion back on resumes at
// the user's time, including any seeks while the tableau was displayed.
export function stagePhase(score:Performance,clock:RefObject<number>,still:boolean):StageShot['phase']{
  return still?{current:stillPhase(score)}:clock;
}
