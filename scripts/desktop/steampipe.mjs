import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {desktop, product} from './paths.mjs';

export function steamTemplates(hash, appID, depotID) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('缺少已校验包的 SHA-256');
  const specified = appID !== undefined || depotID !== undefined;
  if (specified && ![appID,depotID].every(id => /^[1-9]\d{0,9}$/.test(id) && Number(id) < 4294967295)) {
    throw Error('请同时填写有效的试玩版 --app-id 和 Windows --depot-id');
  }
  const files = new Map();
  for (const name of ['app_build.vdf','depot_win64.vdf']) {
    const template = readFileSync(join(desktop,'steampipe',name + '.in'),'utf8')
      .replaceAll('{{VERSION}}',product.version).replaceAll('{{DIGEST}}',hash.slice(0,12));
    if (!specified) files.set(name + '.in',template);
    else files.set(name,template.replaceAll('{{DEMO_APP_ID}}',appID).replaceAll('{{WINDOWS_DEPOT_ID}}',depotID));
  }
  return files;
}
