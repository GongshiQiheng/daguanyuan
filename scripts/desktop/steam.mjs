import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {inventory} from './content.mjs';
import {layout,root} from './paths.mjs';
import {report,verify} from './release.mjs';
import {steamTemplates} from './steampipe.mjs';

const {values} = parseArgs({options:{'app-id':{type:'string'},'depot-id':{type:'string'}}});
const output = join(root,'.deploy/steam');
const summary = await verify(layout(output,'win32'),inventory(join(root,'.demo-dist')),false);
report(summary);
const scripts = steamTemplates(summary.archive.sha256,values['app-id'],values['depot-id']);
const dir = join(output,'steampipe');
mkdirSync(dir,{recursive:true});
for (const [file,script] of scripts) writeFileSync(join(dir,file),script);
console.log('已在 ' + dir + ' 生成 ' + [...scripts.keys()].join('、') + '。仅供 SteamPipe 预览，未登录或上传。');
