// Optional reproduction from the private, unmodified Sound WAVs. The build
// ships only the auditioned, trimmed mixes and never reads continuation data.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const score=[
  ['Theme','gate',0,60,8], ['Moths','stream',0,59,2], ['Farewell','blossom',0,83,-3],
  ['Night','eaves',15.3,9.1,29], ['Water','pond',.47,24,12], ['Hill','trees',23,16,16],
  ['Knock','knock',0,1.13,16], ['Latch','bolt',.3,3.7,1],
  ['Wood','wood',.035,1.62,8],['Cloth','cloth',.11,2.56,12],
  ['Shutter','shutter',.41,2.99,12],['Room','room',.1,2.98,9],
  ['Plank','steps-deck',0,5.43,13], ['Garden','steps-path',0,5.43,12],
];
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const assets=score.map(([name,key,offset,seconds,db])=>{
  const dir='.local/steam-sound/'+name+'/';
  const files=readdirSync(dir).filter(f=>f.endsWith('.wav'));
  if(files.length!==1)throw Error('Expected one original in '+dir);
  const input=dir+files[0], dest='assets/demo/audio/'+key+'.ogg';
  const loop=['pond','trees','eaves'].includes(key);
  const fade=key.startsWith('steps-')?.1:seconds>60?3:seconds>5?1:.08;
  const trim='atrim=start='+offset+':duration='+seconds+',asetpts=PTS-STARTPTS,highpass=f=64,volume='+db+'dB';
  const ff=process.env.FFMPEG||'ffmpeg';
  const flags=['-v','error','-y'];
  const destination=['-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact','-c:a','libvorbis','-q:a','5',dest];
  if(loop){
    // Keep a full second of audio on each side of the wrap. No partial
    // packets at concat boundaries, even when the WAV started off frame.
    const format=['-ar','48000','-ac','2','-f','f32le'];
    const data=execFileSync(ff,[...flags,'-i',input,'-af',trim,...format,'pipe:1'],{maxBuffer:16*1024*1024});
    const src=new Float32Array(data.buffer,data.byteOffset,data.length/4);
    const span=48000*2;
    if(src.length!==Math.round(span*seconds))throw Error('Incomplete loop '+name);
    const out=src.slice(span);
    for(let i=0;i<span;i++){
      const r=Math.PI*.5*Math.floor(i/2)/47999;
      const ix=out.length-span+i;
      out[ix]=out[ix]*Math.cos(r)+src[i]*Math.sin(r);
    }
    execFileSync(ff,[...flags,...format,'-i','pipe:0',...destination],{input:Buffer.from(out.buffer)});
  }else{
    const filter=trim+',afade=t=in:d=0.015,afade=t=out:st='+(seconds-fade)+':d='+fade;
    execFileSync(ff,[...flags,'-i',input,'-af',filter,...destination]);
  }
  return {track:key,source:'OpenAI Sound · '+name,sourceSHA256:sha(input),offset,seconds,db,crossfade:loop?1:0,sha256:sha(dest)};
});
writeFileSync('assets/demo/audio/credits.json',JSON.stringify({version:1,assets},null,2)+'\n');
