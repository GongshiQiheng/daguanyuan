import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import type {Plugin} from 'vite';
import type {CourtPack} from '../src/loading/courtTextures';

type Index = Record<string,{bytes:number;sha256:string}>;
const sha=(value:Buffer)=>createHash('sha256').update(value).digest('hex');

// A map belongs to precisely one set of consumers. Keep images together
// only if *every* one of those courts and detail tiers asks for all of them.
// The original JPGs remain available for older builds and individual retries.
export function packCourtTextures(root:string,index:Index){
  const directory=join(realpathSync(root),'public');
  const verified=(path:string)=>{
    const file=join(directory,path);
    if(realpathSync(file)!==file)throw Error('Unexpected linked court asset: '+path);
    const bytes=readFileSync(file);
    if(index[path]?.bytes!==bytes.length||index[path].sha256!==sha(bytes))
      throw Error('Run npm run delivery:prepare before bundling '+path);
    return bytes;
  };
  const consumers=new Map<string,string[]>();
  for(const path of Object.keys(index).sort()){
    const court=path.match(/^(models\/places(?:-low)?\/)([\w-]+\.glb)$/);
    if(!court||index[court[1]+'fast/'+court[2]])continue;
    const glb=verified(path);
    const model=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
    const maps=new Set<string>();
    for(const image of model.images??[]){
      const match=image.uri?.match(/^\.\.\/\.\.\/textures\/shared\/([a-f0-9]{64})\.jpg$/);
      if(match)maps.add(match[1]);
    }
    for(const hash of maps){
      const list=consumers.get(hash)??[];
      list.push(path);
      consumers.set(hash,list);
    }
  }
  const sets=new Map<string,string[]>();
  for(const [hash,paths] of consumers){
    const key=paths.join(' '),list=sets.get(key)??[];
    list.push(hash);
    sets.set(key,list);
  }
  const files:{source:Buffer;pack:CourtPack}[]=[];
  for(const [key,members] of sets){
    if(members.length<2)continue;
    const source=Buffer.concat(members.sort().map(hash=>{
      const path='textures/shared/'+hash+'.jpg';
      if(index[path]?.sha256!==hash)throw Error('Unreviewed court image: '+path);
      return verified(path);
    }));
    const sha256=sha(source);
    files.push({source,pack:{path:'assets/court-'+sha256.slice(0,20)+'.bin',
      bytes:source.length,sha256,members,courts:key.split(' ')}});
  }
  return files;
}

export function courtTexturesPlugin(root:string):Plugin{
  const {entries}=JSON.parse(readFileSync(join(root,'config/runtime-delivery.json'),'utf8'));
  const files=packCourtTextures(root,entries);
  return {
    name:'garden-court-textures',
    config(){return {define:{__GARDEN_COURT_TEXTURES__:JSON.stringify(files.map(f=>f.pack))}};},
    buildStart(){
      for(const {source,pack} of files){
        this.emitFile({type:'asset',name:pack.path.slice('assets/'.length),fileName:pack.path,source});
      }
    },
  };
}
