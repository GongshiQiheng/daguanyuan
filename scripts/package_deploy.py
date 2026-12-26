"""Package only the reviewed static website and its tiny HTTP server."""
from pathlib import Path
from previous_visit import retain_visit
from check_delivery_snapshot import SnapshotError, check_delivery_snapshot
import shutil,gzip,json,datetime,hashlib,os,subprocess,re
try:import brotli
except ImportError:brotli=None
R=Path(__file__).resolve().parents[1];target=(R/'.deploy'/('reference-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S-%f'))).resolve();output=target/'dist'
assert target.parent==R/'.deploy' and output.resolve().parent==target
try:build=check_delivery_snapshot(R)
except SnapshotError as error:raise SystemExit(str(error)) from None
target.mkdir(parents=True,exist_ok=False)
# Use the exact current Vite manifest and validated public tree. Old Windows
# build snapshots can retain unreferenced hashed files after directory cleanup.
shutil.copytree(R/'public',output);shutil.copy2(R/'dist/index.html',output/'index.html');(output/'assets').mkdir()
bundles=set()
for entry in build.values():bundles.add(entry['file']);bundles.update(entry.get('css',[]));bundles.update(entry.get('assets',[]))
for file in bundles:
 assert file.startswith('assets/') and '..' not in Path(file).parts
 shutil.copy2(R/'dist'/file,output/file)
shutil.copy2(R/'dist/reading.html',output/'reading.html')
shutil.copy2(R/'server.mjs',target/'server.mjs')
(target/'server').mkdir()
for server_file in (R/'server').glob('*.mjs'):shutil.copy2(server_file,target/'server'/server_file.name)
# Reviewed user-provided literature is server-only, outside the static root.
# It is never fetched from GitHub or exposed as a downloadable corpus file.
private_sources=[]
private_catalog=R/'data/canon/playbackSources.json'
if private_catalog.exists():
 for source in json.loads(private_catalog.read_text(encoding='utf8'))['sources']:
  assert source['reviewStatus']=='source_checked' and source['distribution']=='private_server_only'
  assert source['id']=='guiyou108' and source['localRoot']=='.local/corpus/guiyou108'
  private_root=R/source['localRoot'];manifest_bytes=(private_root/'manifest.json').read_bytes()
  assert hashlib.sha256(manifest_bytes).hexdigest()==source['manifestSha256'], 'Private corpus review changed'
  manifest=json.loads(manifest_bytes);assert len(manifest['chapters'])==108
  chapter_texts=[];destination=target/'server/private-corpus/guiyou108'
  (destination/'chapters').mkdir(parents=True)
  shutil.copy2(private_root/'manifest.json',destination/'manifest.json')
  for i,chapter in enumerate(manifest['chapters'],1):
   assert chapter['chapter']==i and chapter['path']==f'chapters/{i:03}.txt'
   text=(private_root/chapter['path']).read_bytes();assert hashlib.sha256(text).hexdigest()==chapter['sha256']
   chapter_texts.append(text.decode('utf8'));shutil.copy2(private_root/chapter['path'],destination/chapter['path'])
  assert hashlib.sha256('\n'.join(chapter_texts).encode()).hexdigest()==source['textSha256']
  private_sources.append({'id':source['id'],'directory':'server/private-corpus/guiyou108','manifestSha256':source['manifestSha256'],'chapters':108,'distribution':source['distribution']})
for name in ['sample.glb','pipeline-probe.glb']:(output/'models'/name).unlink(missing_ok=True)
# Identical LOD files need only one stored copy. Both public URLs continue to
# return the original bytes; source models in Git are left intact.
seen={};aliases={}
for model in sorted((output/'models').rglob('*.glb')):
 with model.open('rb') as stream:digest=hashlib.file_digest(stream,'sha256').hexdigest()
 relative=model.relative_to(output).as_posix()
 if digest in seen:aliases[relative]=seen[digest];model.unlink()
 else:seen[digest]=relative
(output/'asset-aliases.json').write_text(json.dumps(aliases,indent=2),encoding='utf-8')
(target/'Dockerfile').write_text('FROM node:24-alpine\nWORKDIR /app\nCOPY dist ./dist\nCOPY server.mjs ./server.mjs\nCOPY server ./server\nENV NODE_ENV=production\nENV PORT=3000\nEXPOSE 3000\nCMD ["node", "server/start.mjs"]\n')
previous=None
if old:=os.environ.get('GARDEN_PREVIOUS_PACKAGE'):
 prior=(R/old).resolve(strict=True)
 if prior.parent!=target.parent or not re.fullmatch(r'reference-\d{8}-\d{6}-\d{6}',prior.name) or prior==target:
  raise SystemExit('Use the previous published .deploy/reference-... package')
 previous=retain_visit(prior,output)
 print('Compatibility:',previous['revision'],previous['assets'],'assets;',len(previous['versions']),'versioned catalogues')
