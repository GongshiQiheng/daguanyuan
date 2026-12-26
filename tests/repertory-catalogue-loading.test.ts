import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it,vi} from 'vitest';
import type {Repertory} from '../src/repertory/data';

// Fail on a runtime import, including an indirect one. Type-only imports
// are fine. Either catalogue must work without mounting a renderer.
vi.mock('../src/repertory/director',()=>{throw Error('Choreography loaded while browsing')});
vi.mock('../src/repertory/sound',()=>{throw Error('Stage sound loaded while browsing')});
vi.mock('three',()=>{throw Error('WebGL loaded while browsing')});

it('opens the directory and finds a staged costume without the actor or sound engine',async()=>{
  const {default:Dialog}=await import('../src/repertory/RepertoryDialog');
  const {default:Library}=await import('../src/repertory/Library');
  const {wardrobe}=await import('../src/repertory/wardrobe');
  const {stagePlan}=await import('../src/repertory/stagePlan');
  const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
  const actors=new Set(data.characters.filter(p=>p.modelId).map(p=>p.id));
  expect(Dialog).toBeTypeOf('function');
  const stop=()=>{throw Error('Unexpected navigation')};
  for(const compact of [false,true]){
    const looks=wardrobe(data,'baoyu',compact);
    expect(looks.length).toBeGreaterThan(1);
    for(const {scene,index} of looks){
      const plan=stagePlan(scene,scene.beats[index],actors,compact);
      expect(plan?.visible.some(a=>a.id==='baoyu')).toBe(true);
    }
    const html=renderToStaticMarkup(createElement(Library,{data,current:looks[0].scene,compact,
      shelf:{view:'people',personId:'baoyu'},dismiss:stop,choose:stop,open:stop,follow:stop}));
    expect(html).toContain('宝玉');
    expect(html).not.toContain('<canvas');
  }
});
