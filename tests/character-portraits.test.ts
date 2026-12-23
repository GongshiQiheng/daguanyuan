import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it,vi} from 'vitest';
import SimulationStage from '../src/panels/SimulationStage';
import {agentIds} from '../src/simulation/types';

vi.mock('../src/state/store',()=>({useGarden:()=>({manifest:{places:[]}})}));
vi.mock('../src/dreams/store',()=>({useDreams:()=>false}));
vi.mock('../src/simulation/store',()=>({useSimulation:()=>({
  open:true,preview:{minutes:540,events:[],agents:Object.fromEntries(agentIds.map(id=>[id,{name:id,alive:true}]))},
})}));

it('uses the production immutable image URLs for the simulation roster',()=>{
  const origin='https://garden.test';
  vi.stubGlobal('location',{href:origin+'/'});
  try{
    const markup=renderToStaticMarkup(createElement(SimulationStage));
    const urls=[...markup.matchAll(/<img [^>]*src="([^"]+)"/g)].map(match=>match[1]);
    const index=JSON.parse(readFileSync('public/asset-index.json','utf8'));
    expect(urls).toHaveLength(agentIds.length);
    for(const id of agentIds){
      const path='models/characters-stream/portraits/'+id+'.webp';
      const hash=createHash('sha256').update(readFileSync('public/'+path)).digest('hex');
      expect(index.entries[path].sha256).toBe(hash);
      expect(urls).toContain(origin+'/'+path+'?v='+hash.slice(0,20));
    }
  }finally{vi.unstubAllGlobals()}
});
