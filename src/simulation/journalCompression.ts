import {gzipSync, gunzipSync, strFromU8, strToU8} from 'three/addons/libs/fflate.module.js';

import {MAX_JOURNAL_BYTES} from './journalEncoding';

export function pack(json: string) {
  const bytes = strToU8(json);
  if (bytes.length > MAX_JOURNAL_BYTES) throw Error('存档过大。');
  return btoa(strFromU8(gzipSync(bytes, {level: 1, mtime: 0}), true));
}

export function unpack(encoded: string) {
  const packed = strToU8(atob(encoded), true);
  // Never allocate using an unbounded length supplied by a stored gzip header.
  const footer = new DataView(packed.buffer, packed.byteOffset + packed.length - 8, 8);
  const size = footer.getUint32(4, true);
  if (!size || size > MAX_JOURNAL_BYTES) throw Error('压缩存档长度无效。');
  const bytes = gunzipSync(packed, {out: new Uint8Array(size + 1)});
  // This version of fflate does not verify the gzip footer on read. Its level
  // zero writer calculates the same CRC without compressing the data again.
  const check = gzipSync(bytes, {level: 0, mtime: 0});
  if (bytes.length !== size || check.subarray(-8, -4).some((v, i) => v !== footer.getUint8(i))) throw Error('压缩存档校验失败。');
  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
}
