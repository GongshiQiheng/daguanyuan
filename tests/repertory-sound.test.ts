import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import type {Repertory} from '../src/repertory/data';
import {stagePlan, propState, type Performance} from '../src/repertory/director';
import {eggAt, toss} from '../src/repertory/movement';
import {bow} from '../src/repertory/blocking';
import {burning, embroidery, jadeAt, traced} from '../src/repertory/stageActions';
import {StageMixer, stageCues, stageSample, useStageSound, type StageSound} from '../src/repertory/sound';

const data:Repertory = JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast = new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const plans=data.scenes.flatMap(s=>s.beats.map(b=>stagePlan(s,b,cast,false))).filter((p):p is Performance=>!!p);
const plan=(id:string)=>plans.find(p=>p.id.endsWith(id))!;
const first=plan('026.closed-door/call-1');
const knocks=stageCues(first).filter(c=>c.sound==='knock');

describe('sound and visual contact',()=>{
  it('uses actual gate taps and stays on the correct side of the shut gate',()=>{
    expect(knocks.map(c=>Number(c.at.toFixed(3)))).toEqual([.305,.456,.608]);
    expect(knocks[0].level).toBeGreaterThan(knocks[2].level);
    for(const {at} of knocks){
      expect(Math.sin((at-.267)*Math.PI*13.2)).toBeCloseTo(1);
      expect(propState(first,at).gate).toBe(0);
    }
    expect(stageCues(plan('026.closed-door/call-2')).some(c=>c.sound==='knock')).toBe(false);
    expect(stageCues(first).some(c=>c.sound==='cricket')).toBe(true);
    expect(stageCues(first).some(c=>c.sound==='step')).toBe(true);
  });

  it('matches prop contacts in the pavilion, dining hall, search and waterside',()=>{
    const window=plan('027.butterflies/open');
    const hinge=stageCues(window).find(c=>c.sound==='hinge')!;
    expect(propState(window,hinge.at).window).toBeGreaterThan(0);
    expect(propState(window,hinge.at).window).toBeLessThan(1);
    const egg=stageCues(plan('040.granny-banquet/egg')).filter(c=>c.sound==='drop');
    expect(egg.length).toBe(2);
    for(const cue of egg) expect(eggAt(cue.at)[1]).toBeLessThan(.04);
    expect(eggAt(.82)[1]).toBeGreaterThan(.09);
    const garments=stageCues(plan('074.search-chest/empty')).filter(c=>c.sound==='silk'&&c.at>.5);
    expect(garments.length).toBe(3);
    garments.forEach((c,i)=>{
      expect(toss(c.at,i)[1]).toBeCloseTo(.05);
      expect(toss(c.at-.002,i)[1]).toBeGreaterThan(.06);
    });
    expect(stageCues(plan('076.moon-poem/water')).find(c=>c.sound==='splash')?.at).toBe(.64);
    const wings=stageCues(plan('076.moon-poem/crane')).filter(c=>c.sound==='wing');
    expect(wings.at(-1)!.pan).toBeGreaterThan(wings[0].pan);
    expect(wings.at(-1)!.level).toBeLessThan(wings[0].level);
  });

  it('sounds the jade at impact and the pin on each of the eighteen strokes, never between strokes',()=>{
    const fall=plan('003.first-meeting/throw-jade');
    const impact=stageCues(fall).filter(c=>c.sound==='jade');
    expect(impact).toHaveLength(1);
    expect(impact[0].at).toBe(.504);
    expect(jadeAt(fall,impact[0].at).point[1]).toBeCloseTo(.034);
    expect(jadeAt(fall,impact[0].at-.01).point[1]).toBeGreaterThan(.1);
    expect(stageCues(plan('003.first-meeting/soothe')).some(c=>c.sound==='jade')).toBe(false);
    const soil=plan('030.revisit/trace');
    const cues=stageCues(soil).filter(c=>c.sound==='soil');
    expect(cues).toHaveLength(18);
    cues.forEach(({at},i)=>{
      const stroke=traced(soil,at);
      expect(stroke.n).toBeCloseTo(i);
      expect(stroke.tip[1]).toBeCloseTo(.017);
    });
    expect(stageCues(soil).some(c=>c.sound==='brush')).toBe(false);
    expect(stageCues(plan('030.revisit/palm')).some(c=>c.sound==='soil'||c.sound==='brush')).toBe(false);
  });

  it('separates stitching from the four clock strikes and fire from unburned paper',()=>{
    const sew=plan('052.revisit/stitch');
    const stitches=stageCues(sew).filter(c=>c.sound==='stitch');
    expect(stitches).toHaveLength(7);
    stitches.forEach(({at})=>{
      const {pin,center}=embroidery(sew,at);
      expect(pin[1]-center[1]).toBeCloseTo(.017);
      expect(embroidery(sew,at+.024).pin[1]-center[1]).toBeGreaterThan(.14);
    });
    expect(stageCues(sew).some(c=>c.sound==='chime')).toBe(false);
    const finish=stageCues(plan('052.revisit/finish'));
    expect(finish.filter(c=>c.sound==='chime').map(c=>c.at)).toEqual([.11,.30,.49,.68]);
    expect(finish.some(c=>c.sound==='stitch')).toBe(false);
    expect(stageCues(plan('097.revisit/old-cloth')).some(c=>c.sound==='ember'||c.sound==='tear')).toBe(false);
    for(const id of ['burn-cloth','burn-pages']){
      const shot=plan('097.revisit/'+id);
      const embers=stageCues(shot).filter(c=>c.sound==='ember');
      expect(embers[0].at).toBe(.56);
      expect(embers.every(c=>burning(shot,c.at).fall===1)).toBe(true);
      expect(embers.at(-1)!.level).toBeLessThan(embers[0].level);
    }
  });

  it('follows the four bows with the cloak and leaves the deck clear of snow footsteps',()=>{
    const cues=stageCues(plan('120.revisit/bows'));
    const cloak=cues.filter(c=>c.sound==='silk');
    expect(cloak).toHaveLength(4);
    for(const cue of cloak)expect(bow(cue.at)).toBeGreaterThan(.99);
    expect(cues.some(c=>c.sound==='crunch')).toBe(false);
    expect(cues.filter(c=>c.sound==='step').every(c=>c.at>.8 && c.pan<0)).toBe(true);
    expect(stageCues(plan('120.revisit/recognize')).some(c=>c.sound==='silk')).toBe(false);
  });

  it('distinguishes the book, the two torn fans, the later cleanup and writing',()=>{
    const names=(code:string)=>stageCues(plan(code)).map(c=>c.sound);
    expect(names('023.read-west/share')).toContain('page');
    for(const id of ['tear','another']) expect(names('031.revisit/'+id)).toContain('tear');
    expect(names('031.revisit/gather')).not.toContain('tear');
    expect(names('037.poetry-club/transcribe')).toContain('brush');
    expect(names('074.search-chest/open')).toContain('hinge');
  });

  it('breaks the phrase on the same cue as the reaction outside the bamboo court',()=>{
    const notes=stageCues(plan('087.revisit/moment')).filter(c=>c.sound==='qin'||c.sound==='broken');
    expect(notes.map(c=>c.at)).toContain(.397);
    expect(notes.at(-1)).toMatchObject({at:.573,sound:'broken'});
    expect(notes.filter(c=>c.sound==='qin').every(c=>c.at+stageSample('qin').length/24000/c.pitch/9<.573)).toBe(true);
  });

  it('keeps a small deterministic mono bank with smooth ends, bounded gain and valid timing',()=>{
    const effects = new Set<Parameters<typeof stageSample>[0]>(['room','garden','snow','shore','rain']);
    for(const p of plans){
      const cues=stageCues(p);
      let previous=0;
      for(const c of cues) {
        effects.add(c.sound);
        expect(c.at).toBeGreaterThanOrEqual(previous);
        expect(c.at).toBeLessThan(1);
        expect(Math.abs(c.pan)).toBeLessThanOrEqual(1);
        expect(c.level).toBeGreaterThan(0);
        expect(c.level).toBeLessThan(.6);
        expect(c.pitch).toBeGreaterThan(0);
        previous=c.at;
      }
    }
    let bytes=0;
    for(const name of effects){
      const pcm=stageSample(name);
      bytes+=pcm.byteLength;
      expect(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<=1),name).toBe(true);
      expect(Math.abs(pcm[0])+Math.abs(pcm.at(-1)!)).toBeLessThan(.0001);
      expect(pcm.some(x=>Math.abs(x)>.5)).toBe(true);
    }
    expect(bytes).toBeLessThan(3*1024*1024);
    const reference=stageSample('knock');
    expect(stageSample('knock').every((v,i)=>v===reference[i])).toBe(true);
  });
});

