import {shot} from './artifacts';
import {mkdirSync} from 'node:fs';
import {test,expect} from '@playwright/test';
test('interior inspection lifts the roof and restores the complete courtyard',async({page})=>{
 await page.goto('/');await page.waitForFunction(()=>(window as any).__gardenTest?.state().loaded);
 await page.getByRole('button',{name:'展开索引',exact:true}).click();await page.locator('.place-row').filter({hasText:'秋爽斋'}).click();await page.getByRole('button',{name:'剖视结构',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__gardenTest.state().hotspotId)).toBe('qiushuangzhai-study');
 await expect(page.locator('.canvas-wrap')).toHaveAttribute('data-detail-ready','qiushuangzhai');
 const roofs=(visible:boolean)=>expect.poll(()=>page.evaluate(visible=>{
  const structure:boolean[]=[],ornaments:boolean[]=[];
  (window as any).__gardenTest.scene.traverse((o:any)=>{
   if(o.isMesh&&o.userData.roof&&o.parent?.userData.placeId==='qiushuangzhai')structure.push(o.visible);
   if(!o.isBatchedMesh||!o.material.map||o.material.userData.architecturalRole!=='roof')return;
   const index=o.userData.batchPlaceIds.indexOf('qiushuangzhai');
   if(index>=0)ornaments.push(o.getVisibleAt(index));
  });
  return [structure,ornaments].every(states=>states.length>0&&states.every(value=>value===visible));
 },visible)).toBe(true);
 await roofs(false);
 mkdirSync('reports/browser/garden-streaming',{recursive:true});
 await shot(page,'reports/browser/garden-streaming/12-interior.png');
 await page.getByRole('button',{name:'院落全貌',exact:true}).click();await expect.poll(()=>page.evaluate(()=>(window as any).__gardenTest.state().hotspotId)).toBeNull();
 await roofs(true);
});
