'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Loaded lazily by the CommonJS Electron entry. */

const {join} = require('node:path');
const {readFileSync,renameSync,writeFileSync} = require('node:fs');

// Count distinct animation ticks with WebGL draws. A scene on demand can
// otherwise report 60 fps even if React Three Fiber never renders it.
// Instrument just this canvas during sampling, never a browser prototype.
async function sampleCanvas(canvas, endurance, label, frames=240) {
  const pixels = [canvas.width, canvas.height];
  if (pixels.some(x => !Number.isFinite(x) || x < 64)) throw Error('画布尺寸异常');
  const gl = endurance && canvas.getContext('webgl2');
  if (endurance && !gl) throw Error('WebGL 2 上下文不可用 ' + label);
  const stamps = [], stalls = [];
  const heap = () => performance.memory?.usedJSHeapSize ?? null;
  const heapSamples = [];
  const undo = [];
  const deadline = performance.now() + 90000;
  let draws = 0, calls = 0, idle = 0;
  try {
    if (gl) {
      heapSamples.push(heap());
      for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
        const original = gl[key];
        if (typeof original !== 'function') continue;
        const prior = Object.getOwnPropertyDescriptor(gl,key);
        Object.defineProperty(gl,key,{configurable:true,writable:true,value:function() {
          draws++;
          return original.apply(this,arguments);
        }});
        undo.push(() => prior ? Object.defineProperty(gl,key,prior) : delete gl[key]);
      }
    }
    while (stamps.length <= (endurance ? frames : 36)) {
      const now = await new Promise(requestAnimationFrame);
      if (gl) {
        if (gl.isContextLost()) throw Error('WebGL 上下文丢失 ' + label);
        if (!canvas.isConnected) throw Error('采样画布被移除 ' + label);
        if (performance.now() > deadline) throw Error('绘制采样超时 ' + label + ' · ' + stamps.length);
        if (!draws) { idle++; continue; }
        const gap = now - stamps.at(-1);
        if (gap > 1000/30 + .1 && stalls.length < 12) stalls.push({
          frame:stamps.length, ms:Math.round(gap*10)/10, draws, jsHeap:heap(),
        });
        calls += draws;
        draws = 0;
        if (stamps.length && !(stamps.length % 60)) heapSamples.push(heap());
      }
      stamps.push(now);
    }
  } finally {
    for (const restore of undo) restore();
  }
  const gaps = stamps.slice(1).map((t,i) => t - stamps[i]).sort((a,b) => a-b);
  const elapsed = stamps.at(-1) - stamps[0];
  const percentile = p => Math.round(gaps[Math.ceil(gaps.length*p)-1]*10)/10;
  const timing = {
    pixels, frames:gaps.length, fps:Math.round(gaps.length*10000/elapsed)/10, p95Ms:percentile(.95),
  };
  if (gl) Object.assign(timing,{
    source:'webgl-active-raf', elapsedMs:Math.round(elapsed), drawCalls:calls, idleTicks:idle,
    p50Ms:percentile(.5), p99Ms:percentile(.99), maxMs:percentile(1),
    over33Ms:gaps.filter(ms => ms > 1000/30 + .1).length,
    over50Ms:gaps.filter(ms => ms > 50.1).length,
    over100Ms:gaps.filter(ms => ms > 100.1).length,
    jsHeapBytes:heapSamples, stalls,
  });
  return timing;
}

