import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {packCanon} from '../scripts/canonBundle';
import delivery from '../config/runtime-delivery.json';

const {descriptor,source}=packCanon(process.cwd(),delivery.entries);
const read=(path:string)=>JSON.parse(readFileSync('public/'+path,'utf8'));
const documents={
  places:read('data/places.json'),characters:read('data/characters.json'),
  events:read('data/events.json'),sources:read('data/sources.json'),
  routes:read('data/routes.json'),relations:read('data/relations.json'),
  editionCatalog:read('data/editionCatalog.json'),manifest:read('scene-manifest.json'),
};

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('opening garden documents',()=>{
  it('packs the exact eight published inputs, with a content-addressed URL and decoded size',()=>{
    expect(JSON.parse(source.toString())).toEqual(documents);
    const sha256=createHash('sha256').update(source).digest('hex');
    expect(descriptor).toEqual({path:'assets/garden-data-'+sha256.slice(0,20)+'.json',bytes:source.length,sha256});
  });

  it('rejects an unindexed scene or altered public document',()=>{
    const index={...delivery.entries};
    Reflect.deleteProperty(index,'scene-manifest.json');
    expect(()=>packCanon(process.cwd(),index)).toThrow('scene-manifest.json');
    const key='data/events.json';
    expect(()=>packCanon(process.cwd(),{...delivery.entries,[key]:{...index[key],sha256:'stale'}})).toThrow(key);
  });

  it('keeps the eight separate reads in development',async()=>{
    const network=vi.fn(async(url:string)=>Response.json(read(new URL(url,'https://garden.test').pathname.slice(1))));
    vi.stubGlobal('fetch',network);
    const {LocalCanonProvider}=await import('../src/providers/LocalCanonProvider');
    expect(await new LocalCanonProvider().load()).toEqual(documents);
    expect(network).toHaveBeenCalledTimes(8);
  });

  it('routes just one production read through the integrity-checked loader',async()=>{
    const network=vi.fn(async(_request:Request)=>new Response(source.toString()));
    const browser={fetch:network};
    vi.stubGlobal('__GARDEN_CANON_BUNDLE__',descriptor);
    vi.stubGlobal('window',browser);
    vi.stubGlobal('location',new URL('https://garden.test/'));
    vi.stubGlobal('navigator',{});
    const {installAssetDelivery,isManagedAsset}=await import('../src/loading/assetDelivery');
    installAssetDelivery();
    vi.stubGlobal('fetch',browser.fetch);
    expect(isManagedAsset('/'+descriptor.path)).toBe(true);
    const {LocalCanonProvider}=await import('../src/providers/LocalCanonProvider');
    expect(await new LocalCanonProvider().load()).toEqual(documents);
    expect(network).toHaveBeenCalledTimes(1);
    expect(new URL(network.mock.calls[0][0].url).pathname).toBe('/'+descriptor.path);
    const controller=new AbortController();
    controller.abort('left');
    await expect(new LocalCanonProvider().load(controller.signal)).rejects.toBe('left');
    expect(network).toHaveBeenCalledTimes(1);
  });

  it.each(['3g','4g'])('consumes the preloaded book with all decoder slots busy and no persistent cache (%s)',async effectiveType=>{
    let unblock!:()=>void;
    const wait=new Promise<void>(resolve=>{unblock=resolve;});
    const network=vi.fn(async(request:Request)=>{
      const path=new URL(request.url).pathname.slice(1);
      if(path===descriptor.path)return new Response(source.toString());
      await wait;
      return new Response(new Uint8Array(readFileSync('public/'+path)));
    });
    const browser={fetch:network};
    vi.stubGlobal('__GARDEN_CANON_BUNDLE__',descriptor);
    vi.stubGlobal('window',browser);
    vi.stubGlobal('location',new URL('https://garden.test/'));
    vi.stubGlobal('navigator',{connection:{effectiveType}});
    vi.stubGlobal('caches',undefined);
    const {installAssetDelivery,primeGarden}=await import('../src/loading/assetDelivery');
    const {LocalCanonProvider}=await import('../src/providers/LocalCanonProvider');
    installAssetDelivery();
    vi.stubGlobal('fetch',browser.fetch);
    const paths=['models/overview-shell-fast.glb','draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js'];
    primeGarden(paths[0]);
    const models=paths.map(path=>window.fetch('/'+path));
    let opened=false;
    const book=new LocalCanonProvider().load().then(data=>{opened=true;return data;});
    try{
      await vi.waitFor(()=>expect(opened).toBe(true));
      expect(await book).toEqual(documents);
      expect(network).toHaveBeenCalledTimes(4);
    }finally{
      unblock();
      await Promise.all([...models,book]);
    }
  });

  it('continues to validate the event and edition schemas after bundling',async()=>{
    vi.stubGlobal('__GARDEN_CANON_BUNDLE__',descriptor);
    const {LocalCanonProvider}=await import('../src/providers/LocalCanonProvider');
    for(const change of [{events:[{}]},{editionCatalog:{}}]){
      vi.stubGlobal('fetch',async()=>Response.json({...documents,...change}));
      await expect(new LocalCanonProvider().load()).rejects.toThrow();
    }
  });
});
