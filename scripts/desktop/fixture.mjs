import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {root} from './paths.mjs';
import {thirdPartyNotices} from './licenses.mjs';

// Exercise actual scheme, WASM, Blob Worker, Range, bridge, storage and quit without shipping test assets.
async function probe() {
  const response = await fetch('/decoder.wasm');
  await WebAssembly.compileStreaming(response);
  const script = new Blob(['postMessage(true)'],{type:'text/javascript'});
  const url = URL.createObjectURL(script);
  const worker = new Worker(url);
  await new Promise((resolve,reject) => {
    worker.onmessage = resolve;
    worker.onerror = reject;
  });
  URL.revokeObjectURL(url);
  worker.terminate();
  const request = await fetch('/decoder.wasm?v=1',{headers:{Range:'bytes=1-3'}});
  if (request.status !== 206 || await request.text() !== 'asm') throw Error('字节范围错误');
  document.body.innerHTML = '<main data-demo-screen="title"><button data-demo-action="begin">自检</button></main>';
  document.querySelector('button').onclick = () => {
    localStorage.setItem('garden.demo.1.a',JSON.stringify({sequence:1,active:{log:[]}}));
    document.body.innerHTML = '<main data-demo-screen="story"><p data-demo-stage="ready">桌面运行环境自检</p></main>';
  };
}

export function createFixture(file) {
  mkdirSync(file,{recursive:true});
  copyFileSync(join(root,'public/draco/draco_decoder.wasm'),join(file,'decoder.wasm'));
  writeFileSync(join(file,'index.html'), '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>自检</title><body><script type="module" src="/probe.js"></script></body></html>');
  writeFileSync(join(file,'probe.js'), '(' + probe.toString() + ')();');
  writeFileSync(join(file,'THIRD-PARTY.txt'),thirdPartyNotices({}));
}
