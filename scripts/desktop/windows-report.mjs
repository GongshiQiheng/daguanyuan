import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {digest,product,root} from './paths.mjs';

// This function also runs in the kit's standalone HTML, with no module imports.
// Treat the JSON as an untrusted local file. Never interpret or print its strings.
export function readWindowsTest(report,build) {
  const problem=(message,mode='invalid')=>({mode,message});
  const num=n=>Number.isFinite(n)&&n>=0;
  const count=n=>Number.isSafeInteger(n)&&n>0;
  const list=(v,len)=>Array.isArray(v)&&v.length===len;
  const stages=new Map([
    ['zip','找不到本版 ZIP 或校验值不同。请核对文件名、位置与下载是否完整。'],
    ['extract','解压没有完成。检查临时磁盘空间、路径和写入权限。'],
    ['files','解压出的程序或资源与交付包不符。请重新取得完整包。'],
    ['first','首次启动或首轮演出没有结束。检查系统提示和图形兼容性。'],
    ['second','重启或读回进度没有结束。请保留原报告和当时的系统提示。'],
    ['resume','请复查原著对读、结章留笺和重启后的存读。'],
    ['comparison','双视角或绘制过程出现异常。'],
    ['album','九个收藏机位在存入、换景或读回时出现差异。'],
    ['stress','持续复游中断，或采样记录不完整。'],
  ]);
  if(!report||report.target!=='win32-x64'||report.deep!==true)
    return problem('请选择随包 Windows 工具导出的 JSON。玩家存档和其他平台的报告无法在这里查看。');
  if(report.version!==build.version||report.archiveSha256!==build.zip||
     report.asarSha256!==build.asar||report.exeSha256!==build.exe)
    return problem('报告和当前游戏包不匹配。请用当次交付的查看器，或用本版工具重新自检。','different');
  const {first:f,second:s,endurance:long}=report;
  if(typeof long!=='boolean'||report.requestedMinutes!==(long?60:0))return problem('测试类型和申请时长不一致。');
  if(report.success!==true||report.stage!=='complete'||report.timedOut!==false){
    const tip=stages.get(report.stage)||'缺少完整结束标记。请保留原始报告并复查。';
    return problem((report.timedOut===true?'自检超时。':'自检未完成。')+tip,'incomplete');
  }
  const broken=()=>problem('记录的阶段、操作或计时与结束标记不符。请保留报告，核对工具后重试。');
  if(![f,s].every(p=>p&&p.platform==='win32'&&p.version===build.version&&list(p.issues,0))||
     f.resume!==false||s.resume!==true||!count(s.saveSlots)||!num(report.elapsedMs)||
     ![f.stageMs,f.stagePaintMs,s.resumeMs,s.manualMs].every(num)||f.stagePaintMs<f.stageMs||
     !count(f.beats)||f.beats!==build.route.length||!count(f.actions)||f.actions<f.beats||
     !f.ending||!f.manualBeat||f.actions!==s.actions||f.ending!==s.ending||f.manualBeat!==s.manualBeat||
     f.folio?.unchanged!==true||f.folio.replay!==true||f.keepsake?.title!==f.ending||
     f.keepsake?.unchanged!==true||f.keepsake.concealed!==true||f.keepsake.choices!==3||
     !num(f.keepsake.picture?.bytes)||f.keepsake.picture.bytes<16384)return broken();
  const places=['gate','pavilion','peach'];
  const at=(v,i)=>v?.set===places[i%3];
  if(!list(f.route,3)||!f.route.every(at)||!f.route.every(v=>Array.isArray(v.beats)&&num(v.inspections)&&num(v.decisions))||
     f.route.reduce((n,v)=>n+v.beats.length,0)!==f.beats||
     f.route.flatMap(v=>v.beats).some((id,i)=>id!==build.route[i])||
     f.route.reduce((n,v)=>n+v.inspections,0)!==build.inspections||
     f.ending!==build.ending||f.manualBeat!==build.route[1]||
     f.route.reduce((n,v)=>n+v.decisions,0)!==4)return broken();
  const result={mode:long?'hour':'quick',elapsed:report.elapsedMs,first:f.stagePaintMs,beats:f.beats,
    resume:s.resumeMs,manual:s.manualMs,inspections:f.route.reduce((n,v)=>n+v.inspections,0)};
  if(!long)return result;
  const pair=v=>list(v,2)&&v.every(t=>num(t?.luma95)&&num(t.luma05)&&t.luma95-t.luma05>=9);
  if(f.contextLosses!==0||s.contextLosses!==0||
     !list(f.comparisons,12)||!f.comparisons.every(v=>v?.view&&pair(v.frame?.halves))||
     new Set(f.comparisons.map(v=>v.view)).size!==12||!list(f.album,9)||!list(s.album,9)||
     !list(f.garden,10)||!f.garden.every(at)||!list(s.garden,3)||!s.garden.every(at)||
     !s.garden.every(t=>list(t.recalled,3)))return broken();
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(new Set(f.album.map(v=>v?.key)).size!==9||
     !f.album.every((v,i)=>typeof v?.key==='string'&&v.key&&same(v,s.album[i])&&same(v,f.garden[i].view)&&
       s.garden[i%3].recalled[Math.floor(i/3)]?.key===v.key))return broken();
  const q=f.stress;
  if(q?.minutes!==60||!num(q.elapsedMs)||q.elapsedMs<3600000||q.elapsedMs>report.elapsedMs+1000||
     !Array.isArray(q.cycles)||!q.cycles.length||q.elapsedMs!==q.cycles.at(-1)?.endMs)return broken();
  const areas=places.map(()=>({frames:0,active:0,p95:0,max:0,slow:0,over100:0,ready:0,memory:null}));
  let end=0;
  for(const [index,c] of q.cycles.entries()){
    if(!num(c?.endMs)||c.endMs<=end||!list(c.tours,3)||!c.tours.every(at)||!list(c.views,3))return broken();
    end=c.endMs;
    for(const [i,tour] of c.tours.entries()){
      const t=tour.timing,view=c.views[i],area=areas[i];
      if(view?.view!==f.comparisons[4*i+index%4].view||!pair(view.halves)||
         t?.source!=='webgl-active-raf'||t.frames!==720||!count(t.drawCalls)||t.drawCalls<=t.frames||
         !num(tour.readyMs)||![t.p50Ms,t.p95Ms,t.p99Ms,t.maxMs,t.elapsedMs].every(num)||
         t.p50Ms>t.p95Ms||t.p95Ms>t.p99Ms||t.p99Ms>t.maxMs||!t.elapsedMs||
         ![t.over33Ms,t.over50Ms,t.over100Ms].every(n=>num(n)&&Number.isSafeInteger(n))||
         t.over33Ms>t.frames||t.over50Ms>t.over33Ms||t.over100Ms>t.over50Ms)return broken();
      area.frames+=t.frames;area.active+=t.elapsedMs;
      area.slow+=t.over33Ms;area.over100+=t.over100Ms;
      area.ready=Math.max(area.ready,tour.readyMs);
      area.max=Math.max(area.max,t.maxMs);area.p95=Math.max(area.p95,t.p95Ms);
      const memory=tour.os?.workingSetKiB?.renderer;
      if(num(memory)&&memory>0)area.memory=Math.max(area.memory||0,Math.round(memory/1024));
    }
  }
  if(areas.reduce((n,a)=>n+a.active,0)>end+1000)return broken();
  return {...result,minutes:q.elapsedMs/60000,cycles:q.cycles.length,areas};
}

