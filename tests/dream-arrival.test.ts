import {afterEach,expect,it,vi} from 'vitest';

const local=vi.hoisted(()=>vi.fn(async()=>false));
vi.mock('../src/dreams/albumStorage',()=>({hasLocalPaintings:local}));
const key='daguanyuan.dream-owner.v1';
async function setup(legacy=false,jobs:unknown[]=[]){
  const values=new Map<string,string>();
  if(legacy)values.set(key,'a'.repeat(64));
  vi.stubGlobal('localStorage',{
    getItem:(k:string)=>values.get(k)??null,
    setItem:(k:string,v:string)=>values.set(k,v),
  });
  const request=vi.fn(async(_path:string,_options:RequestInit)=>Response.json({jobs}));
  vi.stubGlobal('fetch',request);
  const identity=await import('../src/dreams/identity');
  const check=()=>identity.needsDreamResume(new AbortController().signal);
  return {...identity,values,request,check};
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();local.mockReset();});

it('never probes the vault or the network on a new visit or an empty modern simulation',async()=>{
  const {owner,values,request,check}=await setup();
  expect(await check()).toBe(false);
  expect(values.size).toBe(0);
  owner();
  expect(await check()).toBe(false);
  expect(local).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

it('checks an old empty identity once without opening the studio',async()=>{
  const {request,check}=await setup(true);
  expect(await check()).toBe(false);
  expect(await check()).toBe(false);
  expect(local).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledOnce();
  const [path,options]=request.mock.calls[0];
  expect(path).toBe('/api/dreams/jobs');
  expect(options.headers).toEqual({'X-Dream-Album':'a'.repeat(64)});
  expect(options.method??'GET').toBe('GET');
});

it('restores old local paintings and newly submitted jobs without a probe',async()=>{
  const {check,noteDreamActivity,request}=await setup(true);
  local.mockResolvedValueOnce(true);
  expect(await check()).toBe(true);
  expect(await check()).toBe(true);
  noteDreamActivity(false);
  expect(await check()).toBe(false);
  noteDreamActivity(true);
  expect(await check()).toBe(true);
  expect(local).toHaveBeenCalledOnce();
  expect(request).not.toHaveBeenCalled();
});

it('finds a legacy server-only task, without converting cancellation or probe errors into empty albums',async()=>{
  const {check,needsDreamResume,request}=await setup(true,[{status:'painting'}]);
  const stop=new AbortController();
  stop.abort();
  expect(await needsDreamResume(stop.signal)).toBe(false);
  request.mockResolvedValueOnce(new Response('',{status:503}));
  expect(await check()).toBe(false);
  expect(await check()).toBe(true);
  expect(await check()).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});
