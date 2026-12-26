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
