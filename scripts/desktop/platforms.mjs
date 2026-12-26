import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Data, NtExecutable, NtExecutableResource, Resource} from 'resedit';
import sharp from 'sharp';
import {mark, product} from './paths.mjs';
import {harden} from './runtime.mjs';

// Format the project's garden seal at the native icon sizes.
const render = size => sharp(mark,{density:1152}).resize(size,size).png().toBuffer();
const versions = {
  CFBundleShortVersionString:product.version,
  CFBundleVersion:product.version,
};
const readPlist = path => JSON.parse(execFileSync('plutil',['-convert','json','-o','-',path]));
function writePlist(path, data) {
  writeFileSync(path,JSON.stringify(data));
  execFileSync('plutil',['-convert','xml1',path]);
}

async function macIcon(work, output) {
  const dir = join(work,product.name + '.iconset');
  mkdirSync(dir);
  for (const size of [16,32,128,256,512]) {
    const path = join(dir,'icon_' + size + 'x' + size);
    writeFileSync(path + '.png',await render(size));
    writeFileSync(path + '@2x.png',await render(size * 2));
  }
  execFileSync('iconutil',['-c','icns','-o',output,dir]);
}

function macHelpers(contents) {
  for (const kind of ['','GPU','Renderer','Plugin']) {
    const suffix = ' Helper' + (kind ? ' (' + kind + ')' : '');
    const oldName = 'Electron' + suffix;
    const name = product.name + suffix;
    const base = join(contents,'Frameworks',name + '.app');
    renameSync(join(contents,'Frameworks',oldName + '.app'),base);
    const bin = join(base,'Contents/MacOS');
    renameSync(join(bin,oldName),join(bin,name));
    const path = join(base,'Contents/Info.plist');
    writePlist(path, {
      ...readPlist(path), ...versions, CFBundleName:name, CFBundleExecutable:name,
      CFBundleIdentifier:product.id + '.helper' + (kind ? '.' + kind.toLowerCase() : ''),
    });
  }
}

export async function prepareMac({content,bundle,exe,resources}, work, hash) {
  renameSync(join(content,'Electron.app'),bundle);
  const contents = join(bundle,'Contents');
  renameSync(join(contents,'MacOS/Electron'),exe);
  macHelpers(contents);
  const path = join(contents,'Info.plist');
  const plist = readPlist(path);
  for (const key of Object.keys(plist)) {
    if (key.endsWith('UsageDescription') || key === 'NSAppTransportSecurity') delete plist[key];
  }
  const icon = product.name + '.icns';
  rmSync(join(resources,plist.CFBundleIconFile));
  await macIcon(work, join(resources,icon));
  writePlist(path,{
    ...plist, ...versions,
    CFBundleName:product.name, CFBundleDisplayName:product.title,
    CFBundleIdentifier:product.id, CFBundleExecutable:product.name,
    CFBundleIconFile:icon, CFBundleDevelopmentRegion:'zh_CN',
    LSApplicationCategoryType:'public.app-category.games',
    ElectronAsarIntegrity:{'Resources/app.asar':{algorithm:'SHA256',hash}},
  });
  await harden(exe);
}

export function signMac({bundle}) {
  // Locally runnable ad-hoc signature. Distribution still requires Developer ID and notarization.
  execFileSync('codesign',['--force','--deep','--sign','-',bundle]);
}

export function verifyMac({bundle,exe}, hash) {
  const plist = readPlist(join(bundle,'Contents/Info.plist'));
  assert.equal(plist.CFBundleIdentifier,product.id);
  assert.equal(plist.CFBundleExecutable,product.name);
  assert.equal(plist.CFBundleDisplayName,product.title);
  assert.equal(plist.CFBundleVersion,product.version);
  assert.deepEqual(plist.ElectronAsarIntegrity,{'Resources/app.asar':{algorithm:'SHA256',hash}});
  assert.equal(execFileSync('lipo',['-archs',exe],{encoding:'utf8'}).trim(),'arm64');
  execFileSync('codesign',['--verify','--deep','--strict',bundle]);
}

function readPE(file) {
  const bytes = readFileSync(file);
  assert.equal(bytes.toString('ascii',0,2),'MZ');
  const pe = bytes.readUInt32LE(0x3c);
  assert.equal(bytes.readUInt32LE(pe),0x4550);
  assert.equal(bytes.readUInt16LE(pe + 4),0x8664,'Windows 程序必须是 x64');
  const program = NtExecutable.from(bytes,{ignoreCert:true});
  const resources = NtExecutableResource.from(program,{ignoreUnparsableData:true});
  const version = Resource.VersionInfo.fromEntries(resources.entries)[0];
  const language = version.getAllLanguagesForStringValues()[0];
  return {program, resources, version, language};
}

// Resource keys follow Electron Packager. The file path must use Windows separators on every host.
const integrity = hash => [{file:'resources\\app.asar',alg:'sha256',value:hash}];
const isIntegrity = entry => entry.type === 'INTEGRITY' && entry.id === 'ELECTRONASAR';
const sizes = [16,24,32,48,64,128,256];

export async function prepareWindows({content,exe},hash) {
  const original = join(content,'electron.exe');
  const {program, resources, version, language} = readPE(original);
  const icons = await Promise.all(sizes.map(async size => new Data.RawIconItem(await render(size),size,size,32)));
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries,1,language.lang,icons);
  version.setFileVersion(product.version,language.lang);
  version.setProductVersion(product.version,language.lang);
  for (const key of ['CompanyName','SquirrelAwareVersion','LegalCopyright']) version.removeStringValue(language,key);
  version.setStringValues(language,{
    ProductName:product.title, FileDescription:product.title, InternalName:product.name,
    OriginalFilename:product.name + '.exe', ProductVersion:product.version, FileVersion:product.version,
  });
  version.outputToResourceEntries(resources.entries);
  assert(!resources.entries.some(isIntegrity),'请核对新版 Electron 自带的 ASAR 资源');
  resources.entries.push({
    type:'INTEGRITY', id:'ELECTRONASAR', ...language,
    bin:Uint8Array.from(Buffer.from(JSON.stringify(integrity(hash)))).buffer,
  });
  resources.outputResource(program);
  writeFileSync(exe,Buffer.from(program.generate()),{mode:0o755});
  rmSync(original);
  await harden(exe);
}

export function verifyWindows({exe},hash) {
  const {resources,version,language} = readPE(exe);
  const info = version.getStringValues(language);
  assert.equal(info.ProductName,product.title);
  assert.equal(info.ProductVersion,product.version);
  assert.equal(info.OriginalFilename,product.name + '.exe');
  const entries = resources.entries.filter(isIntegrity);
  assert.equal(entries.length,1);
  assert.deepEqual(JSON.parse(Buffer.from(entries[0].bin)),integrity(hash));
  const icons = Resource.IconGroupEntry.fromEntries(resources.entries)[0].getIconItemsFromEntries(resources.entries);
  assert.equal(icons.length,sizes.length);
}
