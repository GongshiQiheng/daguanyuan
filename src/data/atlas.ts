import type {OpeningManifest} from './planting';

// The map follows the stage layout. Only the labels move to make room for
// neighbouring buildings. The lake, paths, bridges and anchors keep their coordinates.
export const atlasLabels:Record<string,[number,number]>={
  longcuian:[-124,-131],luxuean:[-59,-101],tubishanzhuang:[14,-134],
  aojingxiguan:[95,-109],ouxiangxie:[93,-59],qiushuangzhai:[108,43],
  qujingtongyou:[-29,99],daguanyuan_gate:[3,143],dicuiting:[-23,53],
};

/** The paper atlas has always drawn every ninth placement in file order. */
export function atlasPines(m:OpeningManifest):[number,number][]{
  return m.plantingIndex?.atlas??(m.sunwenPlanting??[]).filter((_,i)=>i%9===0)
    .slice(0,310).map(({position:[x,,z]})=>[x,z]);
}
