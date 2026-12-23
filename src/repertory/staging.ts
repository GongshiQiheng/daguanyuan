import type {StageScene} from './saved';

export type XYZ = [number, number, number];
export type Lens = 'director' | 'wide' | 'portrait';
export type Frame = {eye: XYZ; aim: XYZ; fov: number};
export const mix = (a: number, b: number, t: number) => a + (b-a)*t;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (t: number, start = 0, end = 1) => {
  const x = clamp((t-start)/(end-start));
  return x*x*(3-2*x);
};
export const between = (v: number, start: number, end: number, edge = .13) =>
  ease(v, start, start+edge) * (1-ease(v, end-edge, end));

export type PoseMark = {x: number; z: number; yaw: number; stride: number; look: number; nod: number};
export const forward = (x: number, z: number, yaw: number, stride = 0, look = 0, nod = 0): PoseMark => ({x, z, yaw, stride, look, nod});

export const sceneCode = (scene: Pick<StageScene,'id'>) => scene.id.split('.').slice(1).join('.');
export const compose = (eye: XYZ, aim: XYZ, fov = 34):Frame => ({eye,aim,fov});

/** A costume is tied to a performed moment. A saved episode always keeps its
 * own current cast. The three-digit public chapter code never matches it. */
export function costume(scene:Pick<StageScene,'id'|'chapter'>,beatId:string,id:string) {
  const code=sceneCode(scene);
  if(scene.id.startsWith('saved.'))return id;
  if(id==='baoqin'&&['050.snow-hill','050.quick-verse','050.brazier'].includes(code))return 'baoqin-winter';
  if(id==='daiyu'&&code==='049.snow-gathering')return 'daiyu-winter';
  if(id==='xiangyun'&&['049.revisit','050.quick-verse','050.plum','050.brazier'].includes(code))return 'xiangyun-winter';
  if(id==='baochai'&&code==='050.snow-poem')return 'baochai-winter';
  if(code==='065.ceremony'&&(id==='jialian'||id==='youerjie'))return id+'-ceremony';
  if(code==='120.revisit'&&id==='baoyu')return 'baoyu-snow';
  if(code==='103.revisit'&&id==='zhenshiyin')return 'zhenshiyin-dao';
  if(scene.chapter===3||code==='007.revisit'){
    if(id==='daiyu')return 'daiyu-early';
    if(id==='baoyu')return beatId==='crown'?'baoyu-formal':'baoyu-home';
  }
  if(id==='xiangling'&&code==='007.forgotten')return 'xiangling-early';
  if(id==='baoyu'&&code==='007.school')return 'baoyu-formal';
  return id;
}
export function eyeHeight(key:string) {
  return ({'daiyu-early':1.162,'baoyu-formal':1.243,'baoyu-home':1.243,'xiangling-early':1.295,'baoyu-snow':1.546,'zhenshiyin-dao':1.557,
    // Resting portrait anchors measured on the streamed rigs. The live
    // camera follows the joint, including costumes, crouches and bows.
    qiaojie:.90,jialan:1.021,jiajun:1.083,xueyan:1.151,jiahui:1.253,qinzhong:1.269,
    xichun:1.29,jinrong:1.296,zhuier:1.297,lingguan:1.299,mingyan:1.322,jiahuan:1.322,
    liulaolao:1.326,xuepan:1.58,shuirong:1.58,liuxianglian:1.589,jiayucun:1.597,
    'baoqin-winter':1.413,'daiyu-winter':1.441,'xiangyun-winter':1.467,'baochai-winter':1.487} as Record<string,number>)[key]??1.456;
}
