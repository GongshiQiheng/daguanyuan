import {describe,expect,test} from 'vitest';
import {sampleSummary} from '../scripts/desktop/measurements.mjs';
import {startupSummary} from '../scripts/desktop/startup.mjs';
import {product} from '../scripts/desktop/paths.mjs';

function slice(timing={},MiB=350) {
  return {
    timing:{pixels:[1920,1080],source:'webgl-active-raf',frames:240,elapsedMs:4000,drawCalls:5520,
      fps:60,p50Ms:16.7,p95Ms:17.4,p99Ms:18.3,maxMs:33.3,over33Ms:0,over50Ms:0,over100Ms:0,...timing},
    os:{workingSetKiB:{renderer:MiB*1024,main:undefined,gpuProcess:null}},
  };
}

describe('measure rendered intervals, excluding time outside sample windows',()=>{
  test('weighs frame rate by measured duration and keeps tail latency per window',()=>{
    const stats=sampleSummary([slice(),slice({elapsedMs:8000,fps:30,p50Ms:33.3,p95Ms:34,p99Ms:41,
      maxMs:121,over33Ms:16,over50Ms:2,over100Ms:1,pixels:[1280,720]})]);
    expect(stats).toMatchObject({samples:2,resolutions:['1920x1080','1280x720'],frames:480,activeMs:12000,
      fps:40,worstSampleP95Ms:34,worstSampleP99Ms:41,worstIntervalMs:121,over33Ms:16,over50Ms:2,over100Ms:1});
    expect(stats.workingSetMiB).toEqual({renderer:{count:2,max:350}});
  });
  test('compares disjoint working set samples with one full group at each end',()=>{
    const {workingSetMiB}=sampleSummary(Array.from({length:20},(_,i)=>slice({},300+i)));
    expect(workingSetMiB.renderer).toEqual({count:20,firstNineMean:304,lastNineMean:315,max:319});
    expect(sampleSummary(Array(17).fill(slice())).workingSetMiB.renderer.firstNineMean).toBeUndefined();
  });
  test.each([{frames:150},{source:'timer'},{drawCalls:0},{elapsedMs:0},{fps:28},{over33Ms:241},
    {over50Ms:1},{over100Ms:-2},{over33Ms:0.6},{p99Ms:14},{maxMs:Infinity}])('rejects impossible counters %j',bad=>{
    expect(()=>sampleSummary([slice(bad)])).toThrow();
  });
});

describe('packaged launch checks',()=>{
  const digest='c'.repeat(64);
  const manifest={product,fixture:false,target:'darwin-arm64',files:[{path:'game/Resources/app.asar',sha256:digest}]};
  const part={platform:'darwin',version:product.version,issues:[]};
  const launches=()=>[300,550,400,270,330].map(ms=>({
    fixture:false,target:manifest.target,asarSha256:digest,
    first:{...part,resume:false,canvases:1,openingFrame:{luma05:10,luma95:182},titleMs:110,
      launchToTitleMs:ms,stageMs:780,stagePaintMs:813,localProfile:'never copy'},
    second:{...part,resume:true,saveSlots:1},
  }));
  test('reports the middle fresh-profile observation without leaking test details',()=>{
    const data=startupSummary(launches(),manifest);
    expect(data.profiles).toBe(5);
    expect(data.range.launchToTitleMs).toEqual({min:270,median:330,max:550});
    expect(JSON.stringify(data)).not.toContain('never copy');
  });
  test('rejects a short run, another build, a failed restart and a blank opening',()=>{
    expect(()=>startupSummary(launches().slice(1),manifest)).toThrow();
    for(const change of [r=>r.asarSha256='b'.repeat(64),r=>r.second.saveSlots=0,r=>r.first.openingFrame.luma95=11,
      r=>r.first.stagePaintMs=0,r=>r.first.resume=true]){
      const runs=launches();
      change(runs[2]);
      expect(()=>startupSummary(runs,manifest)).toThrow();
    }
  });
});
