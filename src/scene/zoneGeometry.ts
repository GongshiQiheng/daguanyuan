import {checkGarden,packetChecksum} from '../arrival/geometry.ts';

// Sectors and the pavilion become self-contained GLBs. The prefix has the
// final JSON, embedded images and any blocks kept in their original codec.
// The remaining attributes follow their original primitive and vertex order.
export type ZoneStream=
  |{kind:'POSITION'|'TEXCOORD_0';count:number;min:number[];step:number;bits:number;runs?:number}
  |{kind:'RGBA16';count:number;palette:number[]}
  |{kind:'NORMAL';count:number;bits:number}
  |{kind:'U16'|'U32';count:number;vertices:number};
export type ZonePlan={source:string;prefix:number;entries:number;streams:ZoneStream[]};

export function decodeGardenZone(source:Uint8Array,expectedSourceSHA?:string):ArrayBuffer{
  checkGarden(source.length>=12&&source.length<=16_000_000);
  const view=new DataView(source.buffer,source.byteOffset,source.byteLength);
  const headerEnd=12+view.getUint32(4,true);
  checkGarden(view.getUint32(0,true)===0x315a4744&&headerEnd<100_000&&headerEnd<source.length);
  checkGarden(view.getUint32(8,true)===packetChecksum(source.subarray(12)));
  const plan:ZonePlan=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(source.subarray(12,headerEnd)));
  const {prefix,entries,streams}=plan;
  checkGarden(typeof plan.source==='string'&&/^[a-f0-9]{64}$/.test(plan.source));
  checkGarden(expectedSourceSHA===undefined||expectedSourceSHA===plan.source);
  checkGarden(Number.isInteger(prefix)&&prefix>=28&&prefix%4===0&&headerEnd+prefix<=source.length);
  checkGarden(Number.isInteger(entries)&&entries>0&&headerEnd+prefix+entries<=source.length);
  checkGarden(Array.isArray(streams)&&streams.length>0&&streams.length<=1024);

  const length=view.getUint32(headerEnd+8,true),json=view.getUint32(headerEnd+12,true);
  checkGarden(view.getUint32(headerEnd,true)===0x46546c67&&view.getUint32(headerEnd+4,true)===2);
  checkGarden(length<=32_000_000&&length>prefix&&json+28<=prefix);
  checkGarden(view.getUint32(headerEnd+20+json,true)===length-28-json);
  const output=new ArrayBuffer(length);
  new Uint8Array(output,0,prefix).set(source.subarray(headerEnd,headerEnd+prefix));
  let target=prefix,cursor=headerEnd+prefix,overflow=cursor+entries;
  const end=overflow;
  // Most signed differences fit in one byte. Keep the exceptional two-
  // and three-byte values out of the repeated runs in the first plane.
  function delta(){
    let code=source[cursor++];
    if(code>=254){
      const size=code===255?3:2;
      checkGarden(overflow+size<=source.length);
      code=source[overflow++]|(source[overflow++]<<8);
      if(size===3)code|=source[overflow++]<<16;
    }
    return (code>>>1)^-(code&1);
  }

  const f=Math.fround;
  for(const stream of streams){
    const {count,kind}=stream;
    checkGarden(Number.isInteger(count)&&count>0&&count<=entries);
    if(kind==='RGBA16'){
      const colors=stream.palette;
      checkGarden(Array.isArray(colors)&&colors.length>0&&colors.length<=1024&&colors.length%4===0);
      checkGarden(colors.every(n=>Number.isInteger(n)&&n>=0&&n<=65535));
      checkGarden(target+8*count<=length&&cursor+count<=end);
      const rgba=new Uint16Array(output,target,count*4);
      for(let i=0;i<rgba.length;i+=4){
        const j=source[cursor++]*4;
        checkGarden(j<colors.length);
        rgba[i]=colors[j];rgba[i+1]=colors[j+1];rgba[i+2]=colors[j+2];rgba[i+3]=colors[j+3];
      }
      target+=rgba.byteLength;
      continue;
    }
    if(kind==='U16'||kind==='U32'){
      const bytes=kind==='U16'?2:4;
      checkGarden(count%3===0&&target+bytes*count<=length&&cursor+count<=end);
      checkGarden(Number.isInteger(stream.vertices)&&stream.vertices>0&&stream.vertices<=length/12);
      if(bytes===2)checkGarden(stream.vertices<=65536);
      const index=bytes===2?new Uint16Array(output,target,count):new Uint32Array(output,target,count);
      let previous=0;
      for(let i=0;i<count;i++){
        previous+=delta();
        checkGarden(previous>=0&&previous<stream.vertices);
        index[i]=previous;
      }
      target=(target+bytes*count+3)&~3;
      continue;
    }
    checkGarden(kind==='POSITION'||kind==='NORMAL'||kind==='TEXCOORD_0');
    const size=kind==='TEXCOORD_0'?2:3,axes=kind==='POSITION'?3:2;
    const rows=kind==='POSITION'?stream.runs??count:count;
    checkGarden(Number.isInteger(rows)&&rows>0&&rows<=count);
    const runStart=cursor;
    if(kind==='POSITION'&&stream.runs!==undefined)cursor+=rows;
    checkGarden(target+count*size*4<=length&&cursor+rows*axes<=end);
    checkGarden(Number.isInteger(stream.bits)&&stream.bits>=2&&stream.bits<=16);
    const values=new Float32Array(output,target,count*size);
    target+=values.byteLength;
    const normal=kind==='NORMAL';
    const limit=(1<<stream.bits)-(normal?2:1);
    const step=normal?f(2/limit):stream.step;
    checkGarden(Number.isFinite(step)&&step>0&&step<=10000);
    if(normal&&stream.bits===8){
      for(let i=0;i<values.length;i+=3){
        const u=source[cursor++],v=source[cursor++];
        checkGarden(u<=limit&&v<=limit);
        values[i]=f(u*step)-1;values[i+1]=f(v*step)-1;
      }
    }else for(let axis=0;axis<axes;axis++){
      const min=normal?-1:stream.min[axis];
      checkGarden(Number.isFinite(min)&&Math.abs(min)<10000);
      let previous=0;
      for(let i=axis;i<rows*size;i+=size){
        previous+=delta();
        checkGarden(previous>=0&&previous<=limit);
        values[i]=f(previous*step)+min;
      }
    }
    if(kind==='POSITION'&&stream.runs!==undefined){
      // Expand backwards in the final buffer. No second large position
      // array is needed, and the original vertex-to-normal order survives.
      let dest=values.length;
      for(let row=rows-1;row>=0;row--){
        const times=source[runStart+row],i=row*3;
        checkGarden(times>0&&dest-times*3>=i);
        const x=values[i],y=values[i+1],z=values[i+2];
        for(let k=0;k<times;k++){
          dest-=3;
          values[dest]=x;values[dest+1]=y;values[dest+2]=z;
        }
      }
      checkGarden(dest===0);
    }
    if(normal){
      // Octahedral normals. Preserve the float32 rounding of each step,
      // including the fold on the lower hemisphere and normalization.
      for(let i=0;i<values.length;i+=3){
        let y=values[i],z=values[i+1];
        const x=f(f(1-Math.abs(y))-Math.abs(z));
        if(x<0){y=f(y+Math.sign(y)*x);z=f(z+Math.sign(z)*x)}
        const inv=f(1/f(Math.sqrt(f(f(f(x*x)+f(y*y))+f(z*z)))));
        values[i]=x*inv;values[i+1]=y*inv;values[i+2]=z*inv;
      }
    }
  }
  checkGarden(cursor===end&&overflow===source.length&&target===length);
  return output;
}