// The commands, step indices and sampling code all originate in this file.
// Use the game's controls, without injecting state, decisions or answer keys.
async function inspectGame(phase, deep, endurance, step, sample) {
  const pause = ms => new Promise(done => setTimeout(done,ms));
  const one = selector => document.querySelector(selector);
  const many = selector => Array.from(document.querySelectorAll(selector));
  const beat = () => one('[data-beat]')?.dataset.beat;
  const scene = () => one('[data-demo-stage="ready"]')?.dataset.scene;
  const end = () => one('[data-demo-screen="end"] .ending h1');
  const lossKey = 'daguan.self-test.webgl';
  if (endurance && ['start','resume','recovery'].includes(phase)) {
    document.addEventListener('webglcontextlost',event => {
      // WebGL teardown on a detached canvas is intentional.
      if (event.target.isConnected) sessionStorage.setItem(lossKey, String(Number(sessionStorage.getItem(lossKey))+1));
    },true);
  }
  const healthy = () => {
    const lost = endurance && Number(sessionStorage.getItem(lossKey));
    if (lost || one('.lost-stage') || one('[data-walk="lost"]')) {
      throw Error('WebGL 上下文丢失或舞台中断 ' + (beat() || phase + ' ' + step) + ' · ' + (lost || 1));
    }
  };
  const wait = async (read, label) => {
    const until = performance.now() + 45000;
    while (performance.now() < until) {
      healthy();
      const target = read();
      if (target) return target;
      await pause(24);
    }
    throw Error('等待超时 ' + label + ' · ' + (beat() || phase));
  };
  const find = selector => wait(() => one(selector), selector);
  const click = async (selector, prefix = '') => {
    const button = await wait(() => many(selector).find(el =>
      !el.disabled && el.textContent.trim().startsWith(prefix)), prefix || selector);
    button.click();
    return button;
  };
  const saves = () => ['garden.demo.1.a','garden.demo.1.b']
    .map(key => localStorage.getItem(key)).filter(Boolean).map(json => JSON.parse(json))
    .sort((a,b) => b.sequence - a.sequence);
  const same = (a,b) => Array.isArray(a) && a.length && JSON.stringify(a) === JSON.stringify(b);
  const bridge = window.gardenDesktop;
  if (!window.isSecureContext || typeof window.require !== 'undefined' ||
      typeof window.process !== 'undefined' || !bridge || !Object.isFrozen(bridge)) {
    throw Error('请检查原生接口与渲染隔离');
  }
  const marker = 'daguan.self-test.storage';
  const manual = 'daguan.self-test.manual';
  const unpaused = () => !one('.dialog') && !one('.busy');
  const painted = async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  };
  if (phase === 'status') {
    healthy();
    return {contextLosses:Number(sessionStorage.getItem(lossKey))};
  }
  if (phase==='folio') {
    const before=saves()[0].sequence;
    const current=beat(),canvas=one('.stage canvas');
    const width=canvas.width,height=canvas.height;
    await click('button[title="原文 R"]');
    const leaf=()=>one('.reading-page')?.dataset.leaf;
    const mark=()=>one('.reading-page mark')?.textContent;
    await wait(()=>leaf()==='26-21'&&mark()?.includes('晴雯'),'原著定位');
    const quote=mark();
    await click('.page-actions button','下一段');
    await wait(()=>leaf()==='26-22'&&!mark(),'下一段原文');
    await click('.source-leaf nav button','第28回');
    await wait(()=>leaf()==='28-1'&&!mark(),'跨回对读');
    await click('.to-source');
    await wait(()=>leaf()==='26-21'&&mark()===quote,'回到本镜出处');
    const at=()=>Number(one('.review-shot input')?.value);
    const initial=at();
    await click('.review-shot button','回看');
    await wait(()=>at()!==initial,'对读回放');
    if(one('.review-shot button')?.textContent.includes('暂停'))await click('.review-shot button','暂停');
    await painted();
    await click('.close-volume');
    await wait(()=>unpaused()&&scene()&&beat()===current,'离开原著');
    await painted();
    await wait(()=>canvas.width===width&&canvas.height===height,'恢复实景分辨率');
    if(canvas!==one('.stage canvas')||saves()[0].sequence!==before)throw Error('对读替换了舞台或改动了进度');
    return {anchor:'26-21',other:'28-1',replay:true,unchanged:true};
  }
  if (phase==='keepsake') {
    const before=saves()[0].sequence;
    const title=end().textContent;
    await click('[data-demo-action="keepsake"]');
    await find('[data-keepsake="route"]');
    await document.fonts?.ready;
    await painted();
    const choices=many('.inscribed span').length;
    if (choices!==3||one('.keepsake strong')?.textContent!==title)throw Error('结章留笺题名或选择不符');
    await click('.keepsake-actions .print');
    await wait(()=>one('.flash')?.textContent==='画面已保存','留笺存图');
    await click('.keepsake-actions button','隐去结局');
    await click('.keepsake-actions button','换题画');
    await find('.keepsake.night .poem');
    if (one('.inscribed')||one('.keepsake strong')?.textContent===title)throw Error('诗句模式提前透露结局');
    await click('.keepsake-actions button','返回');
    await wait(()=>unpaused()&&end()?.textContent===title,'离开留笺');
    if(saves()[0].sequence!==before)throw Error('留笺改动了存档');
    return {title,choices,concealed:true,unchanged:true};
  }
  if(phase==='rehearsal'){
    const section=['voice','silk','hill'][Math.floor(step/4)];
    const before=saves()[0].sequence;
    const old=one('[data-rehearsal]')?.dataset.rehearsal;
    if(step===12){
      await click('[data-demo-view="leave"]');
      await wait(()=>end()&&!one('[data-rehearsal]'),'退出推演');
      return {unchanged:before===saves()[0].sequence};
    }
    const selector=!step?'[data-demo-action="compare"]':step%4===0?'[data-demo-place="'+section+'"]':
      '[data-demo-view="'+['','tomorrow','other','now'][step%4]+'"]';
    await click(selector);
    const view=await wait(()=>{
      const next=one('[data-rehearsal][data-ready="true"]')?.dataset.rehearsal;
      return next&&next!==old&&next.startsWith(section+'/')?next:null;
    },'读取推演 '+step);
    await painted();
    if(before!==saves()[0].sequence)throw Error('只读推演改写了存档');
    return {view};
  }
  const places = ['gate','pavilion','peach'];
  const enterGarden = async index => {
    const from = one('[data-walk="ready"]')?.dataset.garden || 'ending';
    const set = places[index % places.length];
    const travel = from === 'ending' ? await find('[data-demo-action="walk"]')
      : many('.walk-head button[aria-pressed]')[index % places.length];
    if (!travel || travel.disabled) throw Error('无法进入园景 ' + set);
    const started = performance.now();
    travel.click();
    await wait(() => unpaused() && one('[data-walk="ready"]')?.dataset.garden === set, '进入 ' + set);
    await painted();
    healthy();
    return {from, set, readyMs:Math.round(performance.now() - started)};
  };
  const fov = () => Number(one('.route-panel > div small')?.textContent.match(/\d+/)?.[0]);
  const markers = () => many('.walk-progress i');
  const targets = () => many('.walk-notes nav button');
  const at = (index,u) => targets()[index]?.classList.contains('here') &&
    Math.abs(Number(one('.walk-progress input')?.value) - Math.round(u*1000)) <= 1 &&
    one('.add-photo')?.disabled === false;
  if (phase === 'tour'){
    const visit=await enterGarden(step);
    const saved=saves()[0];
    await click('.route-panel button','漫步');
    const canvas=await find('.stage canvas');
    const timing=await sample(canvas,true,'游线 '+visit.set,720);
    await wait(()=>Number(one('.walk-progress input')?.value)>=995,'走完 '+visit.set);
    healthy();
    const current=saves()[0];
    if(current.sequence!==saved.sequence||!same(current.album,saved.album)||!same(current.active.log,saved.active.log))throw Error('复游改写了画册或剧情');
    return {...visit,timing};
  }
  if(phase==='exit-tour'){
    await click('.walk-head button[aria-label="退出漫游"]');
    await wait(()=>end()&&!one('[data-walk]'),'游毕回到章末');
    await painted();
    return {sequence:saves()[0].sequence};
  }
  if (phase === 'garden') {
    const visit = await enterGarden(step);
    const before = saves()[0];
    if (!before.completed || (before.album?.length ?? 0) !== step) throw Error('画册进度不符 ' + step);
    // The tenth entry closes the third loop by returning to the first set.
    if (step === 9) return {...visit,album:before.album};
    const index = Math.floor(step / places.length);
    const u = parseFloat(markers()[index].style.left)/100;
    const started = performance.now();
    targets()[index].click();
    const label = visit.set + ' · ' + (index+1);
    // The walk and the sustained frame sample run concurrently. A quick
    // arrival lets us sample a stationary view for the remaining ticks.
    const [timing,arrivalMs] = await Promise.all([
      sample(await find('.stage canvas'),true,label),
      wait(() => at(index,u), '寻景 ' + label).then(() => Math.round(performance.now()-started)),
    ]);
    // Give each view a distinct, non-default zoom. Simply finding the spot
    // again without restoring the saved camera should fail on restart.
    const originalFov = fov();
    for (let i = 0; i <= index; i++) {
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'-',cancelable:true}));
    }
    await wait(() => fov() > originalFov && at(index,u), '取景 ' + label);
    await click('.add-photo');
    await wait(() => markers()[index].classList.contains('found'), '留景 ' + label);
    const after = saves()[0];
    const view = after.album?.[step];
    if (!same(before.active.log,after.active.log) || !view || view.fov !== fov() ||
        Math.abs(view.u-u) > .001 || after.album.length !== step+1) {
      throw Error('画册写入不符 ' + label);
    }
    return {...visit, round:index+1, timing, arrivalMs, view};
  }
  if (phase === 'resume' || phase === 'recovery') {
    const interrupted=phase==='recovery';
    if (interrupted && localStorage.getItem(marker)!==null) throw Error('旧进程已经正常退出，本次无法验证中断恢复');
    if (!interrupted && localStorage.getItem(marker)!=='closed') throw Error('跨进程写档未通过');
    const copies = saves();
    const saved = copies[0];
    if (!Array.isArray(saved?.active?.log)) throw Error('未找到游戏自动存档');
    const report = {resume:true, version:bridge.version, platform:bridge.platform, saveSlots:copies.length};
    if (interrupted) report.interrupted=true;
    if (!deep) return report;
    if (!await bridge.toggleMute()) throw Error('未能静音自检窗口');
    const started = performance.now();
    await click('.front nav button.start','续上前梦');
    const title = await wait(end, '读回章末');
    if (!same(saved.active.log, saves()[0].active.log)) throw Error('合卷存档未完整恢复');
    report.ending = title.textContent;
    report.actions = saved.active.log.length;
    report.resumeMs = Math.round(performance.now()-started);
    if (endurance) {
      if (!saved.completed || saved.album?.length !== 9) throw Error('重启后画册或通关进度缺失');
      report.album = saved.album;
      report.garden = [];
      for (let place = 0; place < places.length; place++) {
        const visit = await enterGarden(place);
        visit.recalled = [];
        for (let index = 0; index < 3; index++) {
          const view = saved.album[index*3+place];
          if (!markers()[index].classList.contains('found')) throw Error('未恢复景名 ' + view.key);
          const started = performance.now();
          targets()[index].click();
          await wait(() => at(index,view.u) && fov() === view.fov, '回看 ' + view.key);
          await painted();
          visit.recalled.push({key:view.key,ms:Math.round(performance.now()-started)});
        }
        report.garden.push(visit);
      }
      await click('.walk-head button:last-child');
      await wait(end, '结束回看');
      if (!same(saved.album,saves()[0].album)) throw Error('回看改变了画册内容');
    }
    await click('.ending button','返回题页');
    await click('.front nav button','翻阅存档');
    const readTime = performance.now();
    await click('.slot button','读档');
    await wait(() => unpaused() && scene() && beat(), '读回手动存档');
    if (beat() !== localStorage.getItem(manual) || !same(saved.bookmarks[0]?.log, saves()[0].active.log)) {
      throw Error('手动存档复原位置不符');
    }
    report.manualBeat = beat();
    report.manualMs = Math.round(performance.now()-readTime);
    await painted();
    if (endurance) {
      healthy();
      if (!saves()[0].completed || !same(saved.album,saves()[0].album)) throw Error('手动档覆盖了画册或通关进度');
    }
    return report;
  }

  if (phase === 'walk') {
    // Yield at set boundaries so the main process can inspect a real frame.
    // Sample presentation cadence separately from waits for model loading.
    const set = await wait(scene, '场景');
    const canvas = await find('.stage canvas');
    const timing = await sample(canvas,endurance,set);
    const slice = {
      set, timing, beats:[], sections:[], inspections:0, gestures:0,
      decisions:0, attempts:0, clicks:0, slowestMs:0, longestInputMs:0, gestureMs:0,
    };
    const start = performance.now();
    while (!end()) {
      await wait(() => unpaused() && scene() && beat(), '实景可操作');
      if (scene() !== set) break;
      const id = beat();
      if (slice.beats.at(-1) !== id) slice.beats.push(id);
      const label = one('.scene-meta h2')?.textContent;
      if (label && slice.sections.at(-1) !== label) slice.sections.push(label);
      if (slice.clicks >= 500) throw Error('剧情未推进 ' + id);
      if (!localStorage.getItem(manual) && saves()[0]?.active?.log.length) {
        await click('.tools button[aria-label="暂停"]');
        await click('.dialog button','存档与读档');
        await click('.slot button','保存');
        await wait(() => same(saves()[0].active.log, saves()[0].bookmarks[0]?.log), '存档写入');
        localStorage.setItem(manual, id);
        await click('.dialog button.back');
        await wait(() => !one('.slot'), '退出存档页');
        if (one('.dialog')) await click('.dialog button','继续游玩');
        await wait(unpaused, '恢复剧情');
      }
      const before = performance.now();
      const gesture = one('[data-demo-action="gesture"]');
      const pin = one('.point:not(.visited):not(:disabled)');
      const options = many('.decision button');
      const go = one('[data-demo-action="continue"]');
      if (gesture) {
        gesture.click();
        await wait(() => !gesture.isConnected, '演完动作');
        slice.gestures++;
      } else if (pin) {
        pin.click();
        await wait(() => !one('.point'), '查看物件');
        await click('[data-demo-action="continue"]');
        await wait(() => one('.point.visited'), '回到全景');
        slice.inspections++;
        slice.clicks++;
      } else if (options.length) {
        const branch = options.some(button => button.querySelector('em'));
        const option = options.find(button => !button.disabled &&
          (!branch || button.querySelector('em')?.textContent === '随书'));
        if (!option) throw Error('未找到可选项 ' + id);
        option.click();
        await wait(() => option.disabled || !option.isConnected || beat() !== id, '作答');
        if (branch) slice.decisions++; else slice.attempts++;
      } else if (go && !go.disabled) {
        go.click();
        await wait(() => beat() !== id || end(), '下一幕');
      } else {
        throw Error('未出现可操作控件 ' + id);
      }
      slice.clicks++;
      await wait(() => end() || (unpaused() && scene() && beat()), '切换布景');
      const elapsed = Math.round(performance.now()-before);
      // Interactions intentionally play several seconds of action. Do not
      // count this as waiting for a key event or loading the next set.
      if (gesture) slice.gestureMs += elapsed;
      else if (scene() && scene() !== set) {
        slice.nextSet = scene();
        slice.nextSetMs = elapsed;
      } else if (elapsed > slice.longestInputMs) {
        slice.longestInputMs = elapsed;
        slice.longestInputBeat = id;
      }
      if (elapsed > slice.slowestMs) {
        slice.slowestMs = elapsed;
        slice.slowestBeat = id;
      }
    }
    slice.elapsedMs = Math.round(performance.now()-start);
    if (end()) {
      const profile = saves()[0];
      if (!profile.archive.some(slot => same(slot.log,profile.active.log))) throw Error('合卷存档缺失');
      slice.ending = end().textContent;
      slice.actions = profile.active.log.length;
      slice.manualBeat = localStorage.getItem(manual);
    } else await painted();
    return slice;
  }

  window.addEventListener('garden-before-quit', () => localStorage.setItem(marker, 'closed'));
  if (await bridge.isFullscreen() || await bridge.setFullscreen(false) ||
      !await bridge.toggleMute() || await bridge.toggleMute()) {
    throw Error('窗口状态或静音接口未通过');
  }
  if (!await bridge.toggleMute()) throw Error('未能静音自检窗口');
  await find('[data-demo-screen="title"]');
  const begin = await find('[data-demo-action="begin"]');
  await wait(() => !begin.disabled, '开始入梦');
  // Count two rendering opportunities on both sides of the click. This
  // measures a hidden window, not presentation on a physical display.
  await painted();
  const titleMs = Math.round(performance.now());
  const started = performance.now();
  begin.click();
  await find('[data-demo-screen="story"]');
  await find('[data-demo-stage="ready"]');
  const stageMs = Math.round(performance.now() - started);
  await painted();
  const stagePaintMs = Math.round(performance.now() - started);
  await pause(400);
  const picture = typeof bridge.savePicture === 'function' ? await bridge.savePicture() : undefined;
  if (picture !== undefined && picture !== 'saved') throw Error('无法保存本机画面');
  return {picture,
    resume:false, version:bridge.version, platform:bridge.platform, language:document.documentElement.lang,
    navEpoch:performance.timeOrigin, titleMs, stageMs, stagePaintMs, canvases:many('canvas').length,
  };
}

