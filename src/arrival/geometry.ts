// The small WebGL guide and the full garden consume the same buffers.
// This module deliberately has no dependency on Three or a model loader.
export type GardenPart={
  position:Float32Array;
  index:Uint16Array;
  matrix:Float32Array;
  color:[number,number,number];
  material:string;
  placeId:string|null;
};
export type GardenShape={parts:GardenPart[];source:string};
export type ShapeRecord=[
  vertices:number,indices:number,material:string,place:string|null,
  x:number,y:number,z:number,r:number,g:number,b:number,
  minX:number,minY:number,minZ:number,step:number,
];

// The asset pipeline verifies SHA-256. This small checksum also rejects
// incomplete or damaged local buffers before interpreting their lengths.
export function packetChecksum(bytes:Uint8Array){
  let hash=0x811c9dc5;
  for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);
  return hash>>>0;
}
export function checkGarden(value:unknown):asserts value{
  if(!value)throw Error('Invalid garden geometry');
}
export function readGardenPacket<T>(bytes:Uint8Array,kind:'DGS1'|'DGF1'){
  checkGarden(bytes.byteLength>=12&&bytes.byteLength<=8_000_000);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const length=view.getUint32(4,true);
  checkGarden(String.fromCharCode(...bytes.subarray(0,4))===kind&&length<1_000_000&&length+12<=bytes.length);
  checkGarden(packetChecksum(bytes.subarray(12))===view.getUint32(8,true));
  const {source,meta}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(12,12+length)));
  checkGarden(typeof source==='string'&&/^[a-f0-9]{64}$/.test(source)&&meta);
  return {source,meta:meta as T,body:bytes.subarray(12+length)};
}

export function decodeShape(bytes:Uint8Array):GardenShape{
  const {meta,source,body}=readGardenPacket<ShapeRecord[]>(bytes,'DGS1');
  checkGarden(Array.isArray(meta)&&meta.length>0&&meta.length<=1024);
  let entries=0;
  for(const row of meta){
    checkGarden(Array.isArray(row)&&row.length===14);
    const [vertices,indices,name,id]=row;
    checkGarden(Number.isInteger(vertices)&&vertices>0&&vertices<=65535);
    checkGarden(Number.isInteger(indices)&&indices>0&&indices%3===0);
    checkGarden(typeof name==='string'&&(id===null||typeof id==='string'));
    checkGarden(row.slice(4).every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=10000)&&row[13]>0);
    entries+=vertices*3+indices;
  }
  checkGarden(entries<=body.length);
  // Separate the short deltas and their two-byte escapes for Brotli.
  // Each plane starts a new predictor for each original primitive.
  let cursor=0,extra=entries;
  function delta(){
    let code=body[cursor++];
    if(code===255){
      checkGarden(extra+2<=body.length);
      code=body[extra++]|(body[extra++]<<8);
    }
    return (code>>>1)^-(code&1);
  }
  const parts=meta.map(([v,n,material,placeId,x,y,z,r,g,b]):GardenPart=>({
    position:new Float32Array(3*v),index:new Uint16Array(n),
    matrix:Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1),
    color:[r,g,b],material,placeId,
  }));
  for(let axis=0;axis<3;axis++)for(let i=0;i<parts.length;i++){
    const {position}=parts[i],step=meta[i][13],base=meta[i][10+axis] as number;
    let q=0;
    for(let k=axis;k<position.length;k+=3){
      q+=delta();
      checkGarden(q>=0&&q<16384);
      // The original 14-bit dequantizer rounds the product before adding
      // the minimum. Skip this rounding and even flat roof seams move.
      position[k]=base+Math.fround(q*step);
    }
  }
  for(const {index,position} of parts){
    let vertex=0;
    for(let k=0;k<index.length;k++){
      vertex+=delta();
      checkGarden(vertex>=0&&vertex*3<position.length);
      index[k]=vertex;
    }
  }
  checkGarden(cursor===entries&&extra===body.length);
  return {source,parts};
}
