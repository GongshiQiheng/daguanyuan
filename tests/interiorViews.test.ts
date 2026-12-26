import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {roomAt,viewName} from '../src/scene/interiorViews';
import type {ScenePlace} from '../src/data/types';

const places:ScenePlace[]=JSON.parse(readFileSync('public/scene-manifest.json','utf8')).places;
describe('close views independent from book hotspots',()=>{
  it('has an actual target behind each advertised view',()=>{
    const rooms=places.filter(p=>viewName(p));
    expect(rooms).toHaveLength(13);
    for(const p of rooms){
      const key=p.id+'-study';
      const camera=roomAt(p,key,false)!;
      expect(camera).toBeDefined();
      expect(Math.hypot(...camera.position.map((n,i)=>n-camera.target[i]))).toBeGreaterThan(1.4);
      expect(roomAt(p,'other-study',false)).toBeUndefined();
      expect(roomAt(p,key,true)).toBeUndefined();
      if(!p.hotspots.some(h=>h.id===key))expect(viewName(p)).toContain('近观');
      else expect(camera).toBe(p.interiorCamera);
    }
  });
  it('keeps four close-ups outside unfurnished walls',()=>{
    for(const p of places.filter(p=>['daoxiangcun','luxuean','tubishanzhuang','aojingxiguan'].includes(p.id))){
      expect(roomAt(p,p.id+'-study',false)?.position[2]).toBeGreaterThan(5);
    }
  });
});
