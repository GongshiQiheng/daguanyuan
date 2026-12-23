import {beforeEach,expect,it,vi} from 'vitest';

const fetchJson=vi.hoisted(()=>vi.fn());
vi.mock('../src/providers/fetchJson',()=>({fetchJson}));
const book={version:1,reviewStatus:'source_checked',sourceEdition:'wikisource-collated'};
beforeEach(()=>{vi.resetModules();fetchJson.mockReset()});

it('shares a court opening with the panel and keeps the other reader alive',async()=>{
 const {fetchRepertory}=await import('../src/repertory/catalogue');
 let finish!:(value:unknown)=>void;
 fetchJson.mockReturnValueOnce(new Promise(resolve=>{finish=resolve}));
 const entry=new AbortController();
 const first=fetchRepertory(entry.signal),second=fetchRepertory(new AbortController().signal);
 entry.abort();
 await expect(first).rejects.toMatchObject({name:'AbortError'});
 expect(fetchJson.mock.calls[0][1].aborted).toBe(false);
 finish(book);
 expect(await second).toBe(book);
 expect(await fetchRepertory()).toBe(book);
 expect(fetchJson).toHaveBeenCalledTimes(1);
});

it('cancels abandoned work without letting a late response replace the new catalogue',async()=>{
 const {fetchRepertory}=await import('../src/repertory/catalogue');
 let finish!:(value:unknown)=>void;
 fetchJson.mockReturnValueOnce(new Promise(resolve=>{finish=resolve})).mockResolvedValueOnce(book);
 const entry=new AbortController();
 const first=fetchRepertory(entry.signal);
 entry.abort();
 await expect(first).rejects.toMatchObject({name:'AbortError'});
 expect(fetchJson.mock.calls[0][1].aborted).toBe(true);
 expect(await fetchRepertory()).toBe(book);
 finish({...book});
 await Promise.resolve();
 expect(await fetchRepertory()).toBe(book);
});

it('rejects invalid reviews for all readers and permits a clean retry',async()=>{
 const {fetchRepertory}=await import('../src/repertory/catalogue');
 fetchJson.mockResolvedValueOnce({...book,reviewStatus:'pending'}).mockResolvedValueOnce(book);
 const results=await Promise.allSettled([fetchRepertory(),fetchRepertory()]);
 expect(results.map(r=>r.status)).toEqual(['rejected','rejected']);
 expect(await fetchRepertory()).toBe(book);
 expect(fetchJson).toHaveBeenCalledTimes(2);
});
