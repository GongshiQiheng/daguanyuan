import {Box3,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {chestTipping,clothLanding} from '../src/repertory/chestMotion';
import {fallingSilk} from '../src/repertory/fallingSilk';

describe('chapter 74 · three folded garments',()=>{
  const silk=fallingSilk(),p=silk.geometry.getAttribute('position');
  const count=p.count/3;
  const point=new Vector3(),origin=new Vector3(0,.37,.712),shift=origin.clone(),axis=new Vector3(1,0,0);
  const bounds=[new Box3(),new Box3(),new Box3()];
  function sample(t:number){
    silk.update(t);
    const {angle,lift,depth}=chestTipping(t);
    shift.copy(origin);shift.y+=lift;shift.z+=depth;
    for(let i=0;i<3;i++){
      const box=bounds[i].makeEmpty();
      for(let j=i*count;j<(i+1)*count;j++){
        box.expandByPoint(point.fromBufferAttribute(p,j));
        // Invert the moving case. The plinth and four cedar walls have
        // an inner well 948 × 444 mm. Never exit through a side or base.
        if(t>=.526)continue;
        point.sub(shift).applyAxisAngle(axis,-angle).add(origin);
        const x=Math.abs(point.x),z=Math.abs(point.z-.712);
        if(point.y<.547&&x<.546&&z<.288&&point.y>.012&&
            (x>.474||z>.222||point.y<.228))throw Error('Garment '+i+' in the cedar at '+t);
      }
    }
    return bounds;
  }

  it('leaves through the opening, with no intersecting parcels, airborne cuts or buried hems',()=>{
    for(let j=0;j<=180;j++){
      const t=j/180;
      const [a,b,c]=sample(t);
      expect(a.intersectsBox(b)||a.intersectsBox(c)||b.intersectsBox(c)).toBe(false);
      for(const [i,box] of bounds.entries()){
        if(t<clothLanding(i))expect(box.min.y).toBeGreaterThan(.009);
        else expect(box.min.y).toBeCloseTo(.009,5);
      }
    }
  });
  it.each([0,1,2])('opens out fold %i at its own cue',i=>{
    const width=sample(0)[i].getSize(point).x;
    expect(sample(clothLanding(i)-.002)[i].min.y).toBeGreaterThan(.019);
    expect(sample(clothLanding(i))[i].min.y).toBeCloseTo(.009,5);
    expect(sample(1)[i].getSize(point).x).toBeGreaterThan(width*1.65);
    expect(sample(1)[i].getSize(point).y).toBeLessThan(.09);
  });
  it('can replay a tumbling fold exactly after a backward seek',()=>{
    silk.update(.523);
    const image=p.array.slice(),shade=silk.shade.getAttribute('position').array.slice();
    silk.update(.97);silk.update(.41);silk.update(.523);
    expect(p.array).toEqual(image);
    expect(silk.shade.getAttribute('position').array).toEqual(shade);
    silk.dispose();
  });
});