// Probe the centre of the stage, excluding the HUD and subtitle bands.
// This catches solid/blank renders. It cannot assess the artistic quality.
function inspectFrame(image, png, split=false) {
  // getSize() can describe logical points even when the native capture is
  // a 2x image. Prefer the dimensions of the exact PNG being archived.
  let width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const bytes = image.toBitmap();
  if (bytes.length !== width*height*4) ({width,height} = image.getSize());
  const luma = [];
  const halves=[[],[]];
  if (width < 64 || height < 64 || bytes.length !== width*height*4) throw Error('画面像素数据异常');
  for (let y = Math.floor(height*.25); y < height*.58; y += 6) {
    for (let x = Math.floor(width*.15); x < width*.85; x += 6) {
      const i = (y*width+x)*4;
      const value=Math.round((bytes[i] + 6*bytes[i+1] + 3*bytes[i+2])/10);
      luma.push(value);
      if(split&&Math.abs(x-width/2)>width*.07)halves[Number(x>width/2)].push(value);
    }
  }
  luma.sort((a,b) => a-b);
  const low = luma[Math.floor(luma.length*.05)], high = luma[Math.floor(luma.length*.95)];
  if (high-low<6) throw Error('场景中央疑似空白，请复核显卡和资源加载');
  const result={width,height,luma05:low,luma95:high};
  if(split)result.halves=halves.map((samples,i)=>{
    samples.sort((a,b)=>a-b);
    const luma05=samples[Math.floor(samples.length*.05)],luma95=samples[Math.floor(samples.length*.95)];
    if(!(luma95>=30&&luma95-luma05>=9))throw Error((i?'右':'左')+'侧推演画面疑似空白');
    return {luma05,luma95};
  });
  return result;
}

