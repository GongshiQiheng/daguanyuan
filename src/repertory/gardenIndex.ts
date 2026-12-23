import type {CanonEvent,Character} from '../data/types';
import type {Repertory,RepertoryScene} from './data';
import {chapterLabel} from './chapter';
import {chapterQuery,matchesScene} from './reading';
import type {ReplayRequest} from './navigation';

export {chapterLabel};

// The map lists selected residents and visitors. Only those rows can select
// an actual garden record. The remaining people open their literary profile.
// The optional catalogue has already been filtered to the reader's chapter.
export function indexPeople(garden:Character[],book:Repertory|undefined,input:string,limit:number|null){
  const query=input.trim().normalize('NFKC');
  const local=new Map(garden.map(person=>[person.id,person]));
  const roles=new Map(book?.characters.map(person=>[person.id,person]));
  const appearances=new Map<string,number>();
  for(const scene of book?.scenes??[]){
    for(const id of new Set([...scene.characterIds,...scene.mentionedIds])){
      appearances.set(id,(appearances.get(id)??0)+1);
    }
  }
  return [...new Set([...local.keys(),...roles.keys()])].flatMap(id=>{
    const gardenPerson=local.get(id),role=roles.get(id);
    const name=role?.name??gardenPerson!.name;
    const aliases=[...new Set([...(role?.aliases??[]),...(limit===null?gardenPerson?.aliases??[]:[])])];
    const alias=aliases.find(word=>query&&word.includes(query));
    if(query&&!alias&&!name.includes(query))return [];
    const count=appearances.get(id)??0;
    const locked=!!gardenPerson&&limit!==null&&gardenPerson.introductionChapter>limit;
    const label=locked?'园中资料待解锁':gardenPerson?'园中足迹':'人物谱';
    const suffix=alias??(count?'相关 '+count+' 场':aliases[0]);
    return [{id,name,role,local:!!gardenPerson,caption:suffix?label+' · '+suffix:label}];
  });
}

export function indexChapters(events:CanonEvent[],book:Repertory|undefined,input:string){
  const query=input.trim().normalize('NFKC');
  const rows=new Map<number,{chapter:number;events:CanonEvent[];scenes:RepertoryScene[]}>();
  function row(chapter:number){
    if(!rows.has(chapter))rows.set(chapter,{chapter,events:[],scenes:[]});
    return rows.get(chapter)!;
  }
  for(const e of events){
    const text=chapterQuery(e.chapter,query);
    if(text!==null&&e.title.includes(text)){
      row(e.chapter).events.push(e);
    }
  }
  if(book)for(const s of book.scenes){
    if(matchesScene(s,query,book.characters))row(s.chapter).scenes.push(s);
  }
  return [...rows.values()].sort((a,b)=>a.chapter-b.chapter);
}

// An exact hit opens paused on its own first shot. Several hits stay
// together in the chapter directory so the visitor can choose among them.
export function chapterRequest(scenes:RepertoryScene[],input=''):ReplayRequest{
  if(scenes.length===1)return {shot:{sceneId:scenes[0].id,beatId:scenes[0].beats[0].id}};
  if(!scenes.length)return {library:true};
  const n=scenes[0].chapter,query=chapterQuery(n,input);
  return {library:true,query:chapterLabel(n)+(query?' '+query:'')};
}
