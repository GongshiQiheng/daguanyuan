import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe,expect,it} from 'vitest';
import {digest,product,root} from '../scripts/desktop/paths.mjs';
import {windowsReportIdentity,windowsReportPage,readWindowsTest} from '../scripts/desktop/windows-report.mjs';

// These are synthetic data for the offline viewer. No Windows test is run here.
const content=Buffer.from(JSON.stringify({script:{sha256:digest(readFileSync(join(root,'data/canon/demo-journey.json')))}}));
const manifest={product,target:'win32-x64',fixture:false,archive:{sha256:'a'.repeat(64)},files:[
  {path:'DaguanyuanDemo.exe',sha256:'b'.repeat(64)},
  {path:'resources/app.asar',sha256:'c'.repeat(64)},
  {path:'content.json',sha256:digest(content)},
]};
const build=windowsReportIdentity(manifest,content);
const places=['gate','pavilion','peach'];
function sample(hour=false){
  const common={version:build.version,platform:'win32',issues:[],actions:91,manualBeat:'hush',ending:build.ending};
  const first={...common,resume:false,stageMs:430,stagePaintMs:466,beats:build.route.length,folio:{unchanged:true,replay:true},
    keepsake:{title:build.ending,unchanged:true,concealed:true,choices:3,picture:{bytes:20000}},
    route:places.map((set,i)=>({set,inspections:[4,6,6][i],decisions:[1,1,2][i],
      beats:build.route.slice([0,14,36][i],[14,36,build.route.length][i])}))};
  const second={...common,resume:true,saveSlots:2,resumeMs:131,manualMs:555};
  const report={version:build.version,target:'win32-x64',archiveSha256:build.zip,asarSha256:build.asar,
    exeSha256:build.exe,deep:true,endurance:hour,requestedMinutes:hour?60:0,stage:'complete',success:true,
    timedOut:false,elapsedMs:hour?3780000:53000,first,second};
  if(!hour)return report;
  const halves=[{luma95:170,luma05:20},{luma95:155,luma05:5}];
  const comparisons=Array.from({length:12},(_,i)=>({view:'test/'+i,frame:{halves}}));
  const album=Array.from({length:9},(_,i)=>({key:'test-view-'+i,pan:i}));
  const timing={source:'webgl-active-raf',frames:720,drawCalls:4600,p50Ms:16,p95Ms:18,p99Ms:30,maxMs:80,
    elapsedMs:12000,over33Ms:3,over50Ms:1,over100Ms:0};
  const cycles=Array.from({length:80},(_,i)=>({endMs:45000*(i+1),
    views:places.map((_,j)=>({view:comparisons[j*4+i%4].view,halves})),
    tours:places.map(set=>({set,readyMs:300,timing:{...timing}}))}));
  Object.assign(first,{contextLosses:0,comparisons,album,
    garden:Array.from({length:10},(_,i)=>({set:places[i%3],view:album[i]})),
    stress:{minutes:60,elapsedMs:3600000,cycles}});
  Object.assign(second,{contextLosses:0,album:structuredClone(album),
    garden:places.map((set,i)=>({set,recalled:album.filter((_,j)=>j%3===i)}))});
  return report;
}

describe('standalone Windows result viewer',()=>{
  it('binds the viewer to the actual story and three digests without any network resources',()=>{
    expect(build.route).toHaveLength(64);
    expect(build.inspections).toBe(16);
    const html=windowsReportPage(manifest,content);
    for(const hash of [build.asar,build.zip,build.exe])expect(html).toContain(hash);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/\* BUILD|\* VERIFY|https?:|\.innerHTML|XMLHttpRequest|fetch\(|localStorage|sendBeacon|eval\(/);
    expect(()=>windowsReportPage({...manifest,fixture:true},content)).toThrow();
    expect(()=>windowsReportPage(manifest,Buffer.from('{}'))).toThrow();
    const changed=structuredClone(manifest);
    changed.archive.sha256='</script>';
    expect(()=>windowsReportPage(changed,content)).toThrow();
  });
  it('separates quick checks from a full hour',()=>{
    expect(readWindowsTest(sample(),build)).toMatchObject({mode:'quick',beats:64,first:466,inspections:16});
    const report=sample(true);
    report.first.stress.cycles[0].tours[1].os={workingSetKiB:{renderer:2048}};
    report.first.stress.cycles[31].tours[1].timing.p95Ms=23;
    const result=readWindowsTest(report,build);
    expect(result).toMatchObject({mode:'hour',minutes:60,cycles:80});
    expect(result.areas[0]).toMatchObject({frames:57600,slow:240,memory:null});
    expect(result.areas[1]).toMatchObject({p95:23,max:80,memory:2});
  });
  it('keeps failure details and private paths out of the displayed message',()=>{
    const report={...sample(),success:false,stage:'extract',error:'<img src=x>'};
    const result=readWindowsTest(report,build);
    expect(result.mode).toBe('incomplete');
    expect(result.message).toContain('解压');
    expect(result.message).not.toContain('<img');
    expect(readWindowsTest({...report,stage:'__proto__',timedOut:true},build).message).toContain('超时');
    expect(readWindowsTest({...report,exeSha256:'bad'},build).mode).toBe('different');
    expect(readWindowsTest({...report,target:'darwin-arm64'},build).mode).toBe('invalid');
  });
  it.each([
    ['missing route',r=>r.first.route.pop()],
    ['different story beat',r=>r.first.route[0].beats[0]='bad'],
    ['missing manual save',r=>r.second.manualBeat=null],
    ['read mismatch',r=>r.first.folio.unchanged=false],
    ['wrong title',r=>r.first.ending=r.second.ending=r.first.keepsake.title='fake'],
    ['no screenshot',r=>r.first.keepsake.picture=undefined],
    ['context lost',r=>r.second.contextLosses=1],
    ['missing bookmark',r=>r.second.album.pop()],
    ['missing section',r=>r.first.stress.cycles[3].tours.pop()],
    ['invalid timing',r=>r.first.stress.cycles[0].tours[1].timing.over100Ms=2],
    ['wrong comparison',r=>r.first.stress.cycles[7].views.reverse()],
    ['short session',r=>r.first.stress.elapsedMs=3000000],
    ['truncated report',r=>r.first.stress.cycles.pop()],
  ])('does not certify the success flag alone (%s)',(_,change)=>{
    const report=sample(true);
    change(report);
    expect(readWindowsTest(report,build).mode).toBe('invalid');
  });
});