class FakeSource {
  loop=false;
  playbackRate={value:1};
  buffer?:{duration:number};
  connect=vi.fn();
  disconnect=vi.fn();
  start=vi.fn();
  stop=vi.fn();
}
class FakeAudio extends EventTarget {
  currentTime=0;
  state='running';
  sources:FakeSource[]=[];
  buffers:number[]=[];
  resume=vi.fn(async()=>{});
  close=vi.fn(async()=>{this.state='closed'});
  createGain(){
    return {connect:vi.fn(),disconnect:vi.fn(),gain:{setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),
      cancelScheduledValues:vi.fn(),setTargetAtTime:vi.fn()}};
  }
  createStereoPanner(){return {connect:vi.fn(),disconnect:vi.fn(),pan:{value:0}}}
  createBufferSource(){
    const node = new FakeSource();
    this.sources.push(node);
    return node;
  }
  createBuffer(_channels:number,length:number,rate:number){
    this.buffers.push(length);
    return {duration:length/rate,copyToChannel:vi.fn()};
  }
  get taps(){return this.sources.filter(s=>s.buffer?.duration===.34)}
}

function theatre(start:number, rate=1) {
  const doc=Object.assign(new EventTarget(),{hidden:false});
  const pending=new Map<number,()=>void>();
  let serial=0;
  vi.stubGlobal('document',doc);
  vi.stubGlobal('requestAnimationFrame',(fn:()=>void)=>{pending.set(++serial,fn);return serial});
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>pending.delete(id));
  const audio=new FakeAudio();
  const mixer=new StageMixer(audio as unknown as AudioContext);
  const clock={phase:{current:start},playing:true,rate};
  function frame(phase:number){
    clock.phase.current=phase;
    const callbacks=Array.from(pending.values());
    pending.clear();
    for(const fn of callbacks)fn();
  }
  const hide=(value:boolean)=>{doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'))};
  return {clock,frame,audio,mixer,pending,hide};
}
afterEach(()=>vi.unstubAllGlobals());

