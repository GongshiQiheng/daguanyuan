// Edit decision list for footage from the player-accessible P, V and X timelines.
// Source frames and encoders stay outside the depot. See docs/world/demo/STORE.zh-CN.md.
import {execFileSync,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {destination,movie} from './spec.mjs';
import {digest} from '../book.mjs';

const take=process.env.DEMO_FOOTAGE||'.local/demo-review/take';
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const output=join(destination,movie);
const run=args=>execFileSync(ffmpeg,['-hide_banner','-nostdin','-y',...args],{stdio:'inherit'});
mkdirSync(dirname(output),{recursive:true});
const shots=[
  ['outside',16,44],
  ['door',11,46],
  ['sleep',22,58],
  ['voice',71,93],
  ['answer-hud',null,44],
  ['answer-hover',null,31],
  ['slide-act',null,26],
  ['slide',18,119],
  ['light',41,85],
  ['chase',8,82],
  ['silk-hud',null,33],
  ['wings',31,48],
  ['silk',56,92],
  ['exchange-pin0',null,35],
  ['shutter',38,105],
  ['proof',null,34],
  ['proof-select',null,33],
  ['petals-hud',null,35],
  ['carry',39,68],
  ['hollow',16,58],
  ['folio',null,45],
  ['hill',84,104],
  ['fall',24,49],
  ['promise',23,64],
  ['return',15,78],
  ['which',108,90],
  ['tomorrow',10,78],
  ['night',1,55],
  ['title',null,68],
];
const length=shots.reduce((n,[,,count])=>n+count,0);
const seconds=length/30;
const start=name=>{
  const index=shots.findIndex(([cut])=>name===cut);
  if(index===-1)throw Error('Missing cut '+name);
  return shots.slice(0,index).reduce((n,[,,count])=>n+count,0)/30;
};
const visual=[],filter=[];
for(const [i,[cut,from,n]] of shots.entries()){
  const still=from===null;
  const path=join(take,cut);
  const name=f=>path+'/'+String(f).padStart(4,'0')+'.jpg';
  if(still){
    if(!existsSync(path+'.png'))throw Error('Missing '+path+'.png');
    visual.push('-framerate','30','-i',path+'.png');
  }else{
    for(let k=from;k<from+n;k++)if(!existsSync(name(k)))throw Error('Missing '+name(k));
    visual.push('-framerate','30','-start_number',String(from),'-i',path+'/%04d.jpg');
  }
  const freeze=still?'loop=loop='+(n-1)+':size=1:start=0,':'';
  filter.push('['+i+':v]'+freeze+'trim=end_frame='+n+',scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1,settb=1/30,setpts=N[v'+i+']');
}
filter.push(shots.map((_,i)=>'[v'+i+']').join('')+'concat=n='+shots.length+':v=1:a=0,fade=t=out:st='+(seconds-.48)+':d=0.46[v]');

// Track, destination start time, source in-point, length, gain in dB, fades and loop.
const chase=start('chase'),day=start('petals-hud');
const score=[
  ['gate',0,0,chase+.14,1.6,.22,1.38],
  ['eaves',0,0,chase,-3,.1,.82,true],
  ['knock',.12,0,1.13,1.8,.005,.13],
  ['knock',start('voice')-.22,.018,1.07,-1,.002,.12],
  ['bolt',start('slide')+.09,0,3.7,2.4,.025,.16],
  ['stream',chase-.76,3.8,day-chase+.89,-1.7,.85,1.12],
  ['pond',chase-.82,.2,day-chase+.86,-1.3,.95,1.62],
  ['wood',chase+.09,.055,1.51,0,.02,.18],
  ['cloth',start('silk')+1.34,0,2.52,1.9,.06,.27],
  ['shutter',start('shutter')+.16,0,2.98,1.35,.05,.14],
  ['blossom',day-.87,8,seconds-day+.87,-1.4,.95,1.85],
  ['trees',day-.65,0,start('night')-day+.6,8,.78,1.25,true],
  ['eaves',start('night')-.5,0,seconds-start('night')+.48,-3,.66,.9],
  ['cloth',start('carry')-.41,0,2.56,.36,.045,.46],
  ['cloth',start('fall')+.15,.12,1.86,1.6,.085,.38],
  ['bolt',start('which')+.05,1,2.55,-5,.1,.23],
];
const stems=[],buses=[];
const sources=JSON.parse(readFileSync('assets/demo/audio/credits.json','utf8')).assets;
for(const [i,[track,at,skip,time,gain,attack,release,loop]] of score.entries()){
  const file='assets/demo/audio/'+track+'.ogg';
  if(digest(readFileSync(file))!==sources.find(a=>a.track===track)?.sha256)throw Error('Unverified sound '+track);
  if(loop)stems.push('-stream_loop','-1');
  stems.push('-i',file);
  buses.push('['+i+':a]atrim=start='+skip+':duration='+time+',asetpts=PTS-STARTPTS,'
    +'aresample=48000,aformat=channel_layouts=stereo,volume='+gain+'dB,afade=t=in:d='+attack
    +',afade=t=out:st='+(time-release)+':d='+release+',adelay='+Math.round(at*48000)+'S:all=1[a'+i+']');
}
buses.push(score.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+score.length+':normalize=0:duration=longest,atrim=duration='+seconds+'[bus]');
const raw=join(take,'premix.wav'),master=join(take,'stereo.wav');
run(['-v','error',...stems,'-filter_complex',buses.join(';'),'-map','[bus]','-t',String(seconds),'-c:a','pcm_f32le',raw]);
const target='loudnorm=I=-15.5:TP=-2:LRA=10';
const measure=spawnSync(ffmpeg,['-hide_banner','-i',raw,'-af',target+':print_format=json','-f','null','-'],{encoding:'utf8'});
if(measure.status!==0)throw Error(measure.stderr);
const m=JSON.parse(measure.stderr.slice(measure.stderr.lastIndexOf('{'),measure.stderr.lastIndexOf('}')+1));
run(['-v','error','-i',raw,'-af',target+':measured_I='+m.input_i+':measured_TP='+m.input_tp+':measured_LRA='+m.input_lra
  +':measured_thresh='+m.input_thresh+':offset='+m.target_offset+':linear=true,aresample=48000','-c:a','pcm_s24le',master]);
const cfg=['-v','error','-filter_complex_threads','4',...visual,'-i',master,'-filter_complex',filter.join(';'),
  '-map','[v]','-map',shots.length+':a:0','-t',String(seconds),'-r','30','-c:v','libx264','-preset','medium','-threads','4',
  '-b:v','16M','-maxrate','25M','-bufsize','32M','-g','60','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:a','aac','-b:a','256k','-ar','48000','-ac','2','-map_metadata','-1','-movflags','+faststart',output];
run(cfg);
run(['-v','error','-i',output,'-vf','select=eq(n\\,'+Math.round(start('chase')*30+38)+')','-frames:v','1',join(dirname(output),'frame.png')]);
console.log({seconds,frames:length,output});
