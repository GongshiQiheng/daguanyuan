import {Cache, Texture, type Object3D, type Source} from 'three';
import type {GLTFLoader, GLTFParser} from 'three-stdlib';
import {throwIfAborted} from './abort';

// A decoded image belongs to the loaders using the same LoadingManager and
// cancellation generation. A retry after manager.abort() gets a fresh pool.
type ImageEntry = {readers:number; image:Promise<Texture>; ready?:Texture};
const pools = new WeakMap<AbortSignal, Map<string, ImageEntry>>();

function acquire(signal:AbortSignal,key:string,start:()=>Promise<Texture>) {
  let pool=pools.get(signal);
  if(!pool)pools.set(signal,pool=new Map());
  let entry=pool.get(key);
  if(!entry){
    // The first GLTF image loader owns the real request, progress notifications,
    // URL handling and abort signal. A rejected promise must never poison retry.
    entry={readers:0,image:start()};
    pool.set(key,entry);
    const started=entry;
    void started.image.then(texture=>{started.ready=texture},()=>{
      if(pool.get(key)===started)pool.delete(key);
    });
  }
  const current=entry;
  current.readers++;
  return {
    image:current.image,
    release(){
      if(--current.readers)return;
      if(pool.get(key)===current)pool.delete(key);
      // A different material or mesh can fail while this decode is in flight.
      // Wait for the image even if the parser has already rejected.
      const close=(texture:Texture)=>{
        if(!Cache.enabled)texture.image?.close?.();
      };
      if(current.ready)close(current.ready);
      else void current.image.then(close,()=>{});
    },
  };
}

/** Only content-addressed images from the caller's directory are eligible.
 * Each scene owns its leases until all its renderer-local handles are gone. */
export function imageLeases(eligible:RegExp) {
  const owners=new WeakMap<Object3D,()=>void>();
  return {
    share(parser:GLTFParser,path=parser.options.path){
      const {requestHeader,crossOrigin}=parser.options;
      if(Cache.enabled||Object.keys(requestHeader).length||crossOrigin!=='anonymous')return;
      return share(parser,path,eligible,owners);
    },
    release(scene:Object3D){
      const release=owners.get(scene);
      owners.delete(scene);
      release?.();
    },
  };
}

function share(parser:GLTFParser,path:string,eligible:RegExp,owners:WeakMap<Object3D,()=>void>) {
  const {manager}=parser.options;
  const signal=manager.abortController.signal;
  const leases=new Map<string,ReturnType<typeof acquire>>();
  const sources=new Map<Source,Source>();
  const images='isImageBitmapLoader' in parser.textureLoader?new WeakSet<object>():undefined;
  const read=parser.loadImageSource.bind(parser);
  let released=false;
  function release(){
    released=true;
    for(const lease of leases.values())lease.release();
    leases.clear();
    sources.clear();
  }

  parser.loadImageSource=async(index,loader)=>{
    const image=parser.json.images[index];
    if(loader!==parser.textureLoader||!eligible.test(image.uri))return read(index,loader);
    if(released)throw new Error('贴图已释放');
    throwIfAborted(signal);
    const key=('isImageBitmapLoader' in loader?'bitmap:':'image:')+path+image.uri;
    let lease=leases.get(key);
    if(!lease){
      lease=acquire(signal,key,()=>read(index,loader));
      leases.set(key,lease);
    }
    const seed=await lease.image;
    if(released)throw new Error('贴图已释放');
    images?.add(seed.image);
    // GLTFLoader applies each sampler, UV transform, name and colour space
    // to its own Texture. Texture.clone() also increments Source.version;
    // defer sharing that Source until all transform clones have been made.
    const view=new Texture(seed.image);
    view.userData={...image.extras,mimeType:image.mimeType??seed.userData.mimeType};
    view.needsUpdate=true;
    sources.set(view.source,seed.source);
    return view;
  };

  const parse=parser.parse.bind(parser);
  parser.parse=(done,fail)=>{
    try{
      parse(result=>{
        // createImageBitmap can outlive the fetch signal. Never hand the
        // result of an aborted generation to a new scene.
        throwIfAborted(signal);
        const bind=(value:unknown)=>{
          if(!(value instanceof Texture))return;
          const shared=sources.get(value.source);
          if(shared)value.source=shared;
        };
        // Some secondary UV channel clones only appear on the final material.
        for(const item of parser.associations.keys()){
          if('isMaterial' in item)Object.values(item).forEach(bind);
          else bind(item);
        }
        sources.clear();
        if(leases.size)owners.set(result.scene,release);
        done(result);
      },error=>{release();fail?.(error)});
    }catch(error){release();throw error}
  };
  // A court may contain private bitmaps too. Don't let their closer take
  // ownership of a shared decode, including during an interrupted parse.
  return (image:object)=>images?.has(image);
}

/** A suspended model may never reach a React effect. Follow each exact Drei
 * load until the scene cache accepts ownership or its reservation is cleared.
 * A late result from a previous generation must not retire its replacement. */
export class ImageLoads {
  private pending=new Map<string,{scene?:Object3D}>();
  private tracked=new WeakSet<GLTFLoader>();
  constructor(private match:RegExp,private release:(scene:Object3D)=>void){}
  track(loader:GLTFLoader){
    if(this.tracked.has(loader))return;
    this.tracked.add(loader);
    const load=loader.load.bind(loader);
    loader.load=(url,done,progress,fail)=>{
      if(!this.match.test(url))return load(url,done,progress,fail);
      this.clear(url);
      const ticket:{scene?:Object3D}={};
      this.pending.set(url,ticket);
      const forget=()=>{if(this.pending.get(url)===ticket)this.clear(url)};
      try{
        return load(url,result=>{
          if(this.pending.get(url)===ticket)ticket.scene=result.scene;
          else this.release(result.scene);
          done(result);
        },progress,error=>{forget();fail?.(error)});
      }catch(error){forget();throw error}
    };
  }
  claim(url:string,scene:Object3D){
    if(this.pending.get(url)?.scene===scene)this.pending.delete(url);
  }
  clear(url:string){
    const scene=this.pending.get(url)?.scene;
    this.pending.delete(url);
    if(scene)this.release(scene);
  }
}