describe('opt-in and shot lifetime',()=>{
  it('never creates audio on mount, unlocks synchronously and closes on toggle',()=>{
    const created:FakeAudio[]=[];
    class Context extends FakeAudio {constructor(){super();created.push(this)}}
    vi.stubGlobal('window',{AudioContext:Context});
    let controls:StageSound;
    function Reader(){
      controls=useStageSound();
      return null;
    }
    renderToStaticMarkup(createElement(Reader));
    expect(controls!.enabled).toBe(false);
    expect(created).toHaveLength(0);
    controls!.toggle();
    expect(created).toHaveLength(1);
    expect(created[0].resume).toHaveBeenCalledOnce();
    expect(created[0].sources).toHaveLength(0);
    controls!.toggle();
    expect(created[0].close).toHaveBeenCalledOnce();
  });

  it.each([.5,1,1.5,2])('triggers exactly three taps, once, at speed %s',rate=>{
    const {mixer,clock,frame,audio,pending}=theatre(0,rate);
    mixer.follow(first,clock);
    const dt=rate*32/first.beat.durationMs;
    for(let f=dt; f<1;f+=dt) {
      frame(f);frame(f);
      expect(audio.taps.length).toBe(knocks.filter(c=>c.at<=f).length);
    }
    frame(1);
    expect(audio.taps.length).toBe(3);
    expect(audio.buffers.filter(l=>l===Math.round(.34*24000))).toHaveLength(1);
    expect(pending.size).toBe(0);
    expect(audio.sources.every(s=>s.disconnect.mock.calls.length===1)).toBe(true);
    mixer.dispose();
  });

  it('cuts a playing sound on pause or drawer, rebinds the new beat and skips past taps',()=>{
    const {mixer,clock,frame,audio,pending}=theatre(.30);
    const pause=mixer.follow(first,clock);
    frame(.31);
    expect(audio.taps).toHaveLength(1);
    pause();
    expect(audio.taps[0].stop).toHaveBeenCalledOnce();
    expect(pending.size).toBe(0);
    frame(.60);
    mixer.follow(first,clock);
    expect(audio.taps).toHaveLength(1);
    frame(.61);
    expect(audio.taps).toHaveLength(2);
    mixer.follow(plan('026.closed-door/call-2'),clock);
    expect(audio.taps[1].disconnect).toHaveBeenCalledOnce();
    expect(pending.size).toBe(1);
    mixer.dispose();
    expect(audio.close).toHaveBeenCalledOnce();
    expect(pending.size).toBe(0);
  });

  it('mutes at once when hidden and ignores skipped intervals and stale visibility events',()=>{
    const {mixer,clock,frame,audio,pending,hide}=theatre(0);
    mixer.follow(first,clock);
    frame(.44); // direct seek, deliberately crossing the first tap
    expect(audio.taps).toHaveLength(0);
    frame(.46);
    expect(audio.taps).toHaveLength(1);
    hide(true);
    expect(audio.taps[0].disconnect).toHaveBeenCalledOnce();
    expect(pending.size).toBe(0);
    frame(.615);
    hide(false);
    frame(.625);
    expect(audio.taps).toHaveLength(1);
    mixer.dispose();
    const count=audio.sources.length;
    hide(true);hide(false);
    expect(audio.sources.length).toBe(count);
    expect(pending.size).toBe(0);
  });

  it('waits for the audio context and plays only atmosphere during reduced motion',()=>{
    const {mixer,clock,frame,audio,pending}=theatre(.30);
    audio.state='suspended';
    mixer.follow(first,clock,true);
    expect(pending.size).toBe(0);
    audio.state='running';
    audio.dispatchEvent(new Event('statechange'));
    frame(.31);
    expect(audio.sources).toHaveLength(1);
    expect(audio.sources[0].loop).toBe(true);
    audio.state='suspended';
    audio.dispatchEvent(new Event('statechange'));
    expect(pending.size).toBe(0);
    expect(audio.sources[0].stop).toHaveBeenCalledOnce();
    mixer.dispose();
  });

  it('starts the shower at the first rain, restores only ambience after seeking and switches to snow on deck',()=>{
    const {mixer,clock,frame,audio,hide}=theatre(.118);
    const shower=plan('030.revisit/rain');
    mixer.follow(shower,clock);
    frame(.129);
    expect(audio.sources).toHaveLength(0);
    frame(.13);
    expect(audio.sources).toHaveLength(1);
    expect(audio.sources[0].loop).toBe(true);
    expect(audio.sources[0].buffer?.duration).toBe(stageSample('rain').length/24000);
    frame(.141);
    expect(audio.sources).toHaveLength(2);
    frame(.63);
    expect(audio.sources.filter(s=>!s.loop)).toHaveLength(1);
    expect(audio.sources[1].stop).toHaveBeenCalledOnce();
    expect(audio.sources.at(-1)!.loop).toBe(true);
    hide(true);
    expect(audio.sources.at(-1)!.disconnect).toHaveBeenCalledOnce();
    hide(false);
    mixer.follow(plan('120.revisit/bows'),clock);
    expect(audio.sources.at(-1)!.buffer?.duration).toBe(stageSample('snow').length/24000);
    expect(audio.sources.filter(s=>!s.loop)).toHaveLength(1);
    mixer.dispose();
  });

  it.each([.5,1,1.5,2])('sounds four clock strikes without replay after a pause at speed %s',rate=>{
    const {mixer,clock,frame,audio}=theatre(0,rate);
    const finish=plan('052.revisit/finish');
    const strikes=()=>audio.sources.filter(s=>s.buffer?.duration===1.57);
    const stop=mixer.follow(finish,clock);
    const dt=rate*32/finish.beat.durationMs;
    let f=dt;
    for(;f<.37;f+=dt)frame(f);
    expect(strikes()).toHaveLength(2);
    stop();
    expect(strikes().every(s=>s.stop.mock.calls.length===1)).toBe(true);
    mixer.follow(finish,clock);
    for(;f<1;f+=dt)frame(f);
    expect(strikes()).toHaveLength(4);
    expect(audio.buffers.filter(l=>l===1.57*24000)).toHaveLength(1);
    mixer.dispose();
  });
});
