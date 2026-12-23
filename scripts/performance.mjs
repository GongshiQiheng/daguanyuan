import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,readFileSync,renameSync} from 'node:fs';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {toolAction} from './ui_navigation.mjs';
const url=process.env.APP_URL||'http://127.0.0.1:4175/';
const channel=process.env.GARDEN_BROWSER_CHANNEL||'chromium';
const report=process.env.GARDEN_PERF_REPORT||'reports/acceptance/garden-streaming/performance.json';
const browser=await chromium.launch({channel,headless:true});
try{
const page=await browser.newPage({viewport:{width:1440,height:900}});
async function quality(level){
 await toolAction(page,'游园设置');
 await page.getByRole('combobox',{name:'画面精度'}).selectOption(level);
 await page.getByRole('button',{name:'关闭设置',exact:true}).click();
 await page.waitForFunction(level=>window.__gardenTest.state().qualityLevel===level,level);
}
await page.goto(url);
await page.locator('.canvas-wrap[data-scene-ready="true"] canvas').waitFor({timeout:90000});
await page.waitForFunction(()=>window.__gardenTest?.state().loaded,null,{timeout:10000});
if(!await page.evaluate(()=>window.__gardenTest.state().qualityLevel==='high'))await quality('high');
await page.waitForFunction(()=>window.__gardenLoading.stage===3);
await page.waitForLoadState('networkidle');await page.waitForTimeout(6000);
const overview=await page.evaluate(()=>window.__gardenLoading.overview);
if(overview!=='models/overview-fast.glb'||await page.locator('.scene-error').count())throw Error('Expected a complete fast garden overview');
await page.evaluate(()=>{window.__gardenMetrics.frames.length=0});await page.waitForTimeout(6000);
async function capture(mode){return page.evaluate(mode=>{
 const c=document.querySelector('canvas'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const geometries=new Set(),textures=new Set();let geometryBytes=0,textureBytes=0;
 window.__gardenTest.scene.traverse(o=>{if(o.geometry&&!geometries.has(o.geometry)){geometries.add(o.geometry);for(const a of Object.values(o.geometry.attributes))geometryBytes+=a.array.byteLength;if(o.geometry.index)geometryBytes+=o.geometry.index.array.byteLength}for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(m)){if(v?.isTexture&&!textures.has(v)){textures.add(v);const im=v.image;if(im?.width&&im?.height)textureBytes+=im.width*im.height*4*4/3}}});
 const metrics=window.__gardenMetrics,frames=metrics.frames.slice(1).filter(x=>x>0).slice(-300),sorted=[...frames].sort((a,b)=>a-b);return {mode,timestamp:new Date().toISOString(),userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:metrics.dpr,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),sampleCount:frames.length,meanFrameMs:frames.reduce((a,b)=>a+b,0)/frames.length,medianFrameMs:sorted[Math.floor(sorted.length*.5)],p95FrameMs:sorted[Math.floor(sorted.length*.95)],intervalsOver250ms:frames.filter(x=>x>250).length,drawCalls:metrics.drawCalls,triangles:metrics.triangles,estimatedGeometryBytes:geometryBytes,estimatedTextureBytesWithMipmaps:textureBytes,textureCount:textures.size,geometryCount:geometries.size,resources:performance.getEntriesByType('resource').map(r=>({name:r.name,transferSize:r.transferSize,decodedBodySize:r.decodedBodySize})),method:mode==='high'?'After network idle and 6-second settle, clear startup history and record 6 seconds of static overview with water animation; last up to 300 positive intervals, retaining stalls above 250ms; first interval omitted at observation boundary':'150-step orbit interaction on low quality; last up to 300 positive intervals including stalls; first interval after idle omitted; demand rendering, so idle frame rate is not a meaningful measure'};
 },mode)}
const high=await capture('high');await quality('low');await page.waitForLoadState('networkidle');await page.waitForTimeout(2000);
await page.evaluate(()=>{window.__gardenMetrics.frames.length=0});const box=await page.locator('canvas').boundingBox();await page.mouse.move(box.x+box.width*.5,box.y+box.height*.45);await page.mouse.down();for(let i=0;i<150;i++){await page.mouse.move(box.x+box.width*.5+Math.sin(i/25)*140,box.y+box.height*.45+Math.cos(i/25)*25);await page.waitForTimeout(16)}await page.mouse.up();await page.waitForTimeout(600);const low=await capture('low');
if(!high.sampleCount||!low.sampleCount||await page.locator('.scene-error').count())throw Error('Incomplete frame samples or scene error');
const conditions={os:process.platform,channel,headless:true,actualMobileHardware:false,network:'No emulated network throttle',url,overview,
 overviewSha256:createHash('sha256').update(readFileSync('public/'+overview)).digest('hex'),
 metricLimit:'GPU allocations are estimates from scene resources; excludes driver overhead/framebuffers and cached hidden assets. These are not total VRAM readings.'};
mkdirSync(dirname(report),{recursive:true});
writeFileSync(report+'.next',JSON.stringify({conditions,high,low},null,2));renameSync(report+'.next',report);
console.log({high:{meanMs:high.meanFrameMs,p95Ms:high.p95FrameMs,drawCalls:high.drawCalls,triangles:high.triangles,renderer:high.renderer},low:{meanMs:low.meanFrameMs,p95Ms:low.p95FrameMs,drawCalls:low.drawCalls,triangles:low.triangles}});
}finally{await browser.close();}
