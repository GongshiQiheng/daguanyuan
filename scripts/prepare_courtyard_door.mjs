import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {brotliCompressSync,constants} from 'node:zlib';
import {courtyardDoor,readGlb,writeGlb} from './split_courts.mjs';

const directory='public/models/playhouses/';
const file=directory+'gate.glb',target=directory+'court/gate.glb';
const source=readFileSync(file),reviewed=JSON.parse(readFileSync('config/playhouses.json')).sets.gate;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const br=bytes=>brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:8}}).length;
assert.equal(sha(source),reviewed.sha256,'Check the reviewed gate before extracting the leaves');
const part=courtyardDoor(readGlb(source)),bytes=writeGlb(part);
const roots=part.json.scenes[0].nodes.map(i=>part.json.nodes[i].name);
assert(bytes.length<source.length/5,'The garden door should not include the stage');
mkdirSync(dirname(target),{recursive:true});
writeFileSync(target,bytes);
const report='reports/acceptance/garden-streaming/courtyard-door.json';
mkdirSync(dirname(report),{recursive:true});
writeFileSync(report,JSON.stringify({
 method:'Courtyard only. Original root hierarchies, material bindings and Draco bytes. The full set stays available for theatre performances.',
 file,sourceSha256:reviewed.sha256,sourceBytes:source.length,sourceBytesBr:br(source),
 target,sha256:sha(bytes),bytes:bytes.length,bytesBr:br(bytes),brotliQuality:8,roots,
},null,2)+'\n');
console.log(target,bytes.length,'bytes');
