import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {replaceFile} from './atomic_replace.mjs';
const save=(path,data)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path+'.next',data);replaceFile(path+'.next',path)};
const url=process.env.APP_URL||'http://127.0.0.1:4273/';
const reportPath=process.env.GARDEN_SMOKE_REPORT||'reports/acceptance/garden-streaming/production-smoke.json';
const shotPrefix=process.env.GARDEN_SMOKE_SCREEN_PREFIX;
// Optional per-browser DNS override for a newly provisioned domain behind local
// proxy DNS caches. TLS verification stays enabled and OS settings stay intact.
const resolveIp=process.env.APP_RESOLVE_IP;
const http1=process.env.GARDEN_BROWSER_HTTP1==='1';
const loadTimeout=Number(process.env.GARDEN_LOAD_TIMEOUT_MS||90000);
if(!Number.isFinite(loadTimeout)||loadTimeout<1||loadTimeout>600000)throw Error('Invalid observation timeout');
const browser=await chromium.launch({channel:process.env.GARDEN_BROWSER_CHANNEL??'chromium',headless:true,args:[...(resolveIp?[`--host-resolver-rules=MAP ${new URL(url).hostname} ${resolveIp}`,'--no-proxy-server','--disable-quic']:[]),...(http1?['--disable-http2']:[])]});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],failed=[];
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(r.url())});
page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error|GL_INVALID/.test(m.text()))errors.push(m.text())});
// Transfer totals include only completed resource timing entries at this
// milestone. The navigation document and any still-pending fetches are excluded.
const measure=target=>target.evaluate(()=>{
 const resources=performance.getEntriesByType('resource');
 const models=resources.filter(r=>new URL(r.name).pathname.endsWith('.glb')).map(r=>new URL(r.name).pathname);
 return {navigationMs:performance.now(),completedResources:resources.length,
  transferBytes:resources.reduce((n,r)=>n+r.transferSize,0),
  decodedBodyBytes:resources.reduce((n,r)=>n+r.decodedBodySize,0),models};
});
const waitReady=target=>target.locator('.canvas-wrap[data-scene-ready="true"] canvas').waitFor({timeout:loadTimeout});
const desktopStarted=Date.now();
page.on('requestfailed',r=>console.warn('Request failed:',new URL(r.url()).pathname,r.failure()?.errorText));
await page.goto(url,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'展开索引',exact:true}).waitFor({timeout:loadTimeout});
console.log('Desktop interface ready, waiting for the garden overview.');
await waitReady(page);
const desktopReadyMs=Date.now()-desktopStarted,desktopCold=await measure(page);
console.log('Desktop scene ready:',desktopReadyMs,'ms');
const hooksAbsent=await page.evaluate(()=>!window.__gardenTest&&!window.__gardenMetrics&&!window.__simulationTest);
const health=await page.evaluate(()=>fetch('/healthz').then(r=>r.json()));
const expectedRevision=JSON.parse(readFileSync('public/scene-manifest.json','utf8')).assetRevision;
if(health.status!=='ok'||health.revision!==expectedRevision)throw Error('Production is serving a different scene revision');
await page.locator('.garden-view-tools .action-disclosure > summary').click();
await page.getByRole('button',{name:'俯瞰全园布局',exact:true}).focus();await page.keyboard.press('Enter');
if(await page.getByRole('button',{name:'俯瞰全园布局',exact:true,includeHidden:true}).getAttribute('aria-pressed')!=='true')throw Error('Plan view control did not activate');
await page.getByRole('button',{name:'定位潇湘馆',exact:true}).waitFor({timeout:loadTimeout});
await page.getByRole('button',{name:'回到全园',exact:true}).click();
await page.getByRole('button',{name:'展开索引',exact:true}).click();
await page.getByRole('textbox',{name:'搜索园中内容'}).focus();
const focus=await page.getByRole('textbox',{name:'搜索园中内容'}).evaluate(e=>({width:getComputedStyle(e).outlineWidth,style:getComputedStyle(e).outlineStyle}));
const desktopSelectionStarted=Date.now();
await page.locator('.place-row').filter({hasText:'潇湘馆'}).click();await page.locator('.detail-scroll h2').filter({hasText:'潇湘馆'}).waitFor();
await page.locator('[data-detail-ready="xiaoxiangguan"]').waitFor({timeout:loadTimeout});
const desktopDetailReadyMs=Date.now()-desktopSelectionStarted;
const desktopRefreshStarted=Date.now();
await page.reload({waitUntil:'domcontentloaded'});
await waitReady(page);
const desktopRefreshReadyMs=Date.now()-desktopRefreshStarted,desktopRefresh=await measure(page);
await page.waitForLoadState('networkidle');await page.waitForTimeout(1200);
const build=JSON.parse(readFileSync('dist/.vite/manifest.json','utf8'));
const sourceHooksAbsent=Object.values(build).filter(entry=>entry.file.endsWith('.js')).every(entry=>!/__gardenTest|__gardenMetrics|__simulationTest/.test(readFileSync('dist/'+entry.file,'utf8')));
save(shotPrefix?shotPrefix+'-desktop.png':'reports/browser/garden-streaming/13-production-desktop.png',await page.screenshot());
const desktopResult={at:new Date().toISOString(),url:page.url(),revision:health.revision,planView:true,dnsOverride:resolveIp??null,browserProxyMode:resolveIp?'direct':'system',http2Disabled:http1,quicDisabled:!!resolveIp,tlsVerification:new URL(url).protocol==='https:'?true:null,observationTimeoutMs:loadTimeout,desktopReadyMs,desktopCold,desktopDetailReadyMs,desktopRefreshReadyMs,desktopRefresh,hooksAbsent,sourceHooksAbsent,focus,sceneVisible:true,refresh:true,selection:true,errors,failed};
await page.close(); // Each device sample has one active WebGL page.
const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
const mobileModels=[];mobile.on('response',r=>{const path=new URL(r.url()).pathname;if(path.endsWith('.glb')&&r.ok())mobileModels.push(path)});
mobile.on('pageerror',e=>errors.push(e.message));mobile.on('response',r=>{if(r.status()>=400)failed.push(r.url())});
mobile.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error|GL_INVALID/.test(m.text()))errors.push(m.text())});
const mobileStarted=Date.now();
await mobile.goto(url,{waitUntil:'domcontentloaded'});
await waitReady(mobile);
const mobileReadyMs=Date.now()-mobileStarted,mobileCold=await measure(mobile);
const tap=name=>mobile.getByRole('button',{name,exact:true}).tap();
await tap('展开索引');
const mobileSelectionStarted=Date.now();
const modelPaths=['/models/places-low/fast/xiaoxiangguan-finish.glb','/models/places-low/fast/xiaoxiangguan.glb','/models/sunwen-fast/xiaoxiangguan.glb'];
const [partitions,mobileDetailReadyMs]=await Promise.all([
 Promise.all(modelPaths.map(path=>mobile.waitForResponse(r=>new URL(r.url()).pathname===path&&r.ok(),{timeout:loadTimeout}))),
 (async()=>{
  await mobile.locator('.place-row').filter({hasText:'潇湘馆'}).tap();
  await mobile.locator('.detail-scroll h2').filter({hasText:'潇湘馆'}).waitFor();
  await mobile.locator('[data-detail-ready="xiaoxiangguan"][data-detail-tier="low"]').waitFor({timeout:loadTimeout});
  return Date.now()-mobileSelectionStarted;
 })(),
]);
await Promise.all(partitions.map(response=>response.finished()));
await mobile.waitForLoadState('networkidle');
const mobileCourtyard=await measure(mobile);
await tap('抬高看全院');
await tap('平视院景');
await mobile.getByRole('button',{name:'抬高看全院',exact:true}).waitFor();
const picker=mobile.getByRole('combobox',{name:'院内细节',exact:true});
await picker.selectOption('xiaoxiangguan-gate');
await mobile.locator('.hotspot-note strong').filter({hasText:'曲廊与竹径'}).waitFor();
await picker.selectOption('xiaoxiangguan-garden');
await mobile.locator('.hotspot-note strong').filter({hasText:'竹下泉渠'}).waitFor();
await tap('屋内陈设');
if(await picker.inputValue()!=='xiaoxiangguan-study')throw Error('Study preset did not activate');
await mobile.locator('.hotspot-note strong').filter({hasText:'一明两暗的书斋'}).waitFor();
await tap('剖视结构');
await mobile.getByRole('button',{name:'剖视结构',exact:true,pressed:true}).waitFor();
await tap('院落全貌');
if(await picker.inputValue()!=='')throw Error('Courtyard preset did not clear the interior');
await tap('平视院景');
await mobile.waitForTimeout(1800);
save(shotPrefix?shotPrefix+'-mobile.png':'reports/browser/garden-streaming/14-production-mobile.png',await mobile.screenshot());
const result={...desktopResult,mobile:{
 viewport:[390,844],touchEmulation:true,networkThrottle:false,concurrentDesktopPage:false,
 readyMs:mobileReadyMs,cold:mobileCold,detailReadyMs:mobileDetailReadyMs,courtyard:mobileCourtyard,models:mobileModels,
 selection:true,interiorTap:true,cutawayTap:true,equivalentDetailPicker:true,closeAndFullCourtyard:true,
}};
save(reportPath,JSON.stringify(result,null,2));await browser.close();
const obsolete=mobileModels.some(path=>/^\/models\/(?:(?:overview|sunwen-architecture|sunwen-landscape)(?:-low)?\.glb$|places(?:-fast)?\/|characters(?:-stream)?\/)/.test(path));
const missing=['/models/overview-fast.glb','/models/sunwen-architecture-fast.glb','/models/sunwen-landscape-fast.glb',...modelPaths].some(path=>!mobileModels.includes(path));
if(!hooksAbsent||!sourceHooksAbsent||focus.width!=='2px'||focus.style!=='solid'||errors.length||failed.length||obsolete||missing)throw Error(JSON.stringify(result));
console.log('Production smoke passed: load, selection, sector, refresh, keyboard focus, no debug hooks, no errors.');
