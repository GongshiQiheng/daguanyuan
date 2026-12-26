import {describe,expect,it} from 'vitest';
import {gardenTap} from '../src/scene/gardenPointer';

const point=(x=12,y=11,id=1,primary=true,button=0)=>({
 clientX:x,clientY:y,pointerId:id,isPrimary:primary,button,
} as PointerEvent);

describe('picking the garden',()=>{
 it('keeps a tap within five CSS pixels and consumes it only once',()=>{
  const tap=gardenTap();
  tap.down(point());
  tap.move(point(15,15));
  expect(tap.commit(point(15,15))).toBe(true);
  expect(tap.commit(point())).toBe(false);
  tap.down(point());
  expect(tap.commit({clientX:12,clientY:11} as MouseEvent)).toBe(true);
 });
 it('does not turn the end of an orbit, pinch or cancel into a pick',()=>{
  const tap=gardenTap();
  tap.down(point());tap.move(point(18,11));tap.move(point());
  expect(tap.commit(point())).toBe(false);
  tap.down(point());tap.down(point(22,34,2,false));
  expect(tap.commit(point())).toBe(false);
  tap.down(point());tap.cancel();
  expect(tap.commit(point())).toBe(false);
  tap.down(point(12,11,1,true,2));
  expect(tap.commit(point())).toBe(false);
 });
 it('checks release position and pointer even when no move arrived',()=>{
  const tap=gardenTap();
  tap.down(point());
  expect(tap.commit(point(50,50))).toBe(false);
  tap.down(point());
  expect(tap.commit(point(12,11,2))).toBe(false);
  tap.down(point(12,11,3));
  expect(tap.commit(point(12,11,0))).toBe(true);
 });
});
