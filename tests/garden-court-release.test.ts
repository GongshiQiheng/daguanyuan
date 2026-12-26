import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import report from '../reports/acceptance/garden-streaming/close-courts.json';
import {deliveryEntries,detailModel,finishModel} from '../src/loading/assetDelivery';
import {distantSurfaceVisible} from '../src/scene/batchOverview';
import {skyLight,skyPalette} from '../src/scene/GardenHorizon';
import {lanternWork} from '../src/scene/lanternWork';

describe('the delivered court and its fallbacks',()=>{
 it.each(report.courts)('uses the high or low shell, then only the missing surfaces in $file',court=>{
  const [core,finish]=court.parts;
  const id=core.target.split('/').at(-1)!.slice(0,-4);
  const path=detailModel(court.file.slice(7));
  expect('public/'+path).toBe(core.target);
  expect('public/'+finishModel(path)).toBe(finish.target);
  expect(finishModel(finish.target.slice(7))).toBeNull();
  expect(court.decodedSha256).toBe(court.unsplit.decodedSha256);
  expect(core.triangles+finish.triangles).toBe(court.triangles);
  expect(finish.materials.filter(m=>core.materials.includes(m))).toEqual([]);
  for(const part of court.parts){
    const bytes=readFileSync(part.target);
    expect(bytes.length).toBe(part.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(part.sha256);
    for(const m of part.materials){
      expect(distantSurfaceVisible(id,null,false,m)).toBe(true);
      expect(distantSurfaceVisible(id,id,false,m)).toBe(part===finish);
      expect(distantSurfaceVisible(id,id,true,m)).toBe(false);
      expect(distantSurfaceVisible('hengwuyuan',id,true,m)).toBe(true);
    }
  }
 });
 it.each(['places','places-low'])('does not offer a partial room when either %s layer is unavailable',folder=>{
   const original='models/'+folder+'/yihongyuan.glb';
   const core=detailModel(original),plants=finishModel(core)!;
   expect(core).toBe('models/'+folder+'/fast/yihongyuan.glb');
   for(const missing of [core,plants]){
     const asset=deliveryEntries[missing];
     expect(asset?.bytes).toBeGreaterThan(0);
     try{
       delete deliveryEntries[missing];
       expect(detailModel(original)).toBe(original);
       expect(finishModel(original)).toBeNull();
     }finally{deliveryEntries[missing]=asset}
   }
 });
 it('keeps unrelated assets on a single request and the public ground visible',()=>{
   const file='models/places/hengwuyuan.glb';
   expect(detailModel(file)).toBe(file);
   expect(finishModel(file)).toBeNull();
   expect(distantSurfaceVisible(null,'daguanlou',true,'earth')).toBe(true);
 });
});

it('updates the same sky uniforms across a day, night and season switch',()=>{
 const values=skyPalette(),haze=values.haze.value,sun=values.daylight;
 skyLight(values,'summer',false);
 expect(haze.getHexString()).toBe('f7eacf');
 skyLight(values,'summer',true);
 expect(sun.value).toBe(0);
 expect(haze.getHexString()).toBe('526a7d');
 skyLight(values,'winter',false);
 expect(haze.getHexString()).toBe('f0ede5');
 expect(sun.value).toBe(1);
});

it('fits a grounded post and cage over the reduced lantern silhouette',()=>{
 const {frame,paper}=lanternWork();
 for(const g of [frame,paper]){
  g.computeBoundingBox();
  expect(g.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
  expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
 }
 expect(frame.boundingBox!.min.y).toBeLessThan(-.141);
 expect(frame.boundingBox!.max.y).toBeGreaterThan(2.70);
 expect(paper.boundingBox!.min.y).toBeLessThan(2.16);
 expect(paper.boundingBox!.max.y).toBeGreaterThan(2.64);
 expect(paper.boundingBox!.max.z).toBeGreaterThan(.181);
 expect(frame.getAttribute('position').count/3).toBeLessThan(430);
 frame.dispose();paper.dispose();
});
