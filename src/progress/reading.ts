// Keep the reader's limit available before navigation or story code starts.
export const readingKey='daguanyuan.reading-limit.v1';
export type Reading={readingProgress:number;spoilerLimit:number|null};

export function validateReading(value:unknown):Reading {
  const item=value as Reading;
  if(!item||typeof item!=='object'||Object.keys(item).length!==2||
    !Number.isInteger(item.readingProgress)||item.readingProgress<1||item.readingProgress>120||
    item.spoilerLimit!==null&&item.spoilerLimit!==item.readingProgress)throw Error('阅读进度无效。');
  return {readingProgress:item.readingProgress,spoilerLimit:item.spoilerLimit};
}
export function readLimit():Reading {
  try{
    const raw=localStorage.getItem(readingKey);
    if(raw)return validateReading(JSON.parse(raw));
  }catch{/* A blocked store must not prevent opening the book. */}
  return {readingProgress:40,spoilerLimit:null};
}
export function rememberLimit(readingProgress:number,protectedReading:boolean):Reading&{readingTemporary:boolean} {
  const entry={readingProgress,spoilerLimit:protectedReading?readingProgress:null};
  try{localStorage.setItem(readingKey,JSON.stringify(entry));}
  catch{return {...entry,readingTemporary:true}}
  return {...entry,readingTemporary:false};
}
