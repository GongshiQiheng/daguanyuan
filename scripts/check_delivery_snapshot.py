"""Offline consistency check for the current Vite build and its public assets."""
import hashlib
import json
from pathlib import Path


class SnapshotError(ValueError):
    pass


def _require(ok, message):
    if not ok:
        raise SnapshotError(message)


def _file(directory, name):
    path = directory / name
    _require(path.resolve().is_relative_to(directory.resolve()) and path.is_file(),
             f'文件缺失或路径异常 {directory.name}/{name}')
    return path


def _snapshot(root):
    public, dist = root / 'public', root / 'dist'
    index = _file(public, 'asset-index.json').read_bytes()
    for directory, name in [(dist, 'asset-index.json'), (root / 'config', 'runtime-delivery.json')]:
        _require(_file(directory, name).read_bytes() == index,
                 f'{directory.name}/{name} 与 public/asset-index.json 不一致')

    data = json.loads(index)
    entries = data['entries']
    # Match the index revision computed by prepare_delivery.mjs. This is a
    # digest of the published metadata, independent of minified JS syntax.
    packed = json.dumps(entries, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    revision = hashlib.sha256(packed).hexdigest()[:20]
    _require(data['revision'] == revision, '资源索引版本与条目摘要不符')
    repertory = 'data/repertory.json'
    _require(repertory in entries, '资源索引缺少剧目')
    _require(_file(public, repertory).read_bytes() == _file(dist, repertory).read_bytes(),
             'public/data/repertory.json 与 dist/data/repertory.json 不一致')

    # Restrict the check to this build's manifest, as the packager does.
    # Ignore leftover assets from other builds and do not parse minified JS.
    manifest = json.loads(_file(dist, '.vite/manifest.json').read_bytes())
    for item in manifest.values():
        for name in [item['file'], *item.get('css', []), *item.get('assets', [])]:
            _require(name.startswith('assets/') and '..' not in Path(name).parts,
                     'Vite 构建清单中的资源路径异常')
            _file(dist, name)
    _require(manifest['index.html']['file'].encode() in _file(dist, 'index.html').read_bytes(),
             'dist/index.html 与 Vite 入口不一致')
    _file(dist, 'reading.html')

    # Verify the files themselves too. Copying a current JSON index into an
    # old dist directory cannot make the old models or textures valid.
    for name, expected in entries.items():
        _require('..' not in Path(name).parts and
                 (name == 'scene-manifest.json' or name.startswith(('models/', 'textures/', 'draco/', 'data/'))),
                 '资源索引含非公开路径')
        for directory in (public, dist):
            file = _file(directory, name)
            with file.open('rb') as stream:
                _require(file.stat().st_size == expected['bytes'] and
                         hashlib.file_digest(stream, 'sha256').hexdigest() == expected['sha256'],
                         f'{directory.name}/{name} 与资源索引的长度或 SHA-256 不符')
    return manifest


def check_delivery_snapshot(root: Path):
    """Return the checked manifest before any deployment files are written."""
    try:
        return _snapshot(root)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        reason = str(error) if isinstance(error, SnapshotError) else '构建文件缺失或格式错误'
        raise SnapshotError(f'发布预检失败，{reason}。请先运行 npm run build，再重新打包。') from error


if __name__ == '__main__':
    try:
        check_delivery_snapshot(Path(__file__).resolve().parents[1])
    except SnapshotError as error:
        raise SystemExit(str(error)) from None
    print('发布预检通过，当前构建与公开资源一致。')
