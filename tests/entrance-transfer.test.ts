import {readFileSync} from 'node:fs';
import {openingPages} from '../scripts/gardenArrival';
import places from '../data/canon/places.json';
import type {Manifest} from '../src/data/types';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {afterFirstPanel,closeBook,firstPanel,openRouteFragment,showBook,useVisit} from '../src/journey/visit';
import {closeReplay,revisit,useReplay} from '../src/repertory/navigation';
import {useGarden} from '../src/state/store';
import {firstAt,volumes} from '../src/journey/volumes';

const shelf=useVisit.getState(),garden=useGarden.getState();
afterEach(()=>{
  closeReplay();
  useVisit.setState(shelf,true);
  useGarden.setState(garden,true);
});

describe('first website transfer follows the chosen destination',()=>{
  it('only classifies valid public routes and does not navigate while preloading',()=>{
    for(const v of volumes){
      const chapter=firstAt(v.steps[0]).chapter;
      expect(firstPanel('#journey='+v.id,chapter)).toBe('book');
      expect(firstPanel('#journey='+v.id,chapter-1)).toBeUndefined();
    }
    for(const route of ['#entry-map','#entry-book'])expect(firstPanel(route,1)).toBe('book');
    for(const route of ['', '#sight=dicuiting','#if=reply&mode=live','#journey=unknown','#entry-book&chapter=80','#revisit=invalid'])expect(firstPanel(route,null)).toBeUndefined();
    expect(firstPanel('#if=reply',25)).toBeUndefined();
    for(const limit of [26,33,34,null])expect(firstPanel('#if=reply',limit)).toBe('replay');
    expect(firstPanel('#revisit=original80.026.closed-door&beat=call-1',null)).toBe('replay');
    expect(useVisit.getState()).toBe(shelf);
    expect(useReplay.getState().request).toBeNull();
  });
  it('offers each volume and mapped place before the runtime, with the same destinations',()=>{
    const manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8')) as Manifest;
    const html=openingPages(manifest);
    const links=[...html.matchAll(/<a id="([^"]+)" href="#\1"/g)].map(hit=>hit[1]);
    expect(links).toEqual([...volumes.map(v=>'journey='+v.id),...places.map(p=>'atlas='+p.id)]);
    expect(html).not.toMatch(/<script|\bundefined\b|NaN|https?:/i);
    expect(Buffer.byteLength(html)).toBeLessThan(8000);
    for(const {id,name} of places){
      expect(html).toContain('>'+name+'</a>');
      expect(firstPanel('#atlas='+id,0)).toBe('book');
      expect(openRouteFragment('#atlas='+id)).toBe(true);
      expect(useVisit.getState()).toMatchObject({mapPlace:id,tab:'map'});
      expect(useVisit.getState().ledger).toBe(shelf.ledger);
      expect(useGarden.getState()).toBe(garden);
    }
    closeBook();
    expect(useVisit.getState().mapPlace).toBeUndefined();
    for(const id of ['','unknown','../reading.html','dicuiting&see=1','__proto__','daguanyuan_gate+']){
      expect(firstPanel('#atlas='+id,null)).toBeUndefined();
      expect(openRouteFragment('#atlas='+id)).toBe(false);
    }
    expect(useVisit.getState().opened).toBeUndefined();
  });
  it('clears a destination when switching from the preview to a volume',()=>{
    openRouteFragment('#atlas=dicuiting');
    expect(useVisit.getState().mapPlace).toBe('dicuiting');
    openRouteFragment('#journey=threshold');
    expect(useVisit.getState().opened).toBe('threshold');
    expect(useVisit.getState().mapPlace).toBeUndefined();
  });
  it('waits for initial fragment handling and intervening switches between book and replay',async()=>{
    const enter=vi.fn();
    const stop=afterFirstPanel(enter);
    expect(openRouteFragment('#journey=threshold')).toBe(true);
    await Promise.resolve();
    expect(enter).not.toHaveBeenCalled();
    // A trial can return to an open book.
    revisit({reply:true});
    await Promise.resolve();
    closeReplay();
    await Promise.resolve();
    expect(enter).not.toHaveBeenCalled();
    // Or the reader may replace the book with the next panel at once.
    closeBook();
    revisit({library:true});
    await Promise.resolve();
    expect(enter).not.toHaveBeenCalled();
    closeReplay();
    showBook();
    await Promise.resolve();
    expect(enter).not.toHaveBeenCalled();
    closeBook();
    await Promise.resolve();
    expect(enter).toHaveBeenCalledTimes(1);
    showBook();
    closeBook();
    await Promise.resolve();
    expect(enter).toHaveBeenCalledTimes(1);
    stop();
  });
  it('releases an unhandled entry and cancels a pending check on unmount',async()=>{
    const cancelled=vi.fn(),enter=vi.fn();
    afterFirstPanel(cancelled)();
    afterFirstPanel(enter);
    useGarden.setState({spoilerLimit:16});
    expect(openRouteFragment('#journey=inscription')).toBe(false);
    await Promise.resolve();
    expect(enter).toHaveBeenCalledOnce();
    expect(cancelled).not.toHaveBeenCalled();
  });
});
