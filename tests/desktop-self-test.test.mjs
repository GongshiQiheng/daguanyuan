import {afterEach,beforeEach,describe,expect,test,vi} from 'vitest';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import inspect from '../desktop/self-test.cjs';
import {windowsCheck} from '../scripts/desktop/windows-check.mjs';
import {product} from '../scripts/desktop/paths.mjs';
import {first,move,story} from '../src/demo/journey';
import {persist,readProfile,remember,resume,snapshot} from '../src/demo/profile';
import {bare,places,rememberView,zoom} from '../src/demo/walk/album';

// A small in-memory contract test for the self-test runner. Use the game's real
// state transitions and save reader. This exercises no Electron, OS or GPU.
function harness(options={}) {
  const profile=mkdtempSync(join(tmpdir(),'daguan-测试 '));
  const disk=new Map();
  const storage={getItem:key=>disk.get(key)??null,setItem:(key,value)=>disk.set(key,value)};
  const reads={files:new Set(),requests:0,bytes:0};
  const draw=()=>{};
  const gl={drawElements:draw,isContextLost:()=>!!options.interruptRender};
  const canvas={width:1280,height:720,isConnected:true,getContext:()=>gl};
  async function run(reopen=false,blank=false) {
    let current=null,data=readProfile(storage).profile,focus=false,menu='',close,muted=false,ms=0;
    let garden='',pose=bare(),frame=0,onLoss,tours=0,lastDraw=draw;
    const session=new Map();
    function visit(place) {
      pose=bare();
      garden=place;
      if(options.lostInGarden===place)onLoss({target:canvas});
    }
    function start(game) {
      current=game;
      menu='';
      if(!game)return;
      const active=snapshot(game);
      data=persist(storage,{...(game.current?data:remember(data,active)),active,completed:data.completed||!game.current});
    }
    function button(textContent,onClick,em) {
      return {textContent,isConnected:true,click(){this.isConnected=false;onClick();},
        querySelector:tag=>tag==='em'&&em?{textContent:em}:null};
    }
    let page='26-21',replay=false;
    let comparison,concealed=false,printed=false,night=false;
    function nodes(selector) {
      const n=current?.current;
      const scene=['gate','shadow'].includes(n?.section)?'gate':['pool','path'].includes(n?.section)?'pavilion':'peach';
      const ready={'[data-beat]':{dataset:{beat:n?.id}},'[data-demo-stage="ready"]':{dataset:{scene}},
        '[data-demo-screen="story"]':{},'.scene-meta h2':{textContent:story.sections[n?.section]?.name},
        '.stage canvas':canvas,canvas:{}};
      if (garden) {
        const targets=story.rambles[garden].targets;
        const saved=key=>data.album?.find(view=>view.key===key);
        const selected=targets.find(([, ,u])=>u===pose.u);
        if(selector==='.stage canvas')return [canvas];
        if(selector==='[data-walk="ready"]')return [{dataset:{garden}}];
        if(selector==='.walk-head button[aria-pressed]')return places.map(place=>button(place,()=>visit(place)));
        if(selector==='.walk-head button:last-child'||selector==='.walk-head button[aria-label="退出漫游"]')return [button('离开',()=>garden='')];
        if(selector==='.route-panel button')return [button('漫步',()=>{
          pose.u=1;
          if(++tours===options.interruptTour)onLoss({target:canvas});
        })];
        if(selector==='.route-panel > div small')return [{textContent:pose.fov+'°'}];
        if(selector==='.walk-progress input')return [{value:String(Math.round(pose.u*1000))}];
        if(selector==='.walk-progress i')return targets.map(([key,,u])=>({
          style:{left:(u*100)+'%'},classList:{contains:kind=>kind==='found'&&!!saved(key)},
        }));
        if(selector==='.walk-notes nav button')return targets.map(([key,name,u])=>({
          ...button(name,()=>pose={...bare(),u,...(options.ignoreCamera?{}:saved(key))}),
          classList:{contains:kind=>kind==='here'&&selected?.[0]===key},
        }));
        if(selector==='.add-photo')return [{
          ...button('留景',()=>{
            const album=rememberView(data.album??[],{...pose,key:selected[0]});
            data=persist(storage,{...data,album});
          }),disabled:!selected,
        }];
        return [];
      }
      if(menu==='card'){
        if(selector==='[data-keepsake="route"]'&&!concealed)return [{}];
        if(selector==='.inscribed span')return concealed?[]:[{},{},{}];
        if(selector==='.keepsake strong')return [{textContent:concealed&&!options.spoil?'门里没听清':'合卷'}];
        if(selector==='.keepsake-actions .print')return [button('保存为图片',()=>printed=true)];
        if(selector==='.flash'&&printed)return [{textContent:'画面已保存'}];
        if(selector==='.keepsake-actions button')return [button('隐去结局',()=>concealed=true),
          button('换题画',()=>night=true),button('返回',()=>menu='')];
        if(selector==='.keepsake.night .poem'&&night&&concealed)return [{}];
      }
      if (menu==='save') {
        if(selector==='.slot')return [{}];
        if(selector==='.slot button')return [button('保存',()=>{
          data=persist(storage,{...data,bookmarks:[snapshot(current),null,null]});
        }),button('读档',()=>start(resume(data.bookmarks[0])))];
        if(selector==='.dialog button.back')return [button('返回',()=>menu='pause')];
      }
      if(n&&selector==='button[title="原文 R"]')return [button('原文',()=>menu='folio')];
      if(menu==='folio'){
        if(selector==='.reading-page')return [{dataset:{leaf:page}}];
        if(selector==='.reading-page mark')return page==='26-21'?[{textContent:'晴雯和碧痕'}]:[];
        if(selector==='.page-actions button')return [button('下一段',()=>page='26-22')];
        if(selector==='.source-leaf nav button')return [button('第28回',()=>page='28-1')];
        if(selector==='.to-source')return [button('本镜出处',()=>page='26-21')];
        if(selector==='.review-shot button')return [button(replay?'暂停':'回看此镜',()=>replay=!replay)];
        if(selector==='.review-shot input')return [{value:replay?12:9}];
        if(selector==='.close-volume')return [button('返回',()=>{menu='';if(options.rewrite)start(current);})];
      }
      if(menu==='pause'&&selector==='.dialog button')return [
        button('存档与读档',()=>menu='save'),button('继续游玩',()=>menu='')];
      if(menu&&selector==='.dialog')return [{}];
      if(!current) {
        if(selector==='[data-demo-screen="title"]')return [{}];
        if(selector==='[data-demo-action="begin"]')return [button('开始入梦',()=>start(first()))];
        if(selector==='.front nav button.start'&&data.active)return [button('续上前梦',()=>start(resume(data.active)))];
        if(selector==='.front nav button')return [button('翻阅存档',()=>menu='save')];
      }else if(!n) {
        if(selector==='[data-demo-screen="end"] .ending h1')return [{textContent:'合卷'}];
        if(selector==='.ending button')return [button('返回题页',()=>start(null))];
        if(selector==='[data-demo-action="keepsake"]')return [button('留笺',()=>menu='card')];
        if(selector==='[data-demo-action="compare"]')return [button('推演',()=>comparison='voice/a/b/0')];
        if(comparison){
          if(selector.startsWith('[data-rehearsal]'))return [{dataset:{rehearsal:comparison}}];
          if(selector==='[data-demo-view="leave"]')return [button('返回',()=>comparison=null)];
          if(selector==='[data-demo-view="tomorrow"]')return [button('次日',()=>comparison=comparison.slice(0,-1)+'1')];
          if(selector==='[data-demo-view="other"]')return [button('换一种',()=>comparison=comparison.replace('/b/','/c/'))];
          if(selector==='[data-demo-view="now"]')return [button('当时',()=>comparison=comparison.slice(0,-1)+'0')];
          const place=selector.match(/data-demo-place="(\w+)"/)?.[1];
          if(place)return [button(place,()=>comparison=place+'/a/b/0')];
        }
        if(selector==='[data-demo-action="walk"]')return [button('游园',()=>visit(places[0]))];
      }else{
        if(ready[selector])return [ready[selector]];
        if(selector==='.tools button[aria-label="暂停"]')return [button('暂停',()=>menu='pause')];
        if(selector==='[data-demo-action="gesture"]'&&n.act&&!disk.has('gesture-'+n.id)){
          return [button('演示',()=>disk.set('gesture-'+n.id,true))];
        }
        if(n.inspect&&!focus){
          if(selector==='.point')return [{}];
          if(selector==='.point.visited'&&current.opened.length)return [{}];
          const next=n.inspect[current.opened.length];
          if(selector==='.point:not(.visited):not(:disabled)'&&next)return [
            button(next.name,()=>{focus=true; start(move(current,next.key));})];
        }
        const options=n.choice??n.deduce;
        if(selector==='.decision button'&&options&&!n.deduce?.some(x=>x.key===current.reply&&x.right)){
          return options.map(option=>({
            ...button(option.name,()=>start(move(current,option.key)),n.choice?(option.canon?'随书':'另拟'):null),
            disabled:current.log.some(([id,key])=>n.id===id&&key===option.key),
          }));
        }
        if(selector==='[data-demo-action="continue"]')return [
          button('继续',()=>{if(focus)focus=false;else start(move(current,'next'));})];
      }
      return [];
    }
    const context=createContext({
      localStorage:storage,sessionStorage:{getItem:key=>session.get(key)??null,setItem:(key,v)=>session.set(key,v)},
      performance:{timeOrigin:1088,now:()=>ms,memory:{usedJSHeapSize:2048}},
      KeyboardEvent:class {constructor(_,init){this.key=init.key;}},
      setTimeout: (done,dt)=>{ms+=dt;done();},requestAnimationFrame:done=>{
        // Start the synthetic stall schedule when each GL sampler is
        // installed. UI-only ticks before it must not shift the pattern.
        if(lastDraw!==gl.drawElements){lastDraw=gl.drawElements;frame=0;}
        frame++;
        if(!options.noDraws && frame%97!==0){gl.drawElements();gl.drawElements();}
        done(ms+=options.stalls && frame%80===0?110:1000/60);
      },
      document:{querySelector:selector=>nodes(selector)[0],querySelectorAll:nodes,documentElement:{lang:'zh-Hans'},
        addEventListener:(name,fn)=>{if(name==='webglcontextlost')onLoss=fn;}},
      window:{isSecureContext:true,addEventListener:(_,fn)=>close=fn,
        dispatchEvent:event=>{if(event.key==='-')zoom(pose,3);},
        gardenDesktop:Object.freeze({version:product.version,platform:'win32',isFullscreen:()=>false,
          setFullscreen:()=>false,toggleMute:()=>muted=!muted,quit:()=>close?.()})},
    });
    const png=Buffer.alloc(24);png.writeUInt32BE(256,16);png.writeUInt32BE(144,20);
    const bytes=Buffer.alloc(256*144*4);
    if(!blank)bytes.fill(255,Math.floor(bytes.length*.42));
    const contents={
      executeJavaScript:code=>runInContext(code,context),
      capturePage:()=>({isEmpty:()=>false,getSize:()=>({width:128,height:72}),toPNG:()=>png,toBitmap:()=>{if(!comparison||!options.halfBlack)return bytes;const empty=Buffer.from(bytes);for(let y=0;y<144;y++)empty.fill(0,y*1024+512,y*1024+1024);return empty;}}),
    };
    await inspect(contents,profile,[],reads,reopen);
    return JSON.parse(readFileSync(join(profile,'result.json'),'utf8'));
  }
  return {run, disk, restored:()=>gl.drawElements===draw,
    progress:()=>JSON.parse(readFileSync(join(profile,'progress.json'),'utf8')),
    dispose:()=>rmSync(profile,{recursive:true,force:true})};
}

