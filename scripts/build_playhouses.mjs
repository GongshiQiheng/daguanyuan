import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {draco, weld, dedup} from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import {blenderBin} from './pipeline.mjs';

const script = 'blender/build_playhouses.py', config = 'config/garden.layout.json';
const output = 'public/models/playhouses';
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const database = 'config/playhouses.json';
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const verify = process.argv.includes('--check');
const prior = existsSync(database) ? read(database) : {};
const index = {
  version: 1, interpretation: 'staged',
  provenance: '项目自制布景。网格、灯具、花木与配色均从项目生成脚本构建。取景标记仅用于演出。',
  inputs: Object.fromEntries([script, config, 'scripts/build_playhouses.mjs'].map(f => [f, sha(f)])),
  sets: {},
};
if (verify) {
  if (JSON.stringify(prior.inputs) !== JSON.stringify(index.inputs)) throw Error('Rebuild playhouses after changing models or layout');
  const files=readdirSync(output).filter(f=>f.endsWith('.glb')).sort();
  const expected=Object.keys(prior.sets).map(k=>k+'.glb').sort();
  if(!expected.length||JSON.stringify(files)!==JSON.stringify(expected))throw Error('Unregistered or missing set');
  for (const [key, entry] of Object.entries(prior.sets)) {
    if (entry.id !== key || sha(output + '/' + key + '.glb') !== entry.sha256) throw Error('Set hash ' + key);
  }
  console.log('Verified ' + Object.keys(prior.sets).length + ' playhouses.');
} else {
  if(process.argv.length>2)throw Error('Full rebuild required for a provenance change. Use --check to verify existing assets.');
  mkdirSync('.local',{recursive:true});
  const work=mkdtempSync('.local/playhouses-');
  try {
    const result=spawnSync(blenderBin(), ['--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
      '--python',script], {stdio:'inherit',env:{...process.env,DAGUANYUAN_SETS:work}});
    if (result.status !== 0) throw Error('Blender did not finish');
    mkdirSync(output, {recursive: true});
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
    });
    const prepared=new Map();
    for (const file of readdirSync(work).filter(f => f.endsWith('.glb')).sort()) {
      const key = file.slice(0, -4);
      const doc = await io.read(work + '/' + file);
      const metadata = read(work + '/' + key + '.json');
      const dest = output + '/' + file;
      await doc.transform(dedup(), weld(), draco({method:'edgebreaker', quantizePosition: 15, quantizeNormal: 9, quantizeColor: 8, encodeSpeed: 3, decodeSpeed: 4}));
      const bytes = await io.writeBinary(doc);
      const check = await io.readBinary(bytes);
      const primitives = check.getRoot().listMeshes().flatMap(m => m.listPrimitives());
      if (!primitives.every(p => p.getAttribute('COLOR_0') && p.getAttribute('NORMAL'))) throw Error('Missing pigment ' + key);
      const triangles = primitives.reduce((n, p) => n+p.getIndices().getCount()/3, 0);
      if(!primitives.length||metadata.id!==key||bytes.length>=1000000)throw Error('Check generated set '+key);
      prepared.set(dest,bytes);
      index.sets[key] = {...metadata, triangles, bytes: bytes.length, sha256:createHash('sha256').update(bytes).digest('hex')};
      console.log(key, triangles, 'triangles', bytes.length, 'bytes');
    }
    if(!prepared.size)throw Error('No sets generated');
    for (const [path,bytes] of prepared)writeFileSync(path,bytes);
    for(const [key,old] of Object.entries(prior.sets??{})){
      const path=output+'/'+key+'.glb';
      if(/^[a-z]+$/.test(key)&&!prepared.has(path)&&existsSync(path)&&sha(path)===old.sha256)rmSync(path);
    }
    writeFileSync(database, JSON.stringify(index, null, 2)+'\n');
  } finally {rmSync(work,{recursive:true,force:true})}
}
