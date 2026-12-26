// Staged photography in Three world space, metres along each walking line.
// Each suggested light and season follows the linked performance.
// End stations round down to stay on the line even before cursor clamping.
type SightTarget={
  distance:number;
  aim:[number,number,number];
  radius:number;
  season:'spring'|'summer'|'autumn'|'winter';
  night:boolean;
};

export const sightTargets:Record<string,SightTarget>={
  daguanyuan_gate: {distance:4.65, aim:[1.952,2.588,142.2], radius:1.7, season:'winter', night:true},
  qujingtongyou:   {distance:4.9, aim:[-3.33,2.12,110.35], radius:1.4, season:'spring', night:false},
  daguanlou:       {distance:12.2, aim:[0,10.65,5.25], radius:2, season:'autumn', night:false},
  longcuian:       {distance:19.4317, aim:[-114.855,3.32,-120.39], radius:1.25, season:'autumn', night:false},
  xiaoxiangguan:   {distance:21.8187, aim:[-102.78,1.91,53.13], radius:1.4, season:'autumn', night:false},
  yihongyuan:      {distance:29.8482, aim:[101.38,2.72,90.64], radius:1.35, season:'autumn', night:false},
  qiushuangzhai:   {distance:21.2071, aim:[107.64,1.69,33.5], radius:1.22, season:'autumn', night:false},
  hengwuyuan:      {distance:11.5, aim:[-102.13,1.034,-52.655], radius:1.2, season:'autumn', night:true},
  daoxiangcun:     {distance:6.34, aim:[-104.33,3.715,-2.525], radius:1.4, season:'winter', night:false},
  nuanxiangwu:     {distance:18.45, aim:[116.62,1.813,-12.65], radius:1.2, season:'autumn', night:false},
  aojingxiguan:    {distance:19.3816, aim:[59.1,1.16,-94.05], radius:1.3, season:'autumn', night:true},
  tubishanzhuang:  {distance:17.31, aim:[24.25,13.53,-117.445], radius:1.35, season:'autumn', night:true},
  ouxiangxie:      {distance:7.85, aim:[81.22,2.09,-60.37], radius:1.25, season:'autumn', night:false},
  dicuiting:       {distance:17.2449, aim:[-32.75,2.04,58.85], radius:1.2, season:'spring', night:false},
  luxuean:         {distance:21.502, aim:[-66.9,1.68,-113.34], radius:1.2, season:'winter', night:false},
};
