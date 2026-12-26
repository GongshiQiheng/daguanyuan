import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {firstGarden,gardenAccents,wholeGarden,limitBackground} from '../src/loading/arrival';
import plan from '../reports/acceptance/garden-streaming/overview.json';
import manifest from '../public/scene-manifest.json';

const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
type Primitive={extensions:{KHR_draco_mesh_compression:{bufferView:number}};material:number};
function blocks(path:string){
 const b=readFileSync('public/'+path),size=b.readUInt32LE(12);
 const d=JSON.parse(b.subarray(20,20+size).toString());
 const pieces=d.meshes.flatMap((mesh:{primitives:Primitive[]})=>mesh.primitives.map(p=>{
  const view=d.bufferViews[p.extensions.KHR_draco_mesh_compression.bufferView];
  const start=28+size+(view.byteOffset??0);
  return [sha(b.subarray(start,start+view.byteLength)),d.materials[p.material]];
 }));
 return {sha:sha(b),pieces,nodes:d.nodes.map((n:{mesh?:number})=>({...n,mesh:undefined}))};
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();vi.resetModules()});
describe('progressive garden',()=>{
 it('ships every original Draco block once with unchanged material and transforms',()=>{
  const source=blocks(wholeGarden),shell=blocks(firstGarden),accents=blocks(gardenAccents);
  expect([source.sha,shell.sha,accents.sha]).toEqual([plan.sourceSha256,plan.parts.shell.sha256,plan.parts.accents.sha256]);
  expect(shell.nodes).toEqual(source.nodes);
  expect(accents.nodes).toEqual(source.nodes);
  expect([...shell.pieces,...accents.pieces].sort()).toEqual(source.pieces.sort());
  expect(plan.parts.shell.places).toEqual(manifest.places.map(p=>p.id).sort());
  expect(plan.parts.shell.brotliBytes).toBeLessThan(plan.sourceBrotliBytes*.4);
  expect(plan.parts.shell.brotliBytes+plan.parts.accents.brotliBytes).toBeLessThan(plan.sourceBrotliBytes*1.01);
 });
 it('defers expensive tree upgrades only on constrained links',()=>{
  expect(limitBackground({effectiveType:'4g',downlink:5})).toBe(false);
  for(const hint of [{effectiveType:'3g'},{saveData:true},{downlink:1.5}])expect(limitBackground(hint)).toBe(true);
 });
 it.each([true,false])('hints the four entry maps only once unless data saving is on (%s)',async saveData=>{
  const d=await import('../src/loading/assetDelivery');
  vi.spyOn(d,'cachedAssetAvailable').mockResolvedValue(false);
  vi.spyOn(d,'versionAsset').mockImplementation(path=>path+'?v=content');
  const a=await import('../src/loading/arrival');
  const hints:HTMLLinkElement[]=[];
  vi.stubGlobal('navigator',{connection:{saveData}});
  vi.stubGlobal('document',{createElement:()=>({}),head:{append:(node:HTMLLinkElement)=>hints.push(node)}});
  await Promise.all([a.selectOverview(),a.selectOverview()]);
  expect(hints).toHaveLength(saveData?0:4);
  expect(new Set(hints.map(h=>h.href)).size).toBe(hints.length);
  for(const hint of hints){
   expect(hint).toMatchObject({rel:'preload',as:'image',crossOrigin:'anonymous',fetchPriority:'low'});
   expect(hint.href).toMatch(/\.webp\?v=content$/);
  }
 });
 it.each([true,false])('reuses an intact previous installation if available (%s)', async hit=>{
  const d=await import('../src/loading/assetDelivery');
  const has=vi.spyOn(d,'cachedAssetAvailable').mockResolvedValue(hit);
  const a=await import('../src/loading/arrival');
  const chosen=await a.selectOverview();
  expect(chosen).toBe(hit?wholeGarden:firstGarden);
  expect(await a.selectOverview()).toBe(chosen);
  expect(has).toHaveBeenCalledExactlyOnceWith(wholeGarden);
 });
});
