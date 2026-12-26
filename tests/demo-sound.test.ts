import {afterEach,describe,expect,it,vi} from 'vitest';
import {createPair} from '../src/demo/counterpoint';
import {soundsFor,stereo,stride,type Contact} from '../src/demo/foley';
import {steps,story} from '../src/demo/journey';
import {defaults} from '../src/demo/profile';
import {duetSound,footfall,levels,soundscape,unlock} from '../src/demo/sound';

const started:Source[]=[],panners:{value:number}[]=[];
class Outlet {connect(){}disconnect(){}}
class Source extends Outlet {
  onended?:()=>void;
  playbackRate={value:1};
  loop=false;
  buffer='';
  stopped=false;
  start(){started.push(this);}
  stop(){this.stopped=true;}
}
class Monitor {
  currentTime=0;
  resume(){return Promise.resolve();}
  createBufferSource(){return new Source();}
  createGain(){
    const gain={value:0,setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}};
    return Object.assign(new Outlet(),{gain});
  }
  createStereoPanner(){
    const pan={value:0};panners.push(pan);
    return Object.assign(new Outlet(),{pan});
  }
  decodeAudioData(file:string){return file;}
}
afterEach(()=>vi.unstubAllGlobals());
const settled=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
describe('游园脚步与两侧的动作声',()=>{
  it('uses actual path length in both directions, ignoring jumps and idle frames',()=>{
    for(const place of ['gate','pavilion','peach'] as const){
      const walk=stride(place);
      expect(walk(0)).toBeUndefined();
      expect(walk(.82)).toBeUndefined();
      const contacts=Array.from({length:300},(_,i)=>walk((i<150?1:-1)*.02)).filter((c):c is Contact=>!!c);
      expect(contacts).toHaveLength(10);
      expect(contacts[0].track).toBe(place==='pavilion'?'steps-deck':'steps-path');
      expect(new Set(contacts.map(c=>c.offset)).size).toBeGreaterThan(1);
      expect(contacts.every((c,i)=>c.pan*(i%2?1:-1)>0&&c.offset+c.duration<=5.43)).toBe(true);
      for(let k=0;k<50;k++)expect(walk(0)).toBeUndefined();
    }
  });
  it('places each shared sound on one side even when the centre changes',()=>{
    for(const p of story.proofs){
      const sounds=soundsFor(createPair(p));
      expect(sounds).toHaveLength(1);
      expect(sounds[0].frame).toBeGreaterThan(0);
      expect(sounds[0].frame).toBeLessThan(p.duet.duration);
    }
    for(const divider of [34,50,66]){
      expect(stereo(0,divider)).toBeLessThan(0);
      expect(stereo(1,divider)).toBeGreaterThan(0);
      expect(stereo(1,divider)-stereo(0,divider)).toBeCloseTo(1);
    }
  });
  it('lets a phrase finish, protects the newer crossfade and cancels late effects on exit or mute',async()=>{
    vi.stubGlobal('window',{AudioContext:Monitor});
    vi.stubGlobal('AudioContext',Monitor);
    vi.stubGlobal('document',{hidden:false,addEventListener(){}});
    vi.stubGlobal('fetch',async(file:string)=>({ok:true,arrayBuffer:async()=>file}));
    unlock(defaults);
    const songs=()=>started.filter(s=>s.buffer.includes('/gate.'));
    await soundscape(steps[0]);
    await soundscape(steps[1]);
    expect(songs()).toHaveLength(1);
    songs()[0].onended?.();
    expect(songs()).toHaveLength(1);
    await soundscape(steps[1]);
    expect(songs()).toHaveLength(2);
    const old=songs()[1],stage=steps.find(s=>s.id==='silk')!;
    await soundscape(stage);
    expect(old.stopped).toBe(true);
    old.onended?.();
    await soundscape(stage);
    expect(started.filter(s=>s.buffer.includes('/stream.'))).toHaveLength(1);
    const voice=createPair(story.proofs[0]);
    const stopped=duetSound(voice);
    const n=started.length;
    stopped.tick(3,5);stopped.close();
    await settled();
    expect(started).toHaveLength(n);
    const replay=duetSound(voice);
    voice.cue(5);replay.tick(3,5);replay.tick(5,9);
    await settled();
    expect(started.at(-1)?.buffer).toContain('/knock.');
    expect(started).toHaveLength(n+1);
    expect(panners.at(-1)?.value).toBe(-.5);
    replay.close();
    expect(started.at(-1)?.stopped).toBe(true);
    const step=stride('peach');step(.14);const contact=step(.13)!;
    footfall(contact);levels({...defaults,mute:true});
    await settled();expect(started).toHaveLength(n+1);
    levels(defaults);footfall(contact);await settled();
    expect(started.at(-1)?.buffer).toContain('steps-path.ogg');
    expect(started).toHaveLength(n+2);
    await soundscape(null);
  });
});
