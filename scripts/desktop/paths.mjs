import {createHash} from 'node:crypto';
import {createReadStream, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const work = join(root,'.local/desktop');
export const desktop = join(root,'desktop');
export const readJSON = file => JSON.parse(readFileSync(file,'utf8'));
export const product = readJSON(join(desktop,'product.json'));
export const runtimes = readJSON(join(desktop,'runtimes.json'));
export const runtimeName = platform => 'electron-v' + runtimes.version + '-' + runtimes.targets[platform].tag + '.zip';
export const runtimeURL = platform => new URL(runtimeName(platform), runtimes.checksums).href;
export const mark = join(root,'src/assets/garden-mark.svg');
export const digest = data => createHash('sha256').update(data).digest('hex');

// @electron/asar lists and looks up entries using the host directory
// separator. Only the portable manifest has forward slashes on every host.
export function asarNames(listed) {
  const member = listed.slice(1);
  return {member, name:member.replaceAll('\\','/')};
}

export async function streamDigest(stream) {
  const sha = createHash('sha256');
  for await (const bytes of stream) sha.update(bytes);
  return sha.digest('hex');
}
export const fileDigest = file => streamDigest(createReadStream(file));

export function options(defaultPlatform = 'all') {
  const {values:{fixture,platform}} = parseArgs({options:{
    platform:{type:'string', default:defaultPlatform},
    fixture:{type:'boolean', default:false},
  }});
  if (platform !== 'all' && !Object.hasOwn(runtimes.targets,platform)) {
    throw Error('请指定 --platform win32、darwin 或 all');
  }
  return {
    fixture, platforms:platform === 'all' ? Object.keys(runtimes.targets) : [platform],
    input:fixture ? join(work,'fixture') : join(root,'.demo-dist'),
    output:fixture ? join(work,'fixture-out') : join(root,'.deploy/steam'),
  };
}

export function layout(parent, platform) {
  const {tag} = runtimes.targets[platform];
  const releaseName = product.name + '-' + tag;
  const content = join(parent,tag);
  const bundle = join(content,product.name + '.app');
  const isMac = platform === 'darwin';
  const resources = isMac ? join(bundle,'Contents/Resources') : join(content,'resources');
  const exe = isMac ? join(bundle,'Contents/MacOS',product.name) : join(content,product.name + '.exe');
  return {
    platform, tag, releaseName, content, bundle, resources, exe, asar:join(resources,'app.asar'),
    manifest:join(parent,tag + '.manifest.json'), zip:join(parent,releaseName + '.zip'),
  };
}
