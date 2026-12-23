import {mkdirSync} from 'node:fs';
import {viewAction, toolAction} from '../../scripts/ui_navigation.mjs';
import {shot,writeArtifact} from './artifacts';
import {test,expect,type Page} from '@playwright/test';
test.beforeAll(()=>{mkdirSync('reports/browser/garden-streaming',{recursive:true})});
const state=async(p:Page)=>p.evaluate(()=>{const s=(window as any).__gardenTest.state();return {place:s.selectedPlaceId,event:s.selectedEventId,person:s.selectedCharacterId,chapter:s.selectedChapter,tour:s.tourState,quality:s.qualityLevel,spoiler:s.spoilerLimit}});
async function ready(p:Page){await p.goto('/');await p.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);await p.locator('.canvas-wrap[data-scene-ready="true"] canvas').waitFor();}
async function place(p:Page,name:string){if(await p.getByRole('button',{name:'展开索引',exact:true}).isVisible())await p.getByRole('button',{name:'展开索引',exact:true}).click();await p.getByRole('tab',{name:'地点',exact:true}).click();await p.locator('.place-row').filter({hasText:name}).click();await expect(p.locator('.detail-scroll h2')).toHaveText(name);await expect(p.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready',(await state(p)).place!);await p.waitForLoadState('networkidle')}
async function pickMesh(p:Page,id:string){
 const target=()=>p.evaluate(id=>{const c=document.querySelector('canvas')!,box=c.getBoundingClientRect(),v=(window as any).__gardenTest.project(id);const x=box.x+v.x,y=box.y+v.y;return {x,y,canvas:document.elementFromPoint(x,y)===c}},id);
 let point=await target();
 // A tighter initial composition may place a courtyard beneath a fixed control.
 // Perform the same visible zoom-out a visitor uses, then click the real canvas.
 for(let attempt=0;!point.canvas&&attempt<2;attempt++){
  const box=(await p.locator('canvas').boundingBox())!;
  await p.mouse.move(box.x+box.width*.45,box.y+box.height*.4);await p.mouse.wheel(0,280);await p.waitForTimeout(1800);point=await target();
 }
 expect(point.canvas,`The ${id} mesh must be uncovered before ray picking`).toBe(true);
 await p.mouse.click(point.x,point.y);await expect.poll(async()=>(await state(p)).place).toBe(id);
}
test('published scene, real canvas picking, literary links, all tours, settings and screenshots',async({page})=>{
 test.setTimeout(150000);
 page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|shader error|GL_INVALID/.test(m.text()))errors.push(m.text())});
 const errors:string[]=[],failed:string[]=[],external:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(r.url())});page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url())});await ready(page);await page.waitForTimeout(1800);
 await shot(page,'reports/browser/garden-streaming/01-overview.png');
 await viewAction(page, '切换地点名签');
 for(const id of ['xiaoxiangguan','yihongyuan','qiushuangzhai']){
  await viewAction(page,'俯瞰全园布局');
  await page.waitForFunction(()=>{
   const scene=(window as any).__gardenTest;
   return scene.state().planView&&scene.camera.matrixWorld.elements[9]>.80;
  });
  await pickMesh(page,id);
  await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready',id);
 }
 await viewAction(page, '切换地点名签');
 for(const [i,name]of ['潇湘馆','怡红院','蘅芜苑','秋爽斋'].entries()){await place(page,name);await shot(page,`reports/browser/garden-streaming/0${i+2}-${['xiaoxiangguan','yihongyuan','hengwuyuan','qiushuangzhai'][i]}.png`)}
 await toolAction(page, '人物群像');await page.locator('.character-list button').filter({hasText:'林黛玉'}).click();await expect.poll(async()=>(await state(page)).person).toBe('daiyu');await expect(page.locator('.related-places')).toContainText('潇湘馆');await shot(page,'reports/browser/garden-streaming/06-character.png');
 await toolAction(page, '回目拾遗');await page.locator('.chapter-list button').filter({hasText:'第三十七回'}).click();await page.locator('.event-row').filter({hasText:'海棠结社'}).click();await expect(page.locator('.motion-comic')).toBeVisible();await page.getByRole('button',{name:'关闭动态漫画',exact:true}).click();await expect(page.locator('.motion-comic')).toHaveCount(0);await expect.poll(async()=>(await state(page)).place).toBe('qiushuangzhai');await expect(page.locator('.detail-panel')).toContainText('探春');await page.locator('.source-list summary').first().click();await expect(page.locator('.source-list details[open] blockquote').first()).toBeVisible();await page.waitForTimeout(1800);await shot(page,'reports/browser/garden-streaming/07-event.png');
 for(const id of ['first-look','poetry','granny']){if(await page.getByRole('button',{name:'关闭详情',exact:true}).isVisible())await page.getByRole('button',{name:'关闭详情',exact:true}).click();await page.selectOption('#route-select',id);await page.getByRole('button',{name:'开始游园',exact:true}).click();await expect.poll(async()=>(await state(page)).tour.status).toBe('playing');await page.getByRole('button',{name:'暂停',exact:true}).click();await expect.poll(async()=>(await state(page)).tour.status).toBe('paused');await page.getByRole('button',{name:'下一站',exact:true}).click();await expect.poll(async()=>(await state(page)).tour.index).toBe(1);await page.getByRole('button',{name:'上一站',exact:true}).click();await expect.poll(async()=>(await state(page)).tour.index).toBe(0);await page.getByRole('button',{name:'继续',exact:true}).click();await page.getByRole('button',{name:'退出导览',exact:true}).click();await expect.poll(async()=>(await state(page)).tour.status).toBe('idle')}
 await toolAction(page, '游园设置');await page.getByRole('checkbox',{name:'避免剧透',exact:true}).check();await page.getByRole('slider',{name:'阅读进度'}).fill('37');await expect.poll(async()=>(await state(page)).spoiler).toBe(37);await page.getByRole('combobox',{name:'画面精度'}).selectOption('low');await page.getByRole('button',{name:'关闭设置',exact:true}).click();await toolAction(page, '回目拾遗');await expect(page.locator('.chapter-list')).not.toContainText('第七十六回');await toolAction(page, '人物群像');await page.locator('.character-list button').filter({hasText:'妙玉'}).click();await expect(page.locator('.detail-prose')).toContainText('第41回解锁');await expect(page.locator('.detail-panel')).not.toContainText('茶具与品茗');
 await toolAction(page, '来源与说明');await expect(page.locator('.sources-page')).toContainText('Poly Haven');await expect(page.locator('.source-chapter')).toHaveCount(6);await page.getByRole('button',{name:'返回园林',exact:true}).click();await page.getByRole('button',{name:'回到全园',exact:true}).click();
 const metrics=await page.evaluate(()=>(window as any).__gardenMetrics);writeArtifact('reports/acceptance/garden-streaming/performance-low.json',JSON.stringify({at:new Date().toISOString(),userAgent:await page.evaluate(()=>navigator.userAgent),viewport:page.viewportSize(),...metrics},null,2));
 expect(errors).toEqual([]);expect(failed).toEqual([]);expect(external).toEqual([]);
});
test('mobile bottom drawer and usable controls',async({page})=>{await page.setViewportSize({width:390,height:844});await ready(page);await expect(page.locator('.index')).toHaveClass(/closed/);await page.getByRole('button',{name:'展开索引',exact:true}).click();await page.locator('.place-row').filter({hasText:'潇湘馆'}).click();await expect(page.locator('.detail-panel')).toBeVisible();await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','xiaoxiangguan');await shot(page,'reports/browser/garden-streaming/08-mobile.png');const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));expect(dimensions.scroll).toBe(dimensions.width);await page.getByRole('button',{name:'关闭详情',exact:true}).click();await page.getByRole('button',{name:'开始游园',exact:true}).click();await page.getByRole('button',{name:'暂停',exact:true}).click();await page.getByRole('button',{name:'退出导览',exact:true}).click()});
test('model failure exposes retry and recovers',async({page})=>{
 let fail=true,attempts=0;
 await page.route(url=>url.pathname==='/models/overview-shell-fast.glb',route=>{
  attempts++;
  return fail?route.fulfill({status:503,body:'temporarily unavailable'}):route.continue();
 });
 await page.goto('/');
 const alert=page.locator('.scene-error').filter({hasText:'园景细节暂不可用'});
 await expect(alert).toBeVisible();
 expect(attempts).toBe(3);
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','false');
 fail=false;
 await alert.getByRole('button',{name:'重试此处',exact:true}).click();
 await page.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','true');
 await expect(alert).toHaveCount(0);
 expect(attempts).toBe(4);
});
test('tour shows sourced stop content, travels, and arrives at the next stop',async({page})=>{
 await ready(page);await page.getByRole('button',{name:'开始游园',exact:true}).click();
 await expect(page.locator('.detail-scroll h2')).toHaveText('大观园入口');
 await expect(page.locator('.detail-panel')).toContainText('地点来源');
 await expect(page.locator('.detail-panel')).not.toBeVisible({timeout:12000});
 await expect.poll(async()=>(await state(page)).tour.index,{timeout:30000}).toBe(1);
 await expect(page.locator('.detail-scroll h2')).toHaveText('曲径通幽');
 await page.getByRole('button',{name:'暂停',exact:true}).click();
 await shot(page,'reports/browser/garden-streaming/09-tour-stop.png');
 await page.getByRole('button',{name:'退出导览',exact:true}).click();
});

test('the overhead garden view opens by keyboard and a map destination returns to its courtyard',async({page})=>{
 await ready(page);
 await page.locator('.garden-view-tools summary').click();
 const control=page.getByRole('button',{name:'俯瞰全园布局',exact:true});await control.focus();await page.keyboard.press('Enter');
 await expect.poll(()=>page.evaluate(()=>(window as any).__gardenTest.state().planView)).toBe(true);
 await expect(page.locator('.garden-view-tools details')).not.toHaveAttribute('open','');
 await expect(page.getByRole('button',{name:'俯瞰全园布局',exact:true,includeHidden:true})).toHaveAttribute('aria-pressed','true');
 const water=page.locator('.minimap > svg > path');await expect(water).toHaveAttribute('fill-rule','evenodd');
 await page.getByRole('button',{name:'地图选择潇湘馆',exact:true}).focus();await page.keyboard.press('Enter');
 await expect(page.locator('.detail-scroll h2')).toHaveText('潇湘馆');
 await expect.poll(()=>page.evaluate(()=>(window as any).__gardenTest.state().planView)).toBe(false);
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','xiaoxiangguan');
});