export function windowsReportIdentity(manifest,content){
  assert.deepEqual(manifest.product,product);
  assert.equal(manifest.target,'win32-x64');
  assert.equal(manifest.fixture,false);
  const version=product.version;
  assert.match(version,/^\d+\.\d+\.\d+$/);
  const zip=manifest.archive.sha256;
  const hash=name=>manifest.files.find(f=>f.path===name)?.sha256;
  const asar=hash('resources/app.asar'),exe=hash('DaguanyuanDemo.exe');
  for(const code of [zip,asar,exe])assert.match(code,/^[a-f0-9]{64}$/);
  const raw=readFileSync(join(root,'data/canon/demo-journey.json'));
  assert.equal(digest(content),hash('content.json'),'Windows 内容清单已改变');
  assert.equal(digest(raw),JSON.parse(content).script.sha256,'Windows 包不是当前剧本');
  const {beats,endings}=JSON.parse(raw);
  const choices=Object.fromEntries(beats.filter(v=>v.choice).map(v=>[v.id,v.choice.find(c=>c.canon).key]));
  const path=beats.filter(v=>Object.entries(v.when??{}).every(([key,values])=>values.includes(choices[key])));
  const ending=endings.titles[choices.answer][choices.hillside];
  const route=path.map(v=>v.id);
  const inspections=path.reduce((sum,v)=>sum+(v.inspect?.length??0),0);
  return {version,zip,asar,exe,ending,route,inspections};
}

export function windowsReportPage(manifest,content){
  const identity=windowsReportIdentity(manifest,content);
  const json=JSON.stringify(identity).replaceAll('<','\\u003c');
  return readFileSync(new URL('windows-report.html',import.meta.url),'utf8')
    .replace('/* VERIFY */',()=>readWindowsTest.toString())
    .replace('/* BUILD */ null',()=>json);
}
