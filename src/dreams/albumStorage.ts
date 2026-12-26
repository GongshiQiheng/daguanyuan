let database: Promise<IDBDatabase> | undefined;
export function openAlbum() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('daguanyuan-dream-album', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('paintings', {keyPath: 'id'});
    request.onsuccess = () => resolve(request.result); request.onerror = () => {database = undefined; reject(request.error);};
  });
}

/** Count keys without deserializing images or loading the painting schema. */
export async function hasLocalPaintings(){
  const db=await openAlbum();
  return new Promise<boolean>((resolve,reject)=>{
    const request=db.transaction('paintings').objectStore('paintings').count();
    request.onsuccess=()=>resolve(request.result>0);
    request.onerror=()=>reject(request.error);
  });
}
