import assert from 'node:assert/strict';
import {sampleSummary} from '../../../scripts/desktop/measurements.mjs';

// Use the same nearest-rank convention as the native sampler. Intervals are
// summarized inside the app. Do not pool or average segment percentiles.
function range(values) {
  const sorted=values.toSorted((a,b)=>a-b);
  assert(sorted.length && sorted.every(n=>Number.isFinite(n)&&n>=0));
  const at=index=>Math.round(10*sorted[index])/10;
  return {min:at(0),p50:at(Math.ceil(sorted.length/2)-1),max:at(sorted.length-1)};
}

export function groups(cycles) {
  assert(cycles.length>=6);
  return Array.from({length:6},(_,i)=>{
    const portion=cycles.slice(Math.floor(i*cycles.length/6),Math.floor((i+1)*cycles.length/6));
    const visits=portion.flatMap(c=>c.tours);
    const m=sampleSummary(visits);
    return {
      endMs:portion.at(-1).endMs,visits:visits.length,frames:m.frames,
      over33Ms:m.over33Ms,over50Ms:m.over50Ms,over100Ms:m.over100Ms,worstMs:m.worstIntervalMs,
      rendererMiB:range(visits.map(t=>t.os.workingSetKiB.renderer/1024)),
      jsHeapMiB:range(visits.flatMap(t=>t.timing.jsHeapBytes.map(b=>b/1048576))),
      readyMs:range(visits.map(t=>t.readyMs)),
    };
  });
}

export function byPlace(cycles) {
  return Object.fromEntries(['gate','pavilion','peach'].map(place=>{
    const visits=cycles.flatMap(c=>c.tours.filter(v=>v.set===place));
    assert.equal(visits.length,cycles.length);
    const {frames,worstSampleP95Ms,worstSampleP99Ms,worstIntervalMs,over33Ms,over100Ms}=sampleSummary(visits);
    return [place,{
      frames,worstSampleP95Ms,worstSampleP99Ms,worstIntervalMs,over33Ms,over100Ms,
      readyMs:range(visits.map(t=>t.readyMs)),
      affectedVisits:visits.filter(t=>t.timing.over100Ms>0).length,
    }];
  }));
}

// Check the same rounds on both runs, not the same elapsed wall time.
// Select the span from first to last >100 ms stall in the initial run.
export function compareWindow(first,second) {
  const hits=first.flatMap((cycle,i)=>cycle.tours.some(v=>v.timing.over100Ms>0)?[i]:[]);
  const low=hits.at(0), high=hits.at(-1);
  assert(hits.length && high<second.length);
  const report=list=>{
    const tours=list.slice(low,high+1).flatMap(c=>c.tours);
    const {frames,worstIntervalMs,over33Ms,over100Ms}=sampleSummary(tours);
    return {beginMs:list[low-1]?.endMs??0,endMs:list[high].endMs,frames,worstIntervalMs,over33Ms,over100Ms};
  };
  return {from:low+1,to:high+1,hour:report(first),solo:report(second)};
}