// Electron reports OS working sets in KiB. Keep these separate from the
// renderer V8 heap estimate and from graphics device memory.
function operatingMemory(contents) {
  const reading = {mainRssBytes:process.memoryUsage.rss(),workingSetKiB:null};
  if (!process.versions.electron) return reading;
  try {
    const renderer = contents.getOSProcessId();
    const metrics = require('electron').app.getAppMetrics();
    const size = item => item?.memory?.workingSetSize ?? null;
    reading.workingSetKiB = {
      main:size(metrics.find(m => m.pid === process.pid)),
      renderer:size(metrics.find(m => m.pid === renderer)),
      gpuProcess:size(metrics.find(m => m.type === 'GPU')),
    };
  } catch (error) {
    reading.unavailable = error.name;
  }
  return reading;
}

module.exports = async (contents, profile, issues, reads, resume) => {
  const endurance = process.env.DAGUAN_ENDURANCE === '1';
  const deep = endurance || process.env.DAGUAN_DEEP_TEST === '1';
  const run = (phase,step = 0) => contents.executeJavaScript(
    '(' + inspectGame.toString() + ')(' + JSON.stringify(phase) + ',' + deep + ',' +
      endurance + ',' + step + ',' + sampleCanvas.toString() + ')', true);
  const checkInterruption=endurance && process.env.DAGUAN_CHECK_INTERRUPTION==='1';
  const result = await run(resume ? checkInterruption ? 'recovery' : 'resume' : 'start');
  if (!resume) {
    const start = Number(process.env.DAGUAN_LAUNCH_EPOCH);
    if (Number.isFinite(start) && Number.isFinite(result.navEpoch)) {
      const delay = Math.round(result.navEpoch - start);
      if (delay < 0 || delay > 120000) throw Error('启动期间系统时钟变化，无法计时');
      result.launchToTitleMs = delay + result.titleMs;
    }
    delete result.navEpoch;
  }
  const checkpoint = next => {
    if (endurance) writeFileSync(join(profile,'progress.json'),JSON.stringify({next,result,issues}));
  };
  if (endurance) result.os = operatingMemory(contents);
  const capture = async (filename,split=false) => {
    const image = await contents.capturePage();
    if (image.isEmpty()) throw Error('无法读取试玩窗口画面');
    const png = image.toPNG();
    writeFileSync(join(profile, filename), png);
    if (deep || result.canvases > 0) return inspectFrame(image,png,split);
  };
  if (!resume) {
    let frame = await capture('story.png');
    if (frame) result.openingFrame = frame;
    if (deep) {
      checkpoint('folio');
      result.folio=await run('folio');
      const route = result.route = [];
      while (route.length < 12) {
        checkpoint('walk ' + route.length);
        // A completed walk hands back control on the next set. Attribute
        // the OS reading to the current set while it is still mounted.
        const os = endurance && operatingMemory(contents);
        const part = await run('walk');
        if (endurance) part.os = os;
        route.push({...part, frame});
        if (part.ending) break;
        frame = await capture('stage-' + route.length + '.png');
      }
      const last = route.at(-1);
      const sets = new Set(route.map(p => p.set));
      const decisions = route.reduce((n,p) => n+p.decisions,0);
      if (!last.ending || !last.manualBeat || decisions !== 4 ||
          !['gate','pavilion','peach'].every(name => sets.has(name))) {
        throw Error('随书路线未走全');
      }
      result.beats = route.reduce((n,p) => n+p.beats.length,0);
      result.ending = last.ending;
      result.actions = last.actions;
      result.manualBeat = last.manualBeat;
      checkpoint('keepsake');
      if(result.picture==='saved')renameSync(join(profile,'export.png'),join(profile,'opening.png'));
      result.keepsake=await run('keepsake');
      if(result.picture==='saved'){
        // Validate the file the game actually wrote, independent of the
        // console message. A stale opening screenshot cannot pass.
        const file=join(profile,'export.png');
        const data=readFileSync(file);
        const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
        if(data.readUInt32BE(0)!==0x89504e47||width<256||height<144||data.length<16384)throw Error('导出画面格式异常');
        result.keepsake.picture={width,height,bytes:data.length};
        renameSync(file,join(profile,'keepsake.png'));
      }
      if (endurance) {
        result.comparisons=[];
        for(let i=0;i<12;i++){
          checkpoint('rehearsal '+i);
          const response=await run('rehearsal',i);
          response.frame=await capture('compare-'+i+'.png',true);
          result.comparisons.push(response);
        }
        if(!(await run('rehearsal',12)).unchanged)throw Error('退出推演改写了存档');
        result.garden = [];
        for (let i = 0; i <= 9; i++) {
          checkpoint('garden ' + i);
          const {album,...visit} = await run('garden',i);
          visit.os = operatingMemory(contents);
          if (album) result.album = album;
          if (i < 3) visit.frame = await capture('garden-' + i + '.png');
          result.garden.push(visit);
        }
        const duration=Number(process.env.DAGUAN_SOAK_MINUTES||0);
        if(duration>0&&duration<=60){
          const started=performance.now();
          const initial=await run('exit-tour');
          const stress=result.stress={minutes:duration,cycles:[],elapsedMs:0};
          while(stress.elapsedMs<duration*60000){
            const index=stress.cycles.length;
            const circuit={views:[],tours:[]};
            for(let k=0;k<=12;k++){
              const comparison=await run('rehearsal',k);
              if(k===12){if(!comparison.unchanged)throw Error('复测推演退出时存档变化');break;}
              if(k%4===index%4){
                const frame=await capture('loop-'+Math.floor(k/4)+'.png',true);
                circuit.views.push({view:comparison.view,halves:frame.halves});
              }
            }
            for(let k=0;k<3;k++){
              const tour=await run('tour',k);
              tour.os=operatingMemory(contents);
              const ws=tour.os.workingSetKiB;
              if(ws&&Object.values(ws).reduce((a,b)=>a+(b||0),0)>4194304)throw Error('长测工作集超过 4 GiB，请检查资源释放');
              circuit.tours.push(tour);
            }
            if((await run('exit-tour')).sequence!==initial.sequence)throw Error('复游存档变化');
            stress.elapsedMs=Math.round(performance.now()-started);
            stress.cycles.push({...circuit,endMs:stress.elapsedMs});
            checkpoint('loop '+(index+1));
          }
        }
        checkpoint('resume');
      }
    }
  } else if (deep) {
    result.frame = await capture('read.png');
  }
  if (endurance) Object.assign(result,await run('status'));
  const served = {
    requests:reads.requests, files:reads.files.size, bytes:reads.bytes,
    models:[...reads.files].filter(name => name.endsWith('.glb')).sort(),
  };
  writeFileSync(join(profile, 'result.json'), JSON.stringify({...result, served, issues}));
  await contents.executeJavaScript('window.gardenDesktop.quit()');
};