raw=compressed=0
for f in list(output.rglob('*')):
 if not f.is_file():continue
 data=f.read_bytes();raw+=len(data)
 # GLB storage stays lossless. The server serves Brotli directly or decodes
 # the identical GLB for clients requesting gzip/identity.
 if f.suffix in ['.glb','.js','.wasm','.bin'] and brotli:
  # These files are transferred on first arrival. Pay the compression cost
  # offline once. Retain the fast path for the hundreds of individual rigs.
  opening=f.suffix!='.glb' or f.name in {'overview-shell-fast.glb','overview-fast.glb','overview-fast-accents.glb'}
  packed=brotli.compress(data,quality=11 if opening else 8);Path(str(f)+'.br').write_bytes(packed);f.unlink();compressed+=len(packed);continue
 # Text retains its raw fallback; the larger binary assets use one copy.
 if f.suffix in ['.html','.js','.css','.json','.wasm']:
  if brotli:
   packed=brotli.compress(data,quality=11 if f.suffix in ['.html','.css'] or f.name.startswith(('garden-data-','garden-beds-')) or f.name in ['manifest.json','repertory.json','scene-manifest.json'] else 6);Path(str(f)+'.br').write_bytes(packed);compressed+=len(packed)
  else:
   gz=gzip.compress(data,compresslevel=9,mtime=0);Path(str(f)+'.gz').write_bytes(gz);compressed+=len(gz)
 else:compressed+=len(data)
upload_bytes=sum(f.stat().st_size for f in target.rglob('*') if f.is_file())
budget_mib=int(os.environ.get('GARDEN_DEPLOY_MAX_MIB','50'))
assert 1<=budget_mib<=1024, 'Invalid deployment package budget'
build_assets=[]
if upload_bytes>=budget_mib*1048576:
 # Keep every model and pixel. Oversized releases restore some public assets
 # during Docker build, from an exact Git commit with mandatory SHA-256 checks.
 # Only Git-tracked, unchanged, non-LFS assets qualify. No credentials or
 # external runtime URLs are included, and two MiB remain for ZIP overhead.
 def git(*args):return subprocess.check_output(['git',*args],cwd=R)
 commit=git('rev-parse','HEAD').decode().strip()
 origin=git('remote','get-url','origin').decode().strip()
 match=re.fullmatch(r'https://github\.com/([\w.-]+/[\w.-]+?)(?:\.git)?/?',origin)
 assert match, 'Pinned asset hydration requires the public GitHub HTTPS origin'
 repository=match.group(1)
 for f in sorted((f for f in output.rglob('*') if f.suffix in ['.webp','.jpg','.png'] or f.name.endswith('.glb.br')),key=lambda f:f.stat().st_size,reverse=True):
  if '.previous' in f.parts:continue
  if upload_bytes<max(1,budget_mib-2)*1048576:break
  relative=f.relative_to(output).as_posix();stored=f.read_bytes();data=stored
  if relative.endswith('.glb.br'):relative=relative[:-3];data=brotli.decompress(stored)
  try:committed=git('show',f'{commit}:public/{relative}')
  except subprocess.CalledProcessError:continue
  if committed!=data:continue
  build_assets.append({'path':relative,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'url':f'https://raw.githubusercontent.com/{repository}/{commit}/public/{relative}'})
  f.unlink();upload_bytes-=len(stored)
 assert build_assets, 'No unchanged public assets available for build-time restoration'
 (target/'deploy-assets.json').write_text(json.dumps({'repository':repository,'commit':commit,'files':build_assets},indent=2)+'\n',encoding='utf8')
 shutil.copy2(R/'scripts/hydrate_deploy_assets.mjs',target/'hydrate-assets.mjs')
 docker=target/'Dockerfile'
 docker.write_text(docker.read_text().replace('COPY dist ./dist\n','COPY dist ./dist\nCOPY deploy-assets.json hydrate-assets.mjs ./\nRUN node hydrate-assets.mjs && rm deploy-assets.json hydrate-assets.mjs\n'))
 upload_bytes=sum(f.stat().st_size for f in target.rglob('*') if f.is_file())
assert upload_bytes<budget_mib*1048576, f'Deployment package exceeds {budget_mib} MiB budget: {upload_bytes}'
(R/'reports/acceptance/deployment-package.json').write_text(json.dumps({'directory':target.relative_to(R).as_posix(),'contents':['dist/','server.mjs','server/*.mjs','Dockerfile']+(['server/private-corpus/'] if private_sources else [])+(['deploy-assets.json','hydrate-assets.mjs'] if build_assets else []),'rawBytes':raw,'compressedBytes':compressed,'uploadDirectoryBytes':upload_bytes,'uploadDirectoryBudgetMiB':budget_mib,'previousVisit':previous,'buildAssets':build_assets,'precompressedExtensions':['html','js','css','json','wasm'],'precompressedFormat':'br' if brotli else 'gzip','packedOnlyExtensions':['glb','js','wasm','bin'] if brotli else [],'packedBinaryIdentity':'server returns losslessly decoded original bytes; no raw duplicate in upload' if brotli else None,'gzipFallback':'bounded runtime cache' if brotli else 'precompressed','brotli':bool(brotli),'contentAliases':aliases,'privateFilesIncluded':bool(private_sources),'privateLiterarySources':private_sources,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat()},indent=2))
print('Deployment package:',round(raw/1048576,2),'MiB raw;',round(upload_bytes/1048576,2),'MiB upload directory;',round(compressed/1048576,2),'MiB transfer;',len(aliases),'identical model aliases; budget',budget_mib,'MiB')
if build_assets:print('Pinned build-time assets:',len(build_assets),'; unchanged bytes:',sum(asset['bytes'] for asset in build_assets),'; commit:',commit)
