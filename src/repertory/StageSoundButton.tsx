import {Volume2,VolumeX} from 'lucide-react';
import type {Performance} from './stagePlan';
import type {useTimeline} from './useTimeline';
import {useStageAudio,useStageSound} from './sound';

type Props={
  plan:Performance|null;
  clock:Pick<ReturnType<typeof useTimeline>,'phase'|'playing'|'rate'>;
  still:boolean;
};

// Loaded together with the first performance. The click itself must
// still create and resume the AudioContext synchronously.
export default function StageSoundButton({plan,clock,still}:Props){
  const sound=useStageSound();
  useStageAudio(sound,plan,clock,still);
  if(!plan||!sound.supported)return null;
  return <button aria-label="演出音效" title={sound.enabled?'关闭演出音效':'开启演出音效'} aria-pressed={sound.enabled} className="replay-icon" onClick={sound.toggle}>
    {sound.enabled?<Volume2 size={18}/>:<VolumeX size={18}/>}
  </button>;
}
