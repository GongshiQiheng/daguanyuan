import {mkdirSync} from 'node:fs';
import {shot,writeArtifact} from './artifacts';
import {test,expect,type Page} from '@playwright/test';

const shots='reports/browser/garden-streaming';
test.beforeAll(()=>{mkdirSync(shots,{recursive:true})});
const capture=(page:Page)=>page.evaluate(()=>{
 const resources=performance.getEntriesByType('resource').map(r=>({url:r.name,bytes:(r as PerformanceResourceTiming).transferSize}));
 return {loadedMs:performance.now(),stage:(window as any).__gardenLoading.stage,transferBytes:resources.reduce((total,r)=>total+r.bytes,0),resources,metrics:(window as any).__gardenMetrics};
});

test('touch phone on throttled 4G loads the small overview and mobile courtyard',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage(),requests:string[]=[],errors:string[]=[];
 page.on('request',r=>requests.push(new URL(r.url()).pathname));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error|GL_INVALID/.test(m.text()))errors.push(m.text())});
 const cdp=await context.newCDPSession(page);
 await cdp.send('Network.enable');
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:9_000_000/8,uploadThroughput:1_500_000/8});
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);
 const ready=await capture(page);
 await page.waitForFunction(()=>{let rendered=false;(window as any).__gardenTest.scene.traverse((o:any)=>{if(o.userData.urbanContext)rendered=true});return rendered});
 await page.waitForLoadState('networkidle');
 const initial=await capture(page);
 expect(initial.transferBytes).toBeGreaterThan(0);
 expect(initial.transferBytes).toBeLessThan(8*1024*1024);
 // A transient idle window can precede both scheduled upgrades. Record them
 // separately, before tapping any courtyard, to catch passive prefetch.
 await page.waitForFunction(()=>(window as any).__gardenLoading.stage===3);
 await page.waitForLoadState('networkidle');
 const settled=await capture(page);
 expect(requests).toContain('/models/overview-fast-accents.glb');
 expect(requests).not.toContain('/models/overview-fast.glb');
 for(const name of ['overview-shell','sunwen-architecture','sunwen-landscape']){
  expect(requests).toContain('/models/'+name+'-fast.glb');
 }
 expect(requests.filter(r=>/^\/models\/(places(?:-\w+)?|sunwen-fast|characters(?:-stream)?)\//.test(r))).toEqual([]);
 const tap=(name:string)=>page.getByRole('button',{name,exact:true}).tap();
 await tap('展开索引');
 const selectedAt=await page.evaluate(()=>performance.now());
 await page.locator('.place-row').filter({hasText:'潇湘馆'}).tap();
 await expect(page.locator('.index')).toHaveClass(/closed/);
 await expect(page.locator('.detail-scroll h2')).toHaveText('潇湘馆');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','xiaoxiangguan');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-tier','low');
 const detailReadyMs=(await page.evaluate(()=>performance.now()))-selectedAt;
 await expect(page.locator('.place-reference button span')).toHaveText('孙温绘本');
 await expect(page.locator('.place-reference button span')).toBeVisible();
 // Check the actual committed, UV-mapped sector, beyond the initial request.
 await page.waitForFunction(()=>{
  let local=false;
  (window as any).__gardenTest.scene.traverse((o:any)=>{
   if(o.isBatchedMesh&&o.material.userData.architecturalRole==='roof'&&o.material.map&&o.userData.batchPlaceIds.includes('xiaoxiangguan'))local=true;
  });
  return local;
 });
 await page.waitForLoadState('networkidle');
 const courtyard=await capture(page);
 expect(requests.filter(r=>/^\/models\/(?:places(?:-\w+)?|sunwen-fast)\//.test(r)).sort()).toEqual(['/models/places-low/fast/xiaoxiangguan-finish.glb','/models/places-low/fast/xiaoxiangguan.glb','/models/sunwen-fast/xiaoxiangguan.glb']);
 expect(requests.filter(r=>/^\/models\/(?:overview|sunwen-architecture|sunwen-landscape)(?:-low)?\.glb$/.test(r))).toEqual([]);
 // Both camera presets fit the entire building. The distinguishing change
 // is pitch, measured from the active camera's world-space backward vector.
 const pitch=()=>page.evaluate(()=>{
  const m=(window as any).__gardenTest.camera.matrixWorld.elements;
  return Math.abs(m[9])/Math.hypot(m[8],m[10]);
 });
 await expect.poll(pitch).toBeCloseTo(.42/Math.hypot(.32,1),1);
 await tap('抬高看全院');
 await expect.poll(pitch).toBeCloseTo(.8/Math.hypot(.32,1),1);
 const wholePitch=await pitch();
 await tap('平视院景');
 await expect.poll(pitch).toBeLessThan(wholePitch/1.45);
 const closePitch=await pitch();
 await expect(page.locator('.place-label.selected')).toHaveCount(0);
 const picker=page.getByRole('combobox',{name:'院内细节',exact:true});
 await picker.selectOption('xiaoxiangguan-gate');
 await expect(page.locator('.hotspot-note strong')).toHaveText('曲廊与竹径');
 await picker.selectOption('xiaoxiangguan-garden');
 await expect(page.locator('.hotspot-note strong')).toHaveText('竹下泉渠');
 await tap('屋内陈设');
 await expect(picker).toHaveValue('xiaoxiangguan-study');
 await expect(page.locator('.hotspot-note strong')).toHaveText('一明两暗的书斋');
 await expect(page.getByRole('button',{name:'屋内陈设',exact:true})).toHaveAttribute('aria-pressed','true');
 await tap('院落全貌');
 await expect(picker).toHaveValue('');
 await expect.poll(pitch).toBeCloseTo(wholePitch,1);
 await shot(page,shots+'/10-phone-4g.png');
 const roofState=()=>page.evaluate(()=>{
  const detail:boolean[]=[],ornaments:boolean[]=[];
  (window as any).__gardenTest.scene.traverse((o:any)=>{
   if(!o.isMesh)return;
   let parent=o.parent,inside=false;
   while(parent){if(!parent.visible)return;if(parent.userData.placeId==='xiaoxiangguan')inside=true;parent=parent.parent}
   if(o.userData.roof&&inside)detail.push(o.visible);
   if(o.isBatchedMesh&&['roof','tile','ridge'].includes(o.material.userData.architecturalRole)&&!o.material.userData.deliveryPigment){
    o.userData.batchPlaceIds.forEach((id:string,i:number)=>{if(id==='xiaoxiangguan')ornaments.push(o.getVisibleAt(i))});
   }
  });
  return {detail,ornaments};
 });
 const roofsVisible=(visible:boolean)=>expect.poll(async()=>{
  const states=await roofState();
  return Object.values(states).every(list=>list.length>0&&list.every(v=>v===visible));
 }).toBe(true);
 await roofsVisible(true);
 await tap('剖视结构');
 await roofsVisible(false);
 await tap('院落全貌');
 await roofsVisible(true);
 expect(courtyard.metrics.dpr).toBe(1);
 await tap('关闭详情');await tap('回到全园');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','');
 await expect.poll(()=>page.evaluate(()=>{
  let local=false,overview=false;
  (window as any).__gardenTest.scene.traverseVisible((o:any)=>{
   if(!o.isBatchedMesh||o.material.userData.architecturalRole!=='roof')return;
   const index=o.userData.batchPlaceIds.indexOf('xiaoxiangguan');
   if(index<0||!o.getVisibleAt(index))return;
   if(o.material.userData.deliveryPigment)overview=true;else local=true;
  });
  return {local,overview};
 })).toEqual({local:false,overview:true});
 const before=await page.evaluate(()=>(window as any).__gardenTest.project('xiaoxiangguan'));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:70,y:290}]});
 for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:70+i*9,y:290+i}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(async()=>{
  const after=await page.evaluate(()=>(window as any).__gardenTest.project('xiaoxiangguan'));
  return Math.abs(before.x-after.x)+Math.abs(before.y-after.y);
 }).toBeGreaterThan(3);
 expect(errors).toEqual([]);
 writeArtifact('reports/acceptance/garden-streaming/mobile-4g.json',JSON.stringify({
  at:new Date().toISOString(),conditions:{viewport:[390,844],deviceScaleFactor:3,renderDpr:1,latencyMs:80,downloadMbps:9,cpuSlowdown:4,realMobileHardware:false},
  ready,initial,settled,courtyard,detailReadyMs,wholePitch,closePitch,touchOrbitChanged:true,mobilePartitionLoaded:true,errors,
 },null,2));
 await context.close();
});
test('320px phone controls remain inside the viewport',async({browser})=>{
 const context=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto('/');await page.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);
 await page.getByRole('button',{name:'开始游园',exact:true}).tap();await page.getByRole('button',{name:'暂停',exact:true}).tap();
 for(const name of ['上一站','下一站','退出导览']){const box=await page.getByRole('button',{name,exact:true}).boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(320);expect(box!.height).toBeGreaterThanOrEqual(44)}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);await shot(page,shots+'/11-phone-320.png');await context.close();
});