beforeEach(()=>{
  vi.stubEnv('DAGUAN_ENDURANCE','0');
  vi.stubEnv('DAGUAN_SOAK_MINUTES','0');
  vi.stubEnv('DAGUAN_CHECK_INTERRUPTION','0');
});
afterEach(()=>vi.unstubAllEnvs());

describe('packaged game checks',()=>{
  test('rejects side-by-side reading when it changes the active save',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','1');
    const h=harness({rewrite:true});
    try{await expect(h.run()).rejects.toThrow('改动了进度');}finally{h.dispose();}
  });
  test('catches a printed title still visible in the spoiler-free keepsake',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','1');
    const h=harness({spoil:true});
    try{await expect(h.run()).rejects.toThrow('提前透露结局');}finally{h.dispose();}
  });
  test('reports a blank right canvas even when the left half is rendered',async()=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    const h=harness({halfBlack:true});
    try{await expect(h.run()).rejects.toThrow('右侧推演画面疑似空白');}finally{h.dispose();}
  });
  test('keeps the short launch and save check independent of the full walk',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','0');
    vi.stubEnv('DAGUAN_LAUNCH_EPOCH','1000');
    const h=harness();
    try{
      const report=await h.run();
      const {route,canvases}=report;
      expect(report.launchToTitleMs).toBe(report.titleMs+88);
      expect(report.stagePaintMs).toBeGreaterThanOrEqual(report.stageMs);
      expect(report.openingFrame.luma95).toBeGreaterThan(report.openingFrame.luma05);
      expect(report).not.toHaveProperty('navEpoch');
      expect(route).toBeUndefined();
      expect(canvases).toBe(1);
      expect((await h.run(true)).saveSlots).toBe(1);
    }finally{h.dispose();}
  });
  test('walks through UI decisions and checks the ending and bookmark across processes',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','1');
    const h=harness();
    try{
      const a=await h.run();
      const b=await h.run(true);
      expect(a.route.map(part=>part.set)).toEqual(['gate','pavilion','peach']);
      const expected=story.beats.filter(n=>!n.when||Object.entries(n.when).every(([k,v])=>
        v.includes(story.beats.find(node=>node.id===k).choice.find(answer=>answer.canon).key)));
      expect(a.route.flatMap(part=>part.beats)).toEqual(expected.map(n=>n.id));
      expect(a.route.reduce((n,p)=>n+p.gestures,0)).toBe(expected.filter(n=>n.act).length);
      expect(a.route.reduce((n,p)=>n+p.inspections,0)).toBe(expected.reduce((n,b)=>n+(b.inspect?.length??0),0));
      expect(b.manualBeat).toBe(a.manualBeat);
      expect(b.actions).toBe(a.actions);
      expect(b.ending).toBe(a.ending);
      expect(b.frame.width).toBe(256);
      expect(a.route[0].timing.fps).toBe(60);
      expect(a.route[0].timing.frames).toBe(36);
      expect(a.garden).toBeUndefined();
      expect(b.garden).toBeUndefined();
    }finally{h.dispose();}
  });
  test('never counts a normal shutdown as an interrupted recovery',async()=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    vi.stubEnv('DAGUAN_CHECK_INTERRUPTION','1');
    const h=harness();
    try{
      const a=await h.run();
      await expect(h.run(true)).rejects.toThrow('旧进程已经正常退出');
      h.disk.delete('daguan.self-test.storage');
      const b=await h.run(true);
      expect(b.interrupted).toBe(true);
      expect(b.album).toEqual(a.album);
      expect(b.ending).toBe(a.ending);
      expect(b.manualBeat).toBe(a.manualBeat);
    }finally{h.dispose();}
  });
  test('samples only drawn frames, finishes three loops and recalls nine saved views after restart',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','0');
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    const h=harness({stalls:true});
    try{
      const a=await h.run();
      const b=await h.run(true);
      expect(a.folio).toEqual({anchor:'26-21',other:'28-1',replay:true,unchanged:true});
      expect(a.keepsake).toEqual({title:'合卷',choices:3,concealed:true,unchanged:true});
      expect(a.comparisons).toHaveLength(12);
      expect(a.comparisons.every(c=>c.frame.halves.length===2)).toBe(true);
      expect(a.garden.map(v=>v.set)).toEqual([...places,...places,...places,places[0]]);
      expect(a.garden.map(v=>v.from)).toEqual(['ending',...places,...places,...places]);
      expect(a.route).toHaveLength(3);
      for(const {timing:t,os} of a.route.concat(a.garden.slice(0,9))) {
        expect(t).toMatchObject({frames:240,p50Ms:16.7,p95Ms:16.7,p99Ms:110,maxMs:110,
          over100Ms:3,drawCalls:482,jsHeapBytes:[2048,2048,2048,2048,2048]});
        expect(t.idleTicks).toBeGreaterThanOrEqual(2);
        expect(os.mainRssBytes).toBeGreaterThan(0);
        expect(os.workingSetKiB).toBeNull();
      }
      expect(a.album).toHaveLength(9);
      expect(a.garden.slice(0,9).map(v=>v.view)).toEqual(a.album);
      expect(a.album.map(v=>v.fov)).toEqual([55,55,55,58,58,58,61,61,61]);
      expect(a.contextLosses).toBe(0);
      expect(b.contextLosses).toBe(0);
      expect(b.album).toEqual(a.album);
      expect(b.garden.map(v=>v.recalled.map(view=>view.key))).toEqual(
        places.map(place=>story.rambles[place].targets.map(t=>t[0])));
      expect(b.manualBeat).toBe(a.manualBeat);
      expect(h.restored()).toBe(true);
    }finally{h.dispose();}
  });
  test('rejects a gallery that only restores the number of views and not the camera',async()=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    const h=harness({ignoreCamera:true});
    try{
      await h.run();
      await expect(h.run(true)).rejects.toThrow(/回看/);
    }finally{h.dispose();}
  });
  test.each([
    [{interruptRender:true},/WebGL 上下文丢失/,'walk 0'],
    [{noDraws:true},/绘制采样超时/,'walk 0'],
    [{lostInGarden:'pavilion'},/WebGL 上下文丢失/,'garden 1'],
  ])('preserves partial evidence and restores the GL receiver on interruption %j',async(options,error,next)=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    const h=harness(options);
    try{
      await expect(h.run()).rejects.toThrow(error);
      expect(h.restored()).toBe(true);
      expect(h.progress().next).toBe(next);
    }finally{h.dispose();}
  });
  test('does not accept blank frames or missing quit acknowledgements',async()=>{
    vi.stubEnv('DAGUAN_DEEP_TEST','1');
    const h=harness();
    try{
      await expect(h.run(false,true)).rejects.toThrow(/空白/);
      await expect(h.run(true)).rejects.toThrow(/跨进程/);
    }finally{h.dispose();}
  });
  test('exercises the hour report contract with a simulated clock, including all four comparison variants',async()=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    vi.stubEnv('DAGUAN_SOAK_MINUTES','60');
    const h=harness();
    // Only the main process uses this clock. The render stub has its own
    // frame timestamps. A successful loop advances the mocked clock by 12 min.
    let time=0;
    const clock=vi.spyOn(performance,'now').mockImplementation(()=>time+=720000);
    try {
      const first=await h.run();
      const second=await h.run(true);
      expect(first.stress.minutes).toBe(60);
      expect(first.stress.elapsedMs).toBe(3600000);
      expect(first.stress.cycles).toHaveLength(5);
      for (const [index,cycle] of first.stress.cycles.entries()) {
        expect(cycle.endMs).toBe((index+1)*720000);
        expect(cycle.views.map(v=>v.view)).toEqual(places.map((_,i)=>first.comparisons[4*i+index%4].view));
        expect(cycle.views.every(v=>v.halves.length===2)).toBe(true);
        expect(cycle.tours.map(v=>v.set)).toEqual(places);
        for (const {timing} of cycle.tours) {
          expect(timing).toMatchObject({source:'webgl-active-raf',frames:720});
          expect(timing.drawCalls).toBeGreaterThan(720);
        }
      }
      expect(first.album).toEqual(second.album);
      expect(second.stress).toBeUndefined();
      expect(second.resume).toBe(true);
      expect(second.actions).toBe(first.actions);
      expect(second.manualBeat).toBe(first.manualBeat);
      expect(h.restored()).toBe(true);
    } finally {clock.mockRestore();h.dispose();}
  });
  test('retains the last complete hour-test circuit if the next tour loses its renderer',async()=>{
    vi.stubEnv('DAGUAN_ENDURANCE','1');
    vi.stubEnv('DAGUAN_SOAK_MINUTES','60');
    const h=harness({interruptTour:4});
    let time=0;
    const clock=vi.spyOn(performance,'now').mockImplementation(()=>time+=720000);
    try {
      await expect(h.run()).rejects.toThrow(/WebGL 上下文丢失/);
      expect(h.progress().next).toBe('loop 1');
      expect(h.progress().result.stress.cycles).toHaveLength(1);
      expect(h.restored()).toBe(true);
    } finally {clock.mockRestore();h.dispose();}
  });
  test.each([false,true])('checks the exact Windows zip before extraction and keeps all results local, hour=%s',hour=>{
    const sample={product,target:'win32-x64',fixture:false,archive:{sha256:'c'.repeat(64)},
      files:['DaguanyuanDemo.exe','resources/app.asar'].map((path,i)=>({path,sha256:(i?'b':'a').repeat(64)}))};
    const script=windowsCheck(sample,hour);
    expect(script).not.toMatch(/https?:|ExecutionPolicy|Invoke-Expression|Invoke-WebRequest|EncodedCommand|Set-ItemProperty/i);
    expect(script).toContain('setlocal DisableDelayedExpansion');
    expect(script).toContain("DAGUAN_DEEP_TEST='1'");
    expect(script).toContain("DAGUAN_ENDURANCE='"+(hour?1:0)+"'");
    expect(script).toContain("DAGUAN_SOAK_MINUTES='"+(hour?60:0)+"'");
    expect(script).toContain('requestedMinutes='+(hour?60:0));
    expect(script).toContain(hour?'DaguanyuanCheckHour-':'DaguanyuanCheck-');
    expect(script).toMatch(/^@echo off\r\n/);
    expect(script).not.toMatch(/[\ufeff\ufffd]/);
    expect(script.indexOf('chcp 65001')).toBeLessThan(script.indexOf('powershell.exe'));
    expect(script).toContain('$env:DAGUAN_TEST_TOKEN=$token');
    expect(script).toContain('$env:TEMP=$work; $env:TMP=$work');
    expect(script).toContain("Remove-Item -LiteralPath $work -Recurse -Force");
    expect(script).toContain("$params=@('--daguan-self-test')");
    expect(script).toContain("$params+='--resume'");
    expect(script).toContain('$p.WaitForExit($limit)');
    expect(script).toContain('$log.first.folio.replay');
    expect(script).toContain('$k.picture.bytes -lt 16384');
    expect(script).toContain('$log.timedOut=$true; $p.Kill()');
    expect(script).toContain('$r.resume -isnot [bool]');
    expect(script).toContain("foreach ($key in @('ending','manualBeat','actions'))");
    if (hour) {
      for (const token of ['60 分钟','$limit=4320000','$limit=720000','$p.WaitForExit(60000)','$f.comparisons.Count -ne 12',
        '$f.album.Count -ne 9','$s.garden[$i].recalled[$j].key','$q.elapsedMs -lt 3600000',
        '$q.cycles.Count -lt 1','$c.endMs -le $end','$n -band 3','$v.halves.Count -ne 2',
        '$t.frames -ne 720','webgl-active-raf','$end -ne $q.elapsedMs','progress.json']) {
        expect(script).toContain(token);
      }
      expect(script.indexOf("$log.stage='stress'")).toBeLessThan(script.indexOf('$log.success=$true'));
    } else {
      expect(script.match(/\$limit=360000;/g)).toHaveLength(2);
      expect(script).not.toMatch(/progress\.json|\.stress|60 分钟|CheckHour/);
    }
    expect(script).toContain('DaguanyuanDemo-win32-x64.zip');
    expect(script).toContain('读档成功');
    for(const file of sample.files)expect(script).toContain(file.sha256);
    expect(script).toContain(sample.archive.sha256);
    expect(script.indexOf('Get-FileHash -LiteralPath $zip')).toBeLessThan(script.indexOf('Expand-Archive'));
    expect(script.indexOf('Get-FileHash -LiteralPath $asar')).toBeLessThan(script.indexOf('Start-Process'));
    expect(script.split('\r\n').every(line=>Buffer.byteLength(line)<7900)).toBe(true);
    expect(()=>windowsCheck({...sample,fixture:true},hour)).toThrow();
    expect(()=>windowsCheck({...sample,target:'darwin-arm64'},hour)).toThrow();
    expect(()=>windowsCheck({...sample,archive:{sha256:'invalid'}},hour)).toThrow();
    expect(()=>windowsCheck({...sample,files:[...sample.files,...sample.files]},hour)).toThrow();
    expect(()=>windowsCheck({...sample,files:sample.files.slice(0,1)},hour)).toThrow();
  });
});
