import {afterEach,expect,it,vi} from 'vitest';
import plates from '../public/art/manifest.json';
import {visibleArt} from '../src/panels/ReferenceExperience';
import {hasDreamAlbum} from '../src/dreams/store';

afterEach(()=>vi.unstubAllGlobals());
it('holds back a shared illustration until all its chapters are open',()=>{
  const pairs=plates.filter(a=>a.chapters.length>1);
  expect(pairs.length).toBeGreaterThan(0);
  for(const image of pairs){
    const last=Math.max(...image.chapters);
    expect(visibleArt(image,null)).toBe(true);
    expect(visibleArt(image,last-1)).toBe(false);
    expect(visibleArt(image,last)).toBe(true);
  }
});
it('recognises a returning album without allocating an identity for a new reader',()=>{
  const getItem=vi.fn(),setItem=vi.fn();
  vi.stubGlobal('localStorage',{getItem,setItem});
  for(const value of [null,'','not-an-album']){
    getItem.mockReturnValue(value);
    expect(hasDreamAlbum()).toBe(false);
  }
  getItem.mockReturnValue('a'.repeat(64));
  expect(hasDreamAlbum()).toBe(true);
  getItem.mockImplementation(()=>{throw Error('Unavailable storage')});
  expect(hasDreamAlbum()).toBe(false);
  expect(setItem).not.toHaveBeenCalled();
});
