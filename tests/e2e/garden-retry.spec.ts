import {test,expect,type Page} from '@playwright/test';

async function ready(page:Page){
 await page.goto('/');
 await page.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);
}

async function choose(page:Page,name:string){
 const expand=page.getByRole('button',{name:'展开索引',exact:true});
 if(await expand.isVisible())await expand.click();
 await page.getByRole('tab',{name:'地点',exact:true}).click();
 await page.locator('.place-row').filter({hasText:name}).click();
 await expect(page.locator('.detail-scroll h2')).toHaveText(name);
}

function layers(page:Page,id:string){
 return page.evaluate(id=>{
  const seen={architecture:false,landscape:false,distant:false};
  (window as any).__gardenTest.scene.traverseVisible((o:any)=>{
   if(!o.isBatchedMesh)return;
   const i=o.userData.batchPlaceIds.indexOf(id);
   if(i<0||!o.getVisibleAt(i))return;
   if(o.material.userData.architecturalRole==='roof'){
    if(o.material.userData.deliveryPigment)seen.distant=true;
    else if(o.material.map)seen.architecture=true;
   }
   if(o.material.name==='garden_edge'&&!o.material.userData.deliveryPigment)seen.landscape=true;
  });
  return seen;
 },id);
}

const detailed={architecture:true,landscape:true,distant:false};

test('a missing shared ground mask recovers both layers through one retry',async({page})=>{
 let failed=true,attempts=0,overviews=0;
 page.on('request',r=>{if(new URL(r.url()).pathname==='/models/overview-shell-fast.glb')overviews++;});
 await page.route(url=>url.pathname==='/textures/ground/garden-ground-zones-fast.webp',route=>{
  attempts++;
  return failed?route.fulfill({status:404}):route.continue();
 });
 await page.goto('/');
 const alert=page.locator('.scene-error');
 await expect(alert).toHaveCount(1);
 await expect(alert).toContainText('园景细节暂不可用');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','false');
 const before=attempts;
 failed=false;
 await alert.getByRole('button',{name:'重试此处'}).click();
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','true');
 await page.waitForFunction(()=>!!(window as any).__gardenTest.scene.getObjectByName('Overview Sunwen21_Root_Surface'));
 await expect(alert).toHaveCount(0);
 expect(attempts).toBe(before+1);
 expect(overviews).toBe(1);
});

test('leaving a pending court and returning starts a fresh load without a stale error',async({page})=>{
 let attempts=0,release!:()=>void;
 const paused=new Promise<void>(resolve=>{release=resolve;});
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(url=>url.pathname==='/models/places/fast/xiaoxiangguan.glb',async route=>{
  if(++attempts===1)await paused;
  await route.continue();
 });
 await ready(page);
 const garden=page.locator('.canvas-wrap');
 try{
  await choose(page,'潇湘馆');
  await expect.poll(()=>attempts).toBe(1);
  await choose(page,'怡红院');
  await expect(garden).toHaveAttribute('data-detail-ready','yihongyuan');
  await choose(page,'潇湘馆');
  await expect.poll(()=>attempts).toBe(2);
 }finally{release();}
 await expect(garden).toHaveAttribute('data-detail-ready','xiaoxiangguan');
 await expect.poll(()=>layers(page,'xiaoxiangguan')).toEqual(detailed);
 await expect(page.locator('.scene-error')).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('a missing HDR leaves the garden navigable and retries the environment loader alone',async({page})=>{
 let failed=true,attempts=0,overviews=0;
 page.on('request',r=>{if(new URL(r.url()).pathname==='/models/overview-shell-fast.glb')overviews++;});
 await page.route(url=>url.pathname==='/textures/forest_grove.hdr',route=>{
  attempts++;
  return failed?route.fulfill({status:404}):route.continue();
 });
 await ready(page);
 const alert=page.locator('.scene-error').filter({hasText:'环境光'});
 await expect(alert).toBeVisible();
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-scene-ready','true');
 const attemptsBefore=attempts;
 failed=false;
 await alert.getByRole('button',{name:'重试此处'}).click();
 await expect.poll(()=>page.evaluate(()=>!!(window as any).__gardenTest.scene.environment)).toBe(true);
 await expect(alert).toHaveCount(0);
 expect(attempts).toBe(attemptsBefore+1);
 expect(overviews).toBe(1);
});

test('a failed shared sector keeps the overview, releases on navigation and retries both layers once',async({page})=>{
 let failed=true,requests=0;
 await page.route(url=>url.pathname==='/models/sunwen-fast/xiaoxiangguan.glb',route=>{
  requests++;
  return failed?route.fulfill({status:404}):route.continue();
 });
 await ready(page);
 const alert=page.locator('.scene-error');
 await choose(page,'潇湘馆');
 await expect(alert).toHaveCount(1);
 await expect(alert).toContainText('园林分区');
 await expect.poll(()=>layers(page,'xiaoxiangguan')).toEqual({architecture:false,landscape:false,distant:true});
 await choose(page,'怡红院');
 await expect(alert).toHaveCount(0);
 await expect.poll(()=>layers(page,'yihongyuan')).toEqual(detailed);
 await choose(page,'潇湘馆');
 await expect(alert).toBeVisible();
 const attempts=requests;
 failed=false;
 await alert.getByRole('button',{name:'重试此处'}).click();
 await expect.poll(()=>layers(page,'xiaoxiangguan')).toEqual(detailed);
 await expect(alert).toHaveCount(0);
 expect(requests).toBe(attempts+1);
});

test('a broken global layer cannot throw again through its own fallback',async({page})=>{
 let failed=true;
 await page.route(url=>url.pathname==='/models/sunwen-architecture-fast.glb',route=>
  failed?route.fulfill({status:404}):route.continue());
 await ready(page);
 const alert=page.locator('.scene-error');
 await expect(alert).toHaveCount(1);
 await expect(alert).toContainText('园林分区');
 failed=false;
 await alert.getByRole('button',{name:'重试此处'}).click();
 await expect.poll(async()=>(await layers(page,'xiaoxiangguan')).distant).toBe(true);
 await expect(alert).toHaveCount(0);
});

test('visiting a courtyard only needs the shared ground light map',async({page})=>{
 const lights:string[]=[];
 page.on('request',req=>{
  const {pathname}=new URL(req.url());
  if(pathname.startsWith('/textures/landscape-light'))lights.push(pathname);
 });
 await page.route(url=>url.pathname==='/textures/landscape-light.webp',route=>route.fulfill({status:404}));
 await ready(page);
 await choose(page,'潇湘馆');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','xiaoxiangguan');
 await choose(page,'怡红院');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','yihongyuan');
 await expect(page.locator('.scene-error')).toHaveCount(0);
 expect(lights).toEqual(['/textures/landscape-light-low.webp']);
});
